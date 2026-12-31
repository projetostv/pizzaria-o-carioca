/* ============================================================
   CAMADA DE DADOS — banco (Supabase) OU demo local
   Usada pelo site público (index.html) e pelo painel (gestao.html).

   - Banco configurado em js/config-banco.js → loja, cardápio e
     pedidos vêm do Supabase (tabelas pedidos_*).
   - Sem banco → MODO DEMO LOCAL: dados do js/loja.js, edições do
     painel salvas no localStorage deste aparelho e pedidos do
     site aparecendo no painel do mesmo aparelho.
   Falha de banco NUNCA quebra o site: cai pro loja.js/demo.
   ============================================================ */
"use strict";

const BancoPedidos = (() => {
  const cfg = (typeof BANCO !== "undefined") ? BANCO : {};
  const configurado = () =>
    !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
       !/COLE|EXEMPLO|xxxx/i.test(cfg.SUPABASE_URL + cfg.SUPABASE_ANON_KEY));

  let cliente = null;
  function supabase() {
    if (!configurado()) return null;
    if (cliente) return cliente;
    if (typeof window === "undefined" || !window.supabase ||
        !window.supabase.createClient) return null;
    cliente = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: { lock: async (nome, tempo, fn) => fn() }
    });
    return cliente;
  }

  /* ---------- chaves do demo local ---------- */
  const chaveLojaDemo = slug => "modelo-pedidos-loja-demo:" + slug;
  const chaveLojasDemo = "modelo-pedidos-lojas-demo";
  const chavePedidos = slug => "modelo-pedidos:" + slug;

  const lerJSON = (chave, padrao) => {
    try {
      const v = localStorage.getItem(chave);
      return v ? JSON.parse(v) : padrao;
    } catch (e) { return padrao; }
  };
  const gravarJSON = (chave, valor) => {
    try { localStorage.setItem(chave, JSON.stringify(valor)); } catch (e) {}
  };

  function slugDaUrl() {
    try {
      const q = new URLSearchParams(window.location.search).get("loja");
      if (q) return q;
      const host = window.location.hostname;
      const m = host.match(/^([a-z0-9-]+)\.linkeaqui\.com\.br$/);
      if (m && !["www","gestao"].includes(m[1])) return m[1];
      return "";
    } catch (e) { return ""; }
  }
  const slugPedido = lojaBase =>
    slugDaUrl() || cfg.slugPadrao || (lojaBase && lojaBase.slug) || "";

  const slugify = t => String(t || "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "item";

  const numero = v => (v == null || v === "") ? null : Number(v);

  /* taxa por bairro: [{ bairro, taxa }] — limpa duplicado/vazio.
     Lista vazia = loja cobra taxa fixa (taxaEntrega). */
  function bairrosEntregaDe(valor) {
    if (!Array.isArray(valor)) return [];
    const vistos = new Set();
    return valor
      .map(b => ({
        bairro: String((b && b.bairro) || "").trim(),
        taxa: Math.round(Math.max(0, Number(b && b.taxa) || 0) * 100) / 100
      }))
      .filter(b => {
        const chave = b.bairro.normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "").toLowerCase();
        if (!b.bairro || vistos.has(chave)) return false;
        vistos.add(chave);
        return true;
      });
  }

  /* ---------- horários ---------- */
  const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  function horarioTextoDe(horarios) {
    if (!Array.isArray(horarios) || !horarios.length) return "";
    const abertos = horarios.filter(h => h && !h.fechado && h.abre && h.fecha);
    if (!abertos.length) return "Fechado";
    const iguais = abertos.every(h =>
      h.abre === abertos[0].abre && h.fecha === abertos[0].fecha);
    const faixa = h => h.abre.replace(":00", "h") + " às " + h.fecha.replace(":00", "h");
    if (iguais && abertos.length === 7) return "Todos os dias • " + faixa(abertos[0]);
    if (iguais) {
      const dias = abertos.map(h => DIAS[h.dia].slice(0, 3).toLowerCase()).join(", ");
      return dias + " • " + faixa(abertos[0]);
    }
    return abertos.map(h => DIAS[h.dia].slice(0, 3) + " " + faixa(h)).join(" • ");
  }
  function horariosPadrao(loja) {
    if (Array.isArray(loja.horarios) && loja.horarios.length) return loja.horarios;
    const dias = loja.diasAbertos || [0, 2, 3, 4, 5, 6];
    return [0, 1, 2, 3, 4, 5, 6].map(dia => ({
      dia,
      fechado: !dias.includes(dia),
      abre: String(loja.horaAbre == null ? 18 : loja.horaAbre).padStart(2, "0") + ":00",
      fecha: String(loja.horaFecha == null ? 23 : loja.horaFecha).padStart(2, "0") + ":00"
    }));
  }

  /* ---------- banco → formato do modelo (igual ao loja.js) ---------- */
  function grupoDoBanco(g, opcoes) {
    return {
      _id: g.id, id: g.slug || g.id, nome: g.nome, tipo: g.tipo,
      obrigatoria: !!g.obrigatoria,
      minimo: g.minimo == null ? undefined : g.minimo,
      maximo: g.maximo == null ? undefined : g.maximo,
      opcoes: (opcoes || []).filter(o => o.grupo_id === g.id)
        .sort((a, b) => (a.ordem || 0) - (b.ordem || 0))
        .map(o => {
          const op = { _id: o.id, id: o.slug || o.id, nome: o.nome };
          if (o.preco != null) op.preco = Number(o.preco);
          if (o.acrescimo != null) op.acrescimo = Number(o.acrescimo);
          if (o.padrao) op.padrao = true;
          if (o.foto_url) op.foto = o.foto_url;
          return op;
        })
    };
  }

  /* foto salva com caminho relativo (ex.: fotos/logo.png) mora no
     repositório da loja; no site central precisa do endereço completo */
  function fotoAbsoluta(caminho, slug) {
    const c = String(caminho || "");
    if (!c || /^(https?:|data:|blob:)/.test(c)) return c;
    return "https://projetostv.github.io/" + slug + "/" + c.replace(/^\//, "");
  }

  function lojaDoBanco(linha, categorias, itens, grupos, opcoes) {
    const horarios = Array.isArray(linha.horarios) && linha.horarios.length
      ? linha.horarios : null;
    const primeiroAberto = horarios
      ? horarios.find(h => h && !h.fechado && h.abre) : null;
    const loja = {
      _id: linha.id,
      demo: linha.demo !== false,
      demoWhatsapp: linha.demo_whatsapp || "",
      slug: linha.slug,
      nome: linha.nome,
      slogan: linha.slogan || "",
      logo: fotoAbsoluta(linha.logo_url, linha.slug),
      fotoCapa: fotoAbsoluta(linha.capa_url, linha.slug),
      instagram: linha.instagram || "",
      instagramUrl: linha.instagram_url || "",
      cores: linha.cores || {},
      whatsapp: linha.whatsapp || "",
      whatsappTexto: linha.whatsapp_texto || linha.whatsapp || "",
      endereco: linha.endereco || "",
      horarioTexto: linha.horario_texto || horarioTextoDe(horarios),
      horarios: horarios || undefined,
      diasAbertos: linha.dias_abertos && linha.dias_abertos.length
        ? linha.dias_abertos
        : (horarios ? horarios.filter(h => !h.fechado).map(h => h.dia) : [0, 2, 3, 4, 5, 6]),
      horaAbre: linha.hora_abre != null ? linha.hora_abre
        : (primeiroAberto ? parseInt(primeiroAberto.abre, 10) : 18),
      horaFecha: linha.hora_fecha != null ? linha.hora_fecha
        : (primeiroAberto ? parseInt(primeiroAberto.fecha, 10) : 23),
      aceitarForaDoHorario: !!linha.aceitar_fora_horario,
      fechadaManual: !!linha.fechada_manual,
      pedidoMinimo: Number(linha.pedido_minimo || 0),
      taxaEntrega: Number(linha.taxa_entrega || 0),
      /* taxa por bairro (banco/taxa-por-bairro.sql): sem o SQL
         rodado a coluna não existe e cai na taxa fixa acima */
      bairrosEntrega: bairrosEntregaDe(linha.bairros_entrega),
      tempoEntregaTexto: linha.tempo_entrega_texto || "",
      pagamentos: Array.isArray(linha.pagamentos) && linha.pagamentos.length
        ? linha.pagamentos
        : [{ id: "pix", nome: "Pix", detalhe: "Pagamento na confirmação do pedido" }],
      /* Pix online (banco/pix-online.sql): sem o SQL rodado as
         colunas não existem e cai no padrão DESLIGADO, sem quebrar */
      pixOnline: linha.pix_online === true,
      taxaServicoPix: linha.taxa_servico_pix != null
        ? Number(linha.taxa_servico_pix) : 1.00,
      creditoModelo: linha.credito_modelo || "Feito por projetostv",
      categorias: (categorias || [])
        .filter(c => c.ativa !== false)
        .sort((a, b) => (a.ordem || 0) - (b.ordem || 0))
        .map(cat => {
          const montador = Object.assign({}, cat.montador || {});
          const gruposMontador = (grupos || [])
            .filter(g => g.categoria_id === cat.id)
            .sort((a, b) => (a.ordem || 0) - (b.ordem || 0))
            .map(g => grupoDoBanco(g, opcoes));
          if (gruposMontador.length) montador.opcoes = gruposMontador;
          return {
            _id: cat.id, id: cat.slug || cat.id, nome: cat.nome,
            descricao: cat.descricao || "", tipo: cat.tipo || "simples",
            montador: cat.tipo === "montavel" ? montador : undefined,
            itens: (itens || [])
              .filter(i => i.categoria_id === cat.id)
              .sort((a, b) => (a.ordem || 0) - (b.ordem || 0))
              .map(item => {
                const gruposItem = (grupos || [])
                  .filter(g => g.item_id === item.id)
                  .sort((a, b) => (a.ordem || 0) - (b.ordem || 0))
                  .map(g => grupoDoBanco(g, opcoes));
                const saida = {
                  _id: item.id, id: item.slug || item.id, nome: item.nome,
                  descricao: item.descricao || "",
                  preco: Number(item.preco || 0),
                  foto: fotoAbsoluta(item.foto_url, linha.slug),
                  destaque: !!item.destaque,
                  pausado: !!item.pausado
                };
                if (gruposItem.length) saida.opcoes = gruposItem;
                return saida;
              })
          };
        })
    };
    return loja;
  }

  /* formato do modelo → linha de pedidos_lojas */
  function linhaDaLoja(loja) {
    const horarios = horariosPadrao(loja);
    return {
      slug: loja.slug, nome: loja.nome, slogan: loja.slogan || "",
      logo_url: loja.logo || "", capa_url: loja.fotoCapa || "",
      instagram: loja.instagram || "", instagram_url: loja.instagramUrl || "",
      cores: loja.cores || {}, whatsapp: loja.whatsapp || "",
      whatsapp_texto: loja.whatsappTexto || "", endereco: loja.endereco || "",
      horario_texto: loja.horarioTexto || horarioTextoDe(horarios),
      horarios,
      dias_abertos: horarios.filter(h => !h.fechado).map(h => h.dia),
      hora_abre: loja.horaAbre, hora_fecha: loja.horaFecha,
      aceitar_fora_horario: !!loja.aceitarForaDoHorario,
      fechada_manual: !!loja.fechadaManual,
      pedido_minimo: numero(loja.pedidoMinimo) || 0,
      taxa_entrega: numero(loja.taxaEntrega) || 0,
      bairros_entrega: bairrosEntregaDe(loja.bairrosEntrega),
      tempo_entrega_texto: loja.tempoEntregaTexto || "",
      pagamentos: loja.pagamentos || [],
      pix_online: loja.pixOnline === true,
      taxa_servico_pix: numero(loja.taxaServicoPix) == null
        ? 1.00 : numero(loja.taxaServicoPix),
      demo: loja.demo !== false, demo_whatsapp: loja.demoWhatsapp || "",
      credito_modelo: loja.creditoModelo || "Feito por projetostv",
      ativa: true
    };
  }

  function aplicarNaLoja(alvo, nova) {
    Object.keys(alvo).forEach(k => { delete alvo[k]; });
    Object.assign(alvo, nova);
    return alvo;
  }

  async function buscarLojaBanco(sb, slug) {
    let { data: linha, error } = await sb.from("pedidos_lojas")
      .select("*").eq("slug", slug).eq("ativa", true).maybeSingle();
    if (error) throw error;
    if (!linha) { // endereço sem traços: pizzariaocarioca casa com pizzaria-o-carioca
      const todas = await sb.from("pedidos_lojas")
        .select("*").eq("ativa", true);
      if (todas.error) throw todas.error;
      const semTracos = t => String(t || "").replace(/-/g, "");
      linha = (todas.data || []).find(l => semTracos(l.slug) === semTracos(slug)) || null;
    }
    if (!linha) throw new Error("Loja não encontrada no banco: " + slug);
    const [cats, itens, grupos, opcoes] = await Promise.all([
      sb.from("pedidos_categorias").select("*").eq("loja_id", linha.id),
      sb.from("pedidos_itens").select("*").eq("loja_id", linha.id),
      sb.from("pedidos_opcoes_grupos").select("*").eq("loja_id", linha.id),
      sb.from("pedidos_opcoes").select("*").eq("loja_id", linha.id)
    ]);
    [cats, itens, grupos, opcoes].forEach(r => { if (r.error) throw r.error; });
    return lojaDoBanco(linha, cats.data, itens.data, grupos.data, opcoes.data);
  }

  /* ---------- demo local ---------- */
  function lojaDemoSalva(slug) { return lerJSON(chaveLojaDemo(slug), null); }
  function salvarLojaDemo(loja) {
    gravarJSON(chaveLojaDemo(loja.slug), loja);
    const slugs = lerJSON(chaveLojasDemo, []);
    if (!slugs.includes(loja.slug)) {
      slugs.push(loja.slug);
      gravarJSON(chaveLojasDemo, slugs);
    }
  }
  function slugsDemo(lojaBase) {
    const slugs = lerJSON(chaveLojasDemo, []);
    if (lojaBase && lojaBase.slug && !slugs.includes(lojaBase.slug))
      slugs.unshift(lojaBase.slug);
    return slugs;
  }

  /* ---------- site público ---------- */
  async function carregarLojaPublica(lojaBase) {
    const slug = slugPedido(lojaBase);
    if (configurado()) {
      try {
        const sb = supabase();
        if (!sb) throw new Error("Biblioteca do Supabase não carregou");
        /* limite de espera: se o banco travar, o cardápio abre
           com os dados do loja.js em vez de ficar em branco */
        const loja = await Promise.race([
          buscarLojaBanco(sb, slug),
          new Promise((_, rejeitar) => setTimeout(
            () => rejeitar(new Error("Banco demorou demais")), 15000))
        ]);
        aplicarNaLoja(lojaBase, loja);
        return { fonte: "banco", slug };
      } catch (e) {
        console.warn("[modelo-pedidos] Banco indisponível, usando loja.js/demo:", e);
      }
    }
    /* no endereço oficial da loja nunca cai pro demo local salvo
       neste aparelho: ou vem do banco, ou mostra loja pausada */
    const salva = (slug && !/\.linkeaqui\.com\.br$/.test(window.location.hostname))
      ? lojaDemoSalva(slug) : null;
    if (salva && salva.categorias) {
      aplicarNaLoja(lojaBase, salva);
      return { fonte: "demo-local", slug };
    }
    return { fonte: "loja.js", slug: lojaBase.slug };
  }

  async function gravarPedidoBanco(loja, pedido) {
    if (!configurado() || !loja._id) return null;
    const sb = supabase();
    if (!sb) return null;
    /* função no banco: insere e devolve o número oficial sem dar
       permissão de leitura de pedidos pro público */
    const { data, error } = await sb.rpc("pedidos_criar_pedido", {
      p_loja_id: loja._id,
      p_pedido: {
        cliente_nome: pedido.nome || "",
        cliente_whatsapp: pedido.whats || "",
        itens: pedido.itens || [],
        subtotal: pedido.subtotal, taxa: pedido.taxa, total: pedido.total,
        /* taxa de serviço do Pix online: a função do banco
           (banco/pix-online.sql) confere e recalcula; sem o SQL
           rodado, a função antiga só ignora estes campos novos */
        taxa_servico: pedido.taxaServico || 0,
        pagamento_id: pedido.pagamentoId || "",
        cliente_email: pedido.clienteEmail || "",
        entrega: !!pedido.entrega, endereco: pedido.endereco || "",
        /* bairro + taxa a combinar: a função do banco
           (banco/taxa-por-bairro.sql) confere a taxa na lista da
           loja; sem o SQL rodado, a função antiga ignora isto */
        bairro: pedido.bairro || "",
        taxa_a_combinar: !!pedido.taxaACombinar,
        pagamento: pedido.pagamento || "", troco: pedido.troco || "",
        observacao: pedido.obsGeral || ""
      }
    });
    if (error) throw error;
    return data;
  }

  /* ---------- Pix online (Edge Function pix-mercadopago) ----------
     O site NUNCA fala direto com o Mercado Pago nem vê token:
     quem cria o pagamento é a Edge Function no Supabase
     (banco/edge-function-pix-mercadopago.ts), com o token da
     loja guardado em tabela privada/secrets. Se a função não
     estiver publicada ou a loja não estiver conectada, estas
     chamadas falham e o site cai pro fluxo do WhatsApp.       */
  async function chamarFuncaoPix(corpo) {
    if (!configurado()) throw new Error("Banco não configurado");
    const sb = supabase();
    if (!sb || !sb.functions) throw new Error("Supabase não carregou");
    const { data, error } = await sb.functions.invoke("pix-mercadopago", {
      body: corpo
    });
    if (error) throw error;
    if (!data || data.erro) throw new Error((data && data.erro) || "Pix indisponível");
    return data;
  }
  /* devolve { qrCode, qrCodeBase64, pagamentoId, total, taxaServico } */
  const criarPagamentoPix = (loja, pedidoNumero) =>
    chamarFuncaoPix({ acao: "criar", lojaSlug: loja.slug, pedidoId: pedidoNumero });
  /* devolve { pagamentoStatus: "aguardando" | "pago" | ... } */
  const statusPagamentoPix = (loja, pedidoNumero) =>
    chamarFuncaoPix({ acao: "status", lojaSlug: loja.slug, pedidoId: pedidoNumero });

  /* sem os SQLs novos rodados (Pix online / taxa por bairro),
     salvar a loja com as colunas novas daria erro: o painel usa
     isto pra tentar de novo sem elas, salvando o resto */
  function semColunasPix(linha) {
    const copia = Object.assign({}, linha);
    delete copia.pix_online;
    delete copia.taxa_servico_pix;
    delete copia.bairros_entrega;
    return copia;
  }
  const erroColunaPix = e =>
    /pix_online|taxa_servico_pix|bairros_entrega/
      .test(String((e && e.message) || e || ""));

  const STATUS = [
    { id: "recebido", nome: "Pedido recebido" },
    { id: "preparo", nome: "Em preparo" },
    { id: "saiu", nome: "Saiu para entrega" },
    { id: "entregue", nome: "Entregue" },
    { id: "cancelado", nome: "Cancelado" }
  ];

  async function buscarClientePorWhatsapp(loja, whatsapp) {
    if (!configurado() || !loja._id) return null;
    const sb = supabase();
    if (!sb) return null;
    const { data, error } = await sb.rpc("pedidos_cliente_por_whatsapp", {
      p_loja_id: loja._id, p_whatsapp: whatsapp
    });
    if (error) throw error;
    return data;
  }

  return {
    configurado, supabase, slugify, slugPedido, slugDaUrl,
    chaveLojaDemo, chaveLojasDemo, chavePedidos, lerJSON, gravarJSON,
    horarioTextoDe, horariosPadrao, lojaDoBanco, linhaDaLoja,
    bairrosEntregaDe,
    buscarLojaBanco, lojaDemoSalva, salvarLojaDemo, slugsDemo,
    carregarLojaPublica, gravarPedidoBanco, buscarClientePorWhatsapp, criarPagamentoPix,
    statusPagamentoPix, semColunasPix, erroColunaPix, STATUS, DIAS
  };
})();

if (typeof globalThis !== "undefined") globalThis.BancoPedidos = BancoPedidos;
