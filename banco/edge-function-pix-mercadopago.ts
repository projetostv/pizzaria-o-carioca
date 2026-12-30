// ============================================================
// EDGE FUNCTION: pix-mercadopago (Supabase)
// Pix online com split: cliente paga total + taxa de serviço,
// a taxa vai pro Tony via application_fee do Mercado Pago e o
// resto cai na conta da loja (vendedora conectada via OAuth).
//
// COMO PUBLICAR (guia completo em banco/PIX-ONLINE-GUIA.md):
//   Supabase > Edge Functions > Create function
//   nome: pix-mercadopago   (cole este arquivo inteiro)
//   Desative "Verify JWT" se for usar o webhook/OAuth do MP
//   (quem chama webhook é o Mercado Pago, sem login).
//
// SECRETS (Supabase > Edge Functions > Secrets) — NUNCA no
// GitHub, NUNCA no site:
//   MP_CLIENT_ID      -> TODO: ID da aplicação do Tony no
//                        Mercado Pago Developers
//   MP_CLIENT_SECRET  -> TODO: segredo da mesma aplicação
//   MP_REDIRECT_URI   -> (opcional) URL de retorno do OAuth;
//                        padrão: esta função com ?acao=oauth
//   MP_WEBHOOK_SECRET -> TODO: segredo do webhook no painel
//                        do MP (validação de assinatura abaixo)
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem no
// ambiente da Edge Function; não precisa criar.
//
// AÇÕES:
//   POST {acao:"criar",  lojaSlug, pedidoId} -> cria Pix, QR
//   POST {acao:"status", lojaSlug, pedidoId} -> pago/aguardando
//   GET  ?acao=oauth&code=...&state=<slug>   -> conecta a loja
//   POST ?acao=webhook                       -> aviso do MP
// ============================================================

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const MP_CLIENT_ID = Deno.env.get("MP_CLIENT_ID") ?? ""; // TODO Tony
const MP_CLIENT_SECRET = Deno.env.get("MP_CLIENT_SECRET") ?? ""; // TODO Tony
const MP_REDIRECT_URI = Deno.env.get("MP_REDIRECT_URI") ?? "";
const MP_API = "https://api.mercadopago.com";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

// ---------- acesso ao banco (service_role, ignora RLS) ----------
async function banco(caminho: string, init: RequestInit = {}) {
  const r = await fetch(SUPABASE_URL + "/rest/v1/" + caminho, {
    ...init,
    headers: {
      apikey: SERVICE_ROLE,
      Authorization: "Bearer " + SERVICE_ROLE,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const texto = await r.text();
  const dados = texto ? JSON.parse(texto) : null;
  if (!r.ok) throw new Error("banco " + r.status + ": " + texto);
  return dados;
}
const um = async (caminho: string) => (await banco(caminho))?.[0] ?? null;

async function lojaEPedido(lojaSlug: string, pedidoId: number) {
  const loja = await um(
    "pedidos_lojas?slug=eq." + encodeURIComponent(lojaSlug) +
      "&ativa=eq.true&select=id,slug,nome,pix_online,taxa_servico_pix",
  );
  if (!loja) throw new Error("loja_nao_encontrada");
  const pedido = await um(
    "pedidos_pedidos?id=eq." + pedidoId + "&loja_id=eq." + loja.id +
      "&select=id,total,taxa_servico,pagamento_status,mp_payment_id,cliente_email,cliente_nome",
  );
  if (!pedido) throw new Error("pedido_nao_encontrado");
  return { loja, pedido };
}

async function credencialDaLoja(lojaId: string) {
  const cred = await um(
    "pedidos_pix_credenciais?loja_id=eq." + lojaId + "&select=*",
  );
  if (!cred) return null;
  // token vencido? renova com o refresh_token da loja
  if (
    cred.refresh_token && cred.expira_em &&
    new Date(cred.expira_em).getTime() < Date.now() + 60_000
  ) {
    const r = await fetch(MP_API + "/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: MP_CLIENT_ID,
        client_secret: MP_CLIENT_SECRET,
        grant_type: "refresh_token",
        refresh_token: cred.refresh_token,
      }),
    });
    const novo = await r.json();
    if (r.ok && novo.access_token) {
      cred.access_token = novo.access_token;
      cred.refresh_token = novo.refresh_token ?? cred.refresh_token;
      cred.expira_em = novo.expires_in
        ? new Date(Date.now() + novo.expires_in * 1000).toISOString()
        : null;
      await banco("pedidos_pix_credenciais?loja_id=eq." + lojaId, {
        method: "PATCH",
        body: JSON.stringify({
          access_token: cred.access_token,
          refresh_token: cred.refresh_token,
          expira_em: cred.expira_em,
        }),
      });
    }
  }
  return cred;
}

async function buscarPagamentoMP(accessToken: string, pagamentoId: string) {
  const r = await fetch(MP_API + "/v1/payments/" + pagamentoId, {
    headers: { Authorization: "Bearer " + accessToken },
  });
  if (!r.ok) throw new Error("mp_buscar_pagamento_" + r.status);
  return await r.json();
}

async function marcarPagoSeAprovado(
  pedidoId: number,
  pagamentoMP: { id?: unknown; status?: string },
) {
  if (pagamentoMP?.status !== "approved") return false;
  await banco("pedidos_pedidos?id=eq." + pedidoId, {
    method: "PATCH",
    body: JSON.stringify({
      pagamento_status: "pago",
      mp_payment_id: String(pagamentoMP.id),
    }),
  });
  return true;
}

// ---------- ação: criar pagamento Pix com split ----------
async function criar(lojaSlug: string, pedidoId: number, req: Request) {
  if (!MP_CLIENT_ID || !MP_CLIENT_SECRET) {
    return json({ erro: "pix_nao_configurado" }, 501);
  }
  const { loja, pedido } = await lojaEPedido(lojaSlug, pedidoId);
  if (!loja.pix_online) return json({ erro: "pix_desligado" }, 409);
  if (pedido.pagamento_status === "pago") {
    return json({ erro: "pedido_ja_pago" }, 409);
  }
  const cred = await credencialDaLoja(loja.id);
  if (!cred) return json({ erro: "loja_nao_conectada" }, 501);
  if (!pedido.cliente_email) return json({ erro: "sem_email_cliente" }, 422);

  // valores SEMPRE do banco, nunca do navegador do cliente
  const total = Number(pedido.total);
  const taxaServico = Number(pedido.taxa_servico ?? 0);
  const urlFuncao = new URL(req.url);
  urlFuncao.search = "?acao=webhook";

  const r = await fetch(MP_API + "/v1/payments", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + cred.access_token, // token da LOJA
      "Content-Type": "application/json",
      // mesma chave = mesmo pagamento (clique duplo não duplica)
      "X-Idempotency-Key": loja.slug + "-" + pedido.id,
    },
    body: JSON.stringify({
      transaction_amount: total,
      description: "Pedido nº " + pedido.id + " — " + loja.nome,
      payment_method_id: "pix",
      // <<< SPLIT: a taxa de serviço vai pro Tony (dono do app)
      application_fee: taxaServico,
      external_reference: loja.slug + ":" + pedido.id,
      notification_url: urlFuncao.toString(),
      payer: {
        email: pedido.cliente_email,
        first_name: (pedido.cliente_nome || "Cliente").split(" ")[0],
      },
    }),
  });
  const pagamento = await r.json();
  if (!r.ok) {
    console.error("Mercado Pago recusou:", r.status, pagamento);
    return json({ erro: "mp_recusou_pagamento" }, 502);
  }

  const dadosPix = pagamento.point_of_interaction?.transaction_data ?? {};
  await banco("pedidos_pedidos?id=eq." + pedido.id, {
    method: "PATCH",
    body: JSON.stringify({
      pagamento_status: "aguardando",
      mp_payment_id: String(pagamento.id),
    }),
  });
  return json({
    pagamentoId: String(pagamento.id),
    qrCode: dadosPix.qr_code ?? "",
    qrCodeBase64: dadosPix.qr_code_base64 ?? "",
    total,
    taxaServico,
  });
}

// ---------- ação: status (site consulta enquanto aguarda) ----------
async function status(lojaSlug: string, pedidoId: number) {
  const { loja, pedido } = await lojaEPedido(lojaSlug, pedidoId);
  if (pedido.pagamento_status === "pago") {
    return json({ pagamentoStatus: "pago" });
  }
  // confere direto no MP (cobre webhook atrasado/perdido)
  if (pedido.mp_payment_id) {
    const cred = await credencialDaLoja(loja.id);
    if (cred) {
      try {
        const mp = await buscarPagamentoMP(
          cred.access_token,
          String(pedido.mp_payment_id),
        );
        if (await marcarPagoSeAprovado(pedido.id, mp)) {
          return json({ pagamentoStatus: "pago" });
        }
      } catch (e) {
        console.warn("status: não deu pra conferir no MP", e);
      }
    }
  }
  return json({ pagamentoStatus: pedido.pagamento_status || "aguardando" });
}

// ---------- OAuth: loja conecta a conta dela no app do Tony ----------
async function oauth(url: URL, req: Request) {
  const code = url.searchParams.get("code") ?? "";
  // TODO: state assinado (hoje é só o slug da loja) pra evitar
  // conectar a conta de uma loja no slug de outra.
  const slug = url.searchParams.get("state") ?? "";
  if (!code || !slug) return json({ erro: "oauth_sem_codigo" }, 400);
  if (!MP_CLIENT_ID || !MP_CLIENT_SECRET) {
    return json({ erro: "pix_nao_configurado" }, 501);
  }
  const loja = await um(
    "pedidos_lojas?slug=eq." + encodeURIComponent(slug) + "&select=id,slug,nome",
  );
  if (!loja) return json({ erro: "loja_nao_encontrada" }, 404);

  const retorno = MP_REDIRECT_URI || (new URL(req.url).origin +
    new URL(req.url).pathname + "?acao=oauth");
  const r = await fetch(MP_API + "/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: MP_CLIENT_ID,
      client_secret: MP_CLIENT_SECRET,
      grant_type: "authorization_code",
      code,
      redirect_uri: retorno,
    }),
  });
  const token = await r.json();
  if (!r.ok || !token.access_token) {
    console.error("OAuth MP falhou:", r.status, token);
    return json({ erro: "oauth_falhou" }, 502);
  }
  await banco("pedidos_pix_credenciais", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({
      loja_id: loja.id,
      mp_user_id: token.user_id ? String(token.user_id) : null,
      access_token: token.access_token,
      refresh_token: token.refresh_token ?? null,
      expira_em: token.expires_in
        ? new Date(Date.now() + token.expires_in * 1000).toISOString()
        : null,
    }),
  });
  return new Response(
    "<meta charset=utf-8><body style='font-family:sans-serif;padding:24px'>" +
      "<h2>✅ Loja conectada!</h2><p>" + loja.nome +
      " já pode receber Pix online. Pode fechar esta aba.</p></body>",
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

// ---------- webhook: Mercado Pago avisa que pagou ----------
async function webhook(req: Request) {
  // TODO: validar assinatura x-signature com MP_WEBHOOK_SECRET
  // (painel do MP > Webhooks). Mesmo sem ela, nada é confiado
  // do corpo: o pagamento é buscado de novo na API do MP com o
  // token da loja antes de marcar como pago.
  const corpo = await req.json().catch(() => ({}));
  const pagamentoId = corpo?.data?.id;
  const mpUserId = corpo?.user_id ? String(corpo.user_id) : null;
  if (!pagamentoId) return json({ ok: true });

  const cred = mpUserId
    ? await um(
      "pedidos_pix_credenciais?mp_user_id=eq." +
        encodeURIComponent(mpUserId) + "&select=*",
    )
    : null;
  if (!cred) return json({ ok: true }); // aviso de outra conta/app

  const mp = await buscarPagamentoMP(cred.access_token, String(pagamentoId));
  const [slug, pedidoIdTexto] = String(mp.external_reference ?? "").split(":");
  const pedidoId = Number(pedidoIdTexto);
  if (slug && pedidoId) {
    const { loja, pedido } = await lojaEPedido(slug, pedidoId);
    if (loja.id === cred.loja_id) {
      await marcarPagoSeAprovado(pedido.id, mp);
    }
  }
  return json({ ok: true });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const url = new URL(req.url);
  const acaoQuery = url.searchParams.get("acao");
  try {
    if (acaoQuery === "oauth") return await oauth(url, req);
    if (acaoQuery === "webhook") return await webhook(req);
    const corpo = await req.json().catch(() => ({}));
    if (corpo.acao === "criar") {
      return await criar(String(corpo.lojaSlug ?? ""), Number(corpo.pedidoId), req);
    }
    if (corpo.acao === "status") {
      return await status(String(corpo.lojaSlug ?? ""), Number(corpo.pedidoId));
    }
    return json({ erro: "acao_desconhecida" }, 400);
  } catch (e) {
    console.error(e);
    return json({ erro: String((e as Error)?.message ?? e) }, 500);
  }
});
