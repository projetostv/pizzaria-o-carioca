/* ============================================================
   PAINEL DO DONO — gestão da loja (gestao.html, sem link público)
   - Com banco configurado (js/config-banco.js): login Supabase
     Auth, dados nas tabelas pedidos_*, dono só vê a loja dele,
     admin (Tony) vê/cria todas.
   - Sem banco: MODO DEMO LOCAL — edita os dados do js/loja.js e
     salva só neste aparelho; pedidos feitos no site neste
     aparelho aparecem aqui e o status pode ser mudado.
   ============================================================ */
"use strict";

const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
const moeda = v => Number(v || 0).toLocaleString("pt-BR",
  { style: "currency", currency: "BRL" });
const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const B = BancoPedidos;

const estado = {
  modo: B.configurado() ? "banco" : "demo",
  usuario: null,          // usuário Supabase Auth
  papel: "dono",          // "admin" | "dono" (demo = admin, pra testar tudo)
  lojas: [],              // [{slug, nome, _id?}]
  loja: null,             // loja atual no formato do modelo (igual loja.js)
  pedidos: [],
  aba: "pedidos",
  excluidos: { categorias: [], itens: [] } // ids do banco pra apagar ao salvar
};

let avisoTimer = null;
function avisar(texto) {
  const el = $("#aviso");
  el.textContent = texto; el.hidden = false;
  clearTimeout(avisoTimer);
  avisoTimer = setTimeout(() => { el.hidden = true; }, 3200);
}
function aplicarCores(loja) {
  const r = document.documentElement.style;
  const c = (loja && loja.cores) || {};
  if (c.fundo) r.setProperty("--fundo", c.fundo);
  if (c.superficie) r.setProperty("--superficie", c.superficie);
  if (c.primaria) r.setProperty("--primaria", c.primaria);
  if (c.secundaria) r.setProperty("--secundaria", c.secundaria);
  if (c.creme) r.setProperty("--creme", c.creme);
  if (c.textoSuave) r.setProperty("--texto-suave", c.textoSuave);
}

/* ---------- loja em branco (criar loja nova) ---------- */
function lojaNova(nome, slug) {
  return {
    demo: true, demoWhatsapp: LOJA.demoWhatsapp || "",
    slug, nome, slogan: "", logo: "", fotoCapa: "",
    instagram: "", instagramUrl: "",
    cores: clone(LOJA.cores || {}),
    whatsapp: "", whatsappTexto: "", endereco: "",
    horarioTexto: "", horarios: B.horariosPadrao(LOJA),
    diasAbertos: [0, 2, 3, 4, 5, 6], horaAbre: 18, horaFecha: 23,
    aceitarForaDoHorario: false, fechadaManual: false,
    pedidoMinimo: 0, taxaEntrega: 0, bairrosEntrega: [],
    tempoEntregaTexto: "",
    pixOnline: false, taxaServicoPix: 1.00,
    pagamentos: [
      { id: "pix", nome: "Pix", detalhe: "Pagamento na confirmação do pedido" },
      { id: "dinheiro", nome: "Dinheiro", detalhe: "Pagamento na entrega", pedeTroco: true }
    ],
    creditoModelo: "Feito por projetostv",
    categorias: [{ id: "cardapio", nome: "Cardápio", tipo: "simples", itens: [] }]
  };
}

/* ---------- demo local ---------- */
function carregarLojaDemo(slug) {
  const salva = B.lojaDemoSalva(slug);
  if (salva && salva.categorias) return salva;
  if (slug === LOJA.slug) return clone(LOJA);
  return lojaNova(slug, slug);
}
function pedidosDemo(slug) {
  return B.lerJSON(B.chavePedidos(slug), []).map(p => ({
    numero: p.numero, data: p.data,
    status: B.STATUS[Math.min(p.status || 0, 4)].id,
    cliente: p.nome || "", whats: p.whats || "",
    itens: p.itens || [], subtotal: p.subtotal, taxa: p.taxa,
    taxaServico: p.taxaServico || 0, total: p.total,
    entrega: p.entrega, endereco: p.endereco || "",
    bairro: p.bairro || "", taxaACombinar: !!p.taxaACombinar,
    pagamento: p.pagamento || "", troco: p.troco || "",
    pagamentoStatus: p.pagamentoStatus || "",
    obsGeral: p.obsGeral || "", _local: p
  }));
}
function salvarStatusDemo(slug, numero, statusId) {
  const pedidos = B.lerJSON(B.chavePedidos(slug), []);
  const idx = B.STATUS.findIndex(s => s.id === statusId);
  pedidos.forEach(p => { if (p.numero === numero) p.status = idx; });
  B.gravarJSON(B.chavePedidos(slug), pedidos);
}

/* ---------- banco ---------- */
async function carregarLojasBanco(sb) {
  const { data: vinculos, error } = await sb.from("pedidos_loja_usuarios")
    .select("loja_id, papel").eq("user_id", estado.usuario.id);
  if (error) throw error;
  const ehAdmin = (vinculos || []).some(v => v.papel === "admin");
  estado.papel = ehAdmin ? "admin" : "dono";
  let consulta = sb.from("pedidos_lojas").select("id, slug, nome").eq("ativa", true);
  if (!ehAdmin) {
    const ids = (vinculos || []).map(v => v.loja_id).filter(Boolean);
    if (!ids.length) return [];
    consulta = consulta.in("id", ids);
  }
  const { data, error: erro2 } = await consulta.order("nome");
  if (erro2) throw erro2;
  return (data || []).map(l => ({ _id: l.id, slug: l.slug, nome: l.nome }));
}
async function carregarPedidosBanco(sb, lojaId) {
  const { data, error } = await sb.from("pedidos_pedidos")
    .select("*").eq("loja_id", lojaId)
    .order("id", { ascending: false }).limit(200);
  if (error) throw error;
  return (data || []).map(p => ({
    numero: p.id, data: p.created_at, status: p.status,
    cliente: p.cliente_nome || "", whats: p.cliente_whatsapp || "",
    itens: p.itens || [], subtotal: Number(p.subtotal), taxa: Number(p.taxa),
    taxaServico: Number(p.taxa_servico || 0),
    total: Number(p.total), entrega: p.entrega, endereco: p.endereco || "",
    bairro: p.bairro || "", taxaACombinar: !!p.taxa_a_combinar,
    pagamento: p.pagamento || "", troco: p.troco || "",
    pagamentoStatus: p.pagamento_status || "",
    obsGeral: p.observacao || ""
  }));
}

/* ---------- troca de loja / abas ---------- */
async function abrirLoja(slug) {
  estado.excluidos = { categorias: [], itens: [] };
  if (estado.modo === "demo") {
    estado.loja = carregarLojaDemo(slug);
    estado.pedidos = pedidosDemo(slug);
  } else {
    const sb = B.supabase();
    estado.loja = await B.buscarLojaBanco(sb, slug);
    estado.pedidos = await carregarPedidosBanco(sb, estado.loja._id);
  }
  aplicarCores(estado.loja);
  $("#g-loja-nome").textContent = estado.loja.nome +
    (estado.modo === "demo" ? " • demonstração local" : "");
  const seletor = $("#g-seletor-loja");
  seletor.value = slug;
  desenharAba();
}
function desenharSeletor() {
  const seletor = $("#g-seletor-loja");
  seletor.innerHTML = estado.lojas.map(l =>
    '<option value="' + esc(l.slug) + '">' + esc(l.nome) + "</option>").join("");
  $("#g-loja-linha").hidden = estado.lojas.length < 2 && estado.papel !== "admin";
  $("#g-nova-loja").hidden = estado.papel !== "admin";
}
function desenharAba() {
  $$(".g-aba").forEach(b => b.classList.toggle("ativa", b.dataset.aba === estado.aba));
  ["pedidos", "cardapio", "loja"].forEach(aba => {
    $("#g-aba-" + aba).hidden = aba !== estado.aba;
  });
  if (!estado.loja) return;
  if (estado.aba === "pedidos") desenharPedidos();
  if (estado.aba === "cardapio") desenharCardapio();
  if (estado.aba === "loja") desenharLoja();
}

/* ---------- aba Pedidos ---------- */
const nomeStatus = id => (B.STATUS.find(s => s.id === id) || {}).nome || id;
const proximoStatus = id => {
  const ordem = ["recebido", "preparo", "saiu", "entregue"];
  const i = ordem.indexOf(id);
  return i >= 0 && i < ordem.length - 1 ? ordem[i + 1] : null;
};
function whatsCliente(pedido) {
  let n = String(pedido.whats || "").replace(/\D/g, "");
  if (n.length >= 10 && !n.startsWith("55")) n = "55" + n;
  return n;
}
function mensagemStatus(pedido) {
  const loja = estado.loja;
  const itens = pedido.itens.map(i =>
    i.qtd + "x " + i.nome + (i.detalhe ? " — " + i.detalhe : "")).join("\n");
  const cabecalhos = {
    recebido: "Oba! Recebemos seu pedido! 🥳",
    preparo: "Oba! Seu pedido está EM PRODUÇÃO! 🥳",
    saiu: "Oba! Seu pedido SAIU PARA ENTREGA! 🛵",
    entregue: "Pedido entregue! Obrigado pela preferência! ❤️",
    cancelado: "Seu pedido foi cancelado. Qualquer dúvida, chama a gente por aqui."
  };
  return [
    cabecalhos[pedido.status] || "Atualização do seu pedido",
    "Pedido nº " + pedido.numero + " — " + loja.nome,
    itens,
    pedido.entrega
      ? (pedido.taxaACombinar
        ? "🛵 Delivery — " + (pedido.bairro || "outro bairro") +
          " (taxa de entrega a combinar)\n📍 " + pedido.endereco
        : "🛵 Delivery" + (pedido.bairro ? " — " + pedido.bairro : "") +
          " (taxa " + moeda(pedido.taxa) + ")\n📍 " + pedido.endereco)
      : "🏪 Retirada na loja",
    pedido.taxaServico > 0
      ? "Taxa de serviço (Pix): " + moeda(pedido.taxaServico) : "",
    "Pagamento: " + pedido.pagamento +
      (pedido.pagamentoStatus === "pago" ? " (pago online ✓)" : "") +
      (pedido.troco ? " (troco para R$ " + String(pedido.troco).replace(/^R\$\s*/i, "") + ")" : ""),
    "Total: " + moeda(pedido.total) +
      (pedido.entrega && pedido.taxaACombinar
        ? " + taxa de entrega a combinar" : "")
  ].filter(Boolean).join("\n");
}
function desenharPedidos() {
  const el = $("#g-aba-pedidos");
  const cabecalho =
    '<div class="g-linha-topo"><h2>Pedidos</h2>' +
    '<button type="button" class="g-botao-claro" id="g-atualizar-pedidos">↻ Atualizar</button></div>';
  if (!estado.pedidos.length) {
    el.innerHTML = cabecalho +
      '<div class="vazio"><span class="grande">🧾</span>Nenhum pedido ainda.' +
      (estado.modo === "demo"
        ? '<br>Faça um pedido de teste no site neste aparelho, ou:' +
          '<br><br><button type="button" class="g-botao-claro" id="g-pedido-exemplo">Criar pedido de exemplo</button>'
        : "") + "</div>";
  } else {
    el.innerHTML = cabecalho + estado.pedidos.map(p => {
      const quando = new Date(p.data).toLocaleString("pt-BR",
        { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
      const itens = p.itens.map(i =>
        esc(i.qtd + "x " + i.nome) +
        (i.detalhe ? "<small>" + esc(i.detalhe) + "</small>" : "") +
        (i.obs ? "<small>Obs.: " + esc(i.obs) + "</small>" : "")).join("");
      const proximo = proximoStatus(p.status);
      const whats = whatsCliente(p);
      return '<article class="g-pedido' + (p.status === "cancelado" ? " cancelado" : "") + '">' +
        '<div class="g-pedido-topo"><span class="g-pedido-numero">Pedido nº ' + p.numero + "</span>" +
        '<span class="g-status ' + esc(p.status) + '">' + esc(nomeStatus(p.status)) + "</span>" +
        '<span class="g-pedido-quando">' + quando + "</span></div>" +
        '<div class="g-pedido-itens">' + itens + "</div>" +
        '<div class="g-pedido-meta">' +
          "<span>👤 " + esc(p.cliente || "Cliente") +
            (p.whats ? " • " + esc(p.whats) : "") + "</span>" +
          "<span>" + (p.entrega
            ? "🛵 Delivery" + (p.bairro ? " • " + esc(p.bairro) : "") +
              " • " + esc(p.endereco) +
              (p.taxaACombinar ? " • ⚠️ taxa de entrega a combinar" : "")
            : "🏪 Retirada na loja") + "</span>" +
          "<span>Pagamento: " + esc(p.pagamento || "-") +
            (p.pagamentoStatus === "pago" ? " (pago online ✓)"
              : p.pagamentoStatus === "aguardando" ? " (aguardando Pix)" : "") +
            (p.troco ? " (troco para R$ " + esc(String(p.troco).replace(/^R\$\s*/i, "")) + ")" : "") + "</span>" +
          (p.obsGeral ? "<span>📝 " + esc(p.obsGeral) + "</span>" : "") +
        "</div>" +
        '<div class="g-pedido-total">Total ' + moeda(p.total) +
          ' <small style="color:var(--texto-suave)">(subtotal ' + moeda(p.subtotal) +
          (p.entrega && p.taxaACombinar
            ? " + entrega a combinar"
            : " + entrega " + moeda(p.taxa)) +
          (p.taxaServico > 0 ? " + taxa de serviço Pix " + moeda(p.taxaServico) : "") +
          ")</small></div>" +
        '<div class="g-acoes">' +
          (proximo
            ? '<button type="button" class="principal" data-status="' + proximo +
              '" data-numero="' + p.numero + '">→ ' + esc(nomeStatus(proximo)) + "</button>"
            : "") +
          (whats
            ? '<a class="whats" target="_blank" rel="noopener" href="https://wa.me/' + whats +
              "?text=" + encodeURIComponent(mensagemStatus(p)) +
              '">💬 Avisar cliente</a>' +
              '<a target="_blank" rel="noopener" href="https://wa.me/' + whats +
              '">WhatsApp</a>'
            : "") +
          (p.status !== "cancelado" && p.status !== "entregue"
            ? '<button type="button" class="perigo" data-status="cancelado" data-numero="' +
              p.numero + '">Cancelar</button>'
            : "") +
        "</div></article>";
    }).join("");
  }
  $("#g-atualizar-pedidos").addEventListener("click", async () => {
    await abrirLoja(estado.loja.slug);
    avisar("Pedidos atualizados ✓");
  });
  const exemplo = $("#g-pedido-exemplo");
  if (exemplo) exemplo.addEventListener("click", criarPedidoExemplo);
  $$("[data-status]", el).forEach(b => b.addEventListener("click", async () => {
    await mudarStatus(Number(b.dataset.numero), b.dataset.status);
  }));
}
async function mudarStatus(numero, statusId) {
  try {
    if (estado.modo === "demo") {
      salvarStatusDemo(estado.loja.slug, numero, statusId);
    } else {
      const { error } = await B.supabase().from("pedidos_pedidos")
        .update({ status: statusId }).eq("id", numero);
      if (error) throw error;
    }
    const pedido = estado.pedidos.find(p => p.numero === numero);
    if (pedido) pedido.status = statusId;
    desenharPedidos();
    avisar("Pedido nº " + numero + ": " + nomeStatus(statusId) + " ✓");
  } catch (e) {
    console.error(e);
    avisar("Não deu pra mudar o status. Tenta de novo.");
  }
}
function criarPedidoExemplo() {
  const slug = estado.loja.slug;
  const pedidos = B.lerJSON(B.chavePedidos(slug), []);
  const numero = pedidos.reduce((m, p) => Math.max(m, p.numero || 0), 0) + 1;
  const primeiroBairro = B.bairrosEntregaDe(estado.loja.bairrosEntrega)[0];
  const taxaExemplo = primeiroBairro
    ? primeiroBairro.taxa : (estado.loja.taxaEntrega || 0);
  pedidos.unshift({
    numero, data: new Date().toISOString(), status: 0,
    itens: [{ nome: "Pizza Grande", detalhe: "1/2 Caipira + 1/2 Nutella com Ninho",
              obs: "", qtd: 1, precoUnit: 26 }],
    subtotal: 26, taxa: taxaExemplo,
    total: 26 + taxaExemplo,
    entrega: true,
    bairro: primeiroBairro ? primeiroBairro.bairro : "Centro",
    taxaACombinar: false,
    endereco: "Rua de Exemplo, 123 - " +
      (primeiroBairro ? primeiroBairro.bairro : "Centro"),
    pagamento: "Dinheiro", troco: "", obsGeral: "",
    nome: "Cliente Exemplo", whats: ""
  });
  B.gravarJSON(B.chavePedidos(slug), pedidos);
  estado.pedidos = pedidosDemo(slug);
  desenharPedidos();
}

/* ---------- aba Cardápio ---------- */
const paraNumero = v => {
  const n = parseFloat(String(v == null ? "" : v).replace(/\./g, "").replace(",", "."));
  return isNaN(n) ? 0 : Math.round(n * 100) / 100;
};
const valorInput = v => v == null ? "" : String(v).replace(".", ",");

function gruposHTML(grupos, ref) {
  return (grupos || []).map((g, gi) =>
    '<div class="g-grupo"><h4>Grupo de opções: ' + esc(g.nome || "sem nome") + "</h4>" +
    '<div class="g-grade3">' +
      '<label class="g-rotulo">Nome do grupo<input class="campo" value="' + esc(g.nome || "") +
        '" data-ref="' + ref + '" data-grupo="' + gi + '" data-gcampo="nome"></label>' +
      '<label class="g-rotulo">Tipo<select class="campo" data-ref="' + ref +
        '" data-grupo="' + gi + '" data-gcampo="tipo">' +
        '<option value="unica"' + (g.tipo === "unica" ? " selected" : "") + '>Escolha 1 (tamanho/molho)</option>' +
        '<option value="multipla"' + (g.tipo === "multipla" ? " selected" : "") + '>Várias (adicionais)</option>' +
      "</select></label>" +
      '<label class="g-interruptor" style="align-self:end;padding-bottom:12px">' +
        '<input type="checkbox" data-ref="' + ref + '" data-grupo="' + gi +
        '" data-gcampo="obrigatoria"' + (g.obrigatoria ? " checked" : "") + "> Obrigatório</label>" +
    "</div>" +
    (g.tipo === "multipla"
      ? '<div class="g-grade2" style="margin-top:10px">' +
        '<label class="g-rotulo">Mínimo de escolhas<input class="campo" inputmode="numeric" value="' +
          esc(g.minimo == null ? 0 : g.minimo) + '" data-ref="' + ref + '" data-grupo="' + gi +
          '" data-gcampo="minimo"></label>' +
        '<label class="g-rotulo">Máximo de escolhas<input class="campo" inputmode="numeric" value="' +
          esc(g.maximo == null ? "" : g.maximo) + '" data-ref="' + ref + '" data-grupo="' + gi +
          '" data-gcampo="maximo"></label></div>'
      : "") +
    (g.opcoes || []).map((op, oi) =>
      '<div class="g-opcao-linha">' +
        '<label class="g-rotulo">Opção<input class="campo" value="' + esc(op.nome || "") +
          '" data-ref="' + ref + '" data-grupo="' + gi + '" data-opcao="' + oi + '" data-ocampo="nome"></label>' +
        '<label class="g-rotulo">Preço total<small>substitui o base</small><input class="campo" inputmode="decimal" value="' +
          valorInput(op.preco) + '" data-ref="' + ref + '" data-grupo="' + gi + '" data-opcao="' + oi +
          '" data-ocampo="preco"></label>' +
        '<label class="g-rotulo">Acréscimo<small>soma ao preço</small><input class="campo" inputmode="decimal" value="' +
          valorInput(op.acrescimo) + '" data-ref="' + ref + '" data-grupo="' + gi + '" data-opcao="' + oi +
          '" data-ocampo="acrescimo"></label>' +
        '<label class="g-interruptor"><input type="checkbox" data-ref="' + ref + '" data-grupo="' + gi +
          '" data-opcao="' + oi + '" data-ocampo="padrao"' + (op.padrao ? " checked" : "") + "> Padrão</label>" +
        '<button type="button" class="g-botao-claro" data-acao="excluir-opcao" data-ref="' + ref +
          '" data-grupo="' + gi + '" data-opcao="' + oi + '">Excluir</button>' +
      "</div>").join("") +
    '<div class="g-botoes-mini">' +
      '<button type="button" data-acao="nova-opcao" data-ref="' + ref + '" data-grupo="' + gi + '">+ Opção</button>' +
      '<button type="button" class="perigo" data-acao="excluir-grupo" data-ref="' + ref +
        '" data-grupo="' + gi + '">Excluir grupo</button>' +
    "</div></div>"
  ).join("") +
  '<div class="g-botoes-mini"><button type="button" data-acao="novo-grupo" data-ref="' +
    ref + '">+ Grupo de opções (tamanho, molho, adicionais...)</button></div>';
}

function desenharCardapio() {
  const loja = estado.loja;
  $("#g-aba-cardapio").innerHTML =
    '<div class="g-linha-topo"><h2>Cardápio</h2></div>' +
    '<p class="g-ajuda" style="margin-bottom:14px">Altere o que quiser e toque em ' +
    "<strong>Salvar cardápio</strong> no fim. Item <strong>pausado</strong> some do site " +
    "(esgotado) sem precisar excluir.</p>" +
    loja.categorias.map((cat, ci) =>
      '<section class="g-categoria">' +
      '<div class="g-categoria-topo"><div class="g-grade2">' +
        '<label class="g-rotulo">Nome da categoria<input class="campo" value="' + esc(cat.nome) +
          '" data-cat="' + ci + '" data-ccampo="nome"></label>' +
        '<label class="g-rotulo">Tipo<select class="campo" data-cat="' + ci + '" data-ccampo="tipo">' +
          '<option value="simples"' + (cat.tipo !== "montavel" ? " selected" : "") + ">Itens simples / configuráveis</option>" +
          '<option value="montavel"' + (cat.tipo === "montavel" ? " selected" : "") + ">Montável meio a meio (pizza)</option>" +
        "</select></label></div>" +
        '<label class="g-rotulo">Descrição da categoria<input class="campo" value="' +
          esc(cat.descricao || "") + '" data-cat="' + ci + '" data-ccampo="descricao"></label>' +
      "</div>" +
      (cat.tipo === "montavel"
        ? '<div class="g-grade3" style="margin-top:10px">' +
          '<label class="g-rotulo">Nome do item montado<input class="campo" value="' +
            esc((cat.montador || {}).nomeItem || "") + '" data-cat="' + ci + '" data-mcampo="nomeItem"></label>' +
          '<label class="g-rotulo">Detalhe<input class="campo" value="' +
            esc((cat.montador || {}).detalhe || "") + '" data-cat="' + ci + '" data-mcampo="detalhe"></label>' +
          '<label class="g-rotulo">Máx. de sabores<input class="campo" inputmode="numeric" value="' +
            esc((cat.montador || {}).maxSabores || 2) + '" data-cat="' + ci + '" data-mcampo="maxSabores"></label>' +
          "</div>" + gruposHTML((cat.montador || {}).opcoes, "m:" + ci)
        : "") +
      cat.itens.map((item, ii) =>
        '<article class="g-item' + (item.pausado ? " pausado" : "") + '">' +
        '<div class="g-item-topo">' +
          (item.foto ? '<img class="g-item-foto" src="' + esc(item.foto) + '" alt="">'
                     : '<div class="g-item-semfoto">' + esc((item.nome || "?").charAt(0)) + "</div>") +
          '<div style="flex:1"><strong>' + esc(item.nome || "Item sem nome") + "</strong>" +
          '<div class="g-ajuda">' + moeda(item.preco) +
            (item.pausado ? " • PAUSADO (fora do site)" : "") + "</div></div>" +
        "</div>" +
        '<div class="g-grade2" style="margin-top:12px">' +
          '<label class="g-rotulo">Nome<input class="campo" value="' + esc(item.nome) +
            '" data-cat="' + ci + '" data-item="' + ii + '" data-icampo="nome"></label>' +
          '<label class="g-rotulo">Preço (R$)<input class="campo" inputmode="decimal" value="' +
            valorInput(item.preco) + '" data-cat="' + ci + '" data-item="' + ii + '" data-icampo="preco"></label>' +
        "</div>" +
        '<label class="g-rotulo" style="margin-top:10px">Descrição<input class="campo" value="' +
          esc(item.descricao || "") + '" data-cat="' + ci + '" data-item="' + ii + '" data-icampo="descricao"></label>' +
        '<div class="g-foto-linha" style="margin-top:10px">' +
          '<label class="g-rotulo">Foto (endereço/URL)<input class="campo" value="' + esc(item.foto || "") +
            '" placeholder="assets/foto.jpg ou https://..." data-cat="' + ci + '" data-item="' + ii +
            '" data-icampo="foto"></label>' +
          '<label class="g-botao-claro" style="text-align:center;cursor:pointer">Enviar foto' +
            '<input type="file" accept="image/*" hidden data-upload="item" data-cat="' + ci +
            '" data-item="' + ii + '"></label>' +
        "</div>" +
        '<div class="g-interruptores">' +
          '<label class="g-interruptor"><input type="checkbox" data-cat="' + ci + '" data-item="' + ii +
            '" data-icampo="pausado"' + (item.pausado ? " checked" : "") + "> Pausado (esgotado)</label>" +
          '<label class="g-interruptor"><input type="checkbox" data-cat="' + ci + '" data-item="' + ii +
            '" data-icampo="destaque"' + (item.destaque ? " checked" : "") + "> Destaque</label>" +
        "</div>" +
        gruposHTML(item.opcoes, "i:" + ci + ":" + ii) +
        '<div class="g-botoes-mini">' +
          '<button type="button" data-acao="item-sobe" data-cat="' + ci + '" data-item="' + ii + '">↑ Subir</button>' +
          '<button type="button" data-acao="item-desce" data-cat="' + ci + '" data-item="' + ii + '">↓ Descer</button>' +
          '<button type="button" class="perigo" data-acao="excluir-item" data-cat="' + ci +
            '" data-item="' + ii + '">Excluir item</button>' +
        "</div></article>"
      ).join("") +
      '<div class="g-botoes-mini">' +
        '<button type="button" data-acao="novo-item" data-cat="' + ci + '">+ Novo item</button>' +
        '<button type="button" data-acao="cat-sobe" data-cat="' + ci + '">↑ Categoria</button>' +
        '<button type="button" data-acao="cat-desce" data-cat="' + ci + '">↓ Categoria</button>' +
        '<button type="button" class="perigo" data-acao="excluir-categoria" data-cat="' + ci + '">Excluir categoria</button>' +
      "</div></section>"
    ).join("") +
    '<div class="g-botoes-mini"><button type="button" data-acao="nova-categoria">+ Nova categoria</button></div>' +
    '<button type="button" class="botao-principal g-salvar" id="g-salvar-cardapio">' +
      "<span>Salvar cardápio</span></button>";
  ligarCardapio();
}

function fonteOpcoes(ref) {
  const partes = ref.split(":");
  const cat = estado.loja.categorias[Number(partes[1])];
  if (partes[0] === "m") {
    cat.montador = cat.montador || { nomeItem: "", detalhe: "", maxSabores: 2 };
    cat.montador.opcoes = cat.montador.opcoes || [];
    return cat.montador.opcoes;
  }
  const item = cat.itens[Number(partes[2])];
  item.opcoes = item.opcoes || [];
  return item.opcoes;
}
function mover(lista, i, direcao) {
  const j = i + direcao;
  if (j < 0 || j >= lista.length) return;
  [lista[i], lista[j]] = [lista[j], lista[i]];
}

function ligarCardapio() {
  const raiz = $("#g-aba-cardapio");
  raiz.oninput = e => {
    const el = e.target, loja = estado.loja;
    if (el.dataset.ccampo && el.dataset.cat != null && el.dataset.item == null) {
      loja.categorias[+el.dataset.cat][el.dataset.ccampo] = el.value;
    } else if (el.dataset.mcampo) {
      const cat = loja.categorias[+el.dataset.cat];
      cat.montador = cat.montador || {};
      cat.montador[el.dataset.mcampo] =
        el.dataset.mcampo === "maxSabores" ? Math.max(1, parseInt(el.value, 10) || 2) : el.value;
    } else if (el.dataset.icampo) {
      const item = loja.categorias[+el.dataset.cat].itens[+el.dataset.item];
      if (el.type === "checkbox") item[el.dataset.icampo] = el.checked;
      else if (el.dataset.icampo === "preco") item.preco = paraNumero(el.value);
      else item[el.dataset.icampo] = el.value;
    } else if (el.dataset.gcampo) {
      const grupo = fonteOpcoes(el.dataset.ref)[+el.dataset.grupo];
      if (el.type === "checkbox") grupo[el.dataset.gcampo] = el.checked;
      else if (el.dataset.gcampo === "minimo" || el.dataset.gcampo === "maximo")
        grupo[el.dataset.gcampo] = el.value === "" ? undefined : parseInt(el.value, 10) || 0;
      else grupo[el.dataset.gcampo] = el.value;
    } else if (el.dataset.ocampo) {
      const op = fonteOpcoes(el.dataset.ref)[+el.dataset.grupo].opcoes[+el.dataset.opcao];
      if (el.type === "checkbox") op[el.dataset.ocampo] = el.checked;
      else if (el.dataset.ocampo === "preco" || el.dataset.ocampo === "acrescimo")
        op[el.dataset.ocampo] = el.value === "" ? undefined : paraNumero(el.value);
      else op[el.dataset.ocampo] = el.value;
    }
  };
  raiz.onchange = async e => {
    const el = e.target;
    if (el.dataset.ccampo === "tipo" || el.dataset.gcampo === "tipo" ||
        el.dataset.icampo === "pausado" || el.dataset.icampo === "foto") {
      desenharCardapio();
    }
    if (el.dataset.upload === "item" && el.files && el.files[0]) {
      const url = await enviarFoto(el.files[0]);
      if (url) {
        estado.loja.categorias[+el.dataset.cat].itens[+el.dataset.item].foto = url;
        desenharCardapio();
        avisar("Foto enviada ✓ Não esquece de salvar o cardápio.");
      }
    }
  };
  raiz.onclick = e => {
    const btn = e.target.closest("[data-acao]");
    if (!btn) return;
    const loja = estado.loja, ci = Number(btn.dataset.cat), ii = Number(btn.dataset.item);
    const acao = btn.dataset.acao;
    if (acao === "nova-categoria")
      loja.categorias.push({ id: "categoria-" + Date.now(), nome: "Nova categoria", tipo: "simples", itens: [] });
    else if (acao === "excluir-categoria") {
      if (!confirm("Excluir a categoria e todos os itens dela?")) return;
      const [removida] = loja.categorias.splice(ci, 1);
      if (removida && removida._id) estado.excluidos.categorias.push(removida._id);
    }
    else if (acao === "cat-sobe") mover(loja.categorias, ci, -1);
    else if (acao === "cat-desce") mover(loja.categorias, ci, 1);
    else if (acao === "novo-item")
      loja.categorias[ci].itens.push({ id: "item-" + Date.now(), nome: "Novo item", preco: 0, foto: "", descricao: "" });
    else if (acao === "excluir-item") {
      if (!confirm("Excluir este item do cardápio?")) return;
      const [removido] = loja.categorias[ci].itens.splice(ii, 1);
      if (removido && removido._id) estado.excluidos.itens.push(removido._id);
    }
    else if (acao === "item-sobe") mover(loja.categorias[ci].itens, ii, -1);
    else if (acao === "item-desce") mover(loja.categorias[ci].itens, ii, 1);
    else if (acao === "novo-grupo")
      fonteOpcoes(btn.dataset.ref).push({
        id: "grupo-" + Date.now(), nome: "Novo grupo", tipo: "multipla",
        obrigatoria: false, minimo: 0, maximo: 3,
        opcoes: [{ id: "opcao-" + Date.now(), nome: "Nova opção", acrescimo: 0 }]
      });
    else if (acao === "excluir-grupo")
      fonteOpcoes(btn.dataset.ref).splice(Number(btn.dataset.grupo), 1);
    else if (acao === "nova-opcao")
      fonteOpcoes(btn.dataset.ref)[Number(btn.dataset.grupo)].opcoes
        .push({ id: "opcao-" + Date.now(), nome: "Nova opção", acrescimo: 0 });
    else if (acao === "excluir-opcao")
      fonteOpcoes(btn.dataset.ref)[Number(btn.dataset.grupo)].opcoes
        .splice(Number(btn.dataset.opcao), 1);
    else return;
    desenharCardapio();
  };
  $("#g-salvar-cardapio").addEventListener("click", salvarCardapio);
}

/* garante ids/slugs únicos antes de salvar */
function normalizarCardapio(loja) {
  const usados = new Set();
  const unico = base => {
    let id = B.slugify(base), n = 2;
    while (usados.has(id)) id = B.slugify(base) + "-" + (n++);
    usados.add(id);
    return id;
  };
  loja.categorias.forEach(cat => {
    cat.id = unico(cat.id && !/^\d+$/.test(cat.id) ? cat.id : cat.nome);
    if (cat.tipo === "montavel") {
      cat.montador = Object.assign(
        { nomeItem: "Item montável", detalhe: "", maxSabores: 2, regraPreco: "media" },
        cat.montador || {});
    }
    cat.itens.forEach(item => {
      item.id = unico(item.id && !/^\d+$/.test(item.id) ? item.id : item.nome);
      item.preco = paraNumero(item.preco);
      (item.opcoes || []).forEach(g => {
        g.id = unico(g.id || g.nome);
        (g.opcoes || []).forEach(op => { op.id = unico(op.id || op.nome); });
      });
    });
    ((cat.montador || {}).opcoes || []).forEach(g => {
      g.id = unico(g.id || g.nome);
      (g.opcoes || []).forEach(op => { op.id = unico(op.id || op.nome); });
    });
  });
}
async function salvarCardapio() {
  const loja = estado.loja;
  normalizarCardapio(loja);
  try {
    if (estado.modo === "demo") {
      B.salvarLojaDemo(loja);
    } else {
      await salvarCardapioBanco(loja);
      estado.excluidos = { categorias: [], itens: [] };
      estado.loja = await B.buscarLojaBanco(B.supabase(), loja.slug);
      desenharCardapio();
    }
    avisar("Cardápio salvo ✓ Já vale no site" +
      (estado.modo === "demo" ? " (neste aparelho)." : "."));
  } catch (e) {
    console.error(e);
    avisar("Não deu pra salvar o cardápio: " + (e.message || e));
  }
}

/* ---------- salvar no banco / foto no Storage ---------- */
const ehUuid = v => /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(String(v || ""));
async function salvarGruposBanco(sb, lojaId, grupos, dono) {
  // apaga os grupos atuais do item/categoria e regrava (opções vão junto)
  let apagar = sb.from("pedidos_opcoes_grupos").delete().eq("loja_id", lojaId);
  apagar = dono.item_id ? apagar.eq("item_id", dono.item_id)
                        : apagar.eq("categoria_id", dono.categoria_id);
  const { error: erroApagar } = await apagar;
  if (erroApagar) throw erroApagar;
  for (const [gi, g] of (grupos || []).entries()) {
    const { data: grupo, error } = await sb.from("pedidos_opcoes_grupos").insert({
      loja_id: lojaId, item_id: dono.item_id || null,
      categoria_id: dono.categoria_id || null,
      slug: g.id, nome: g.nome, tipo: g.tipo,
      obrigatoria: !!g.obrigatoria,
      minimo: g.minimo == null ? null : g.minimo,
      maximo: g.maximo == null ? null : g.maximo, ordem: gi
    }).select("id").single();
    if (error) throw error;
    if ((g.opcoes || []).length) {
      const { error: erroOp } = await sb.from("pedidos_opcoes").insert(
        g.opcoes.map((op, oi) => ({
          grupo_id: grupo.id, loja_id: lojaId, slug: op.id, nome: op.nome,
          preco: op.preco == null ? null : op.preco,
          acrescimo: op.acrescimo == null ? null : op.acrescimo,
          padrao: !!op.padrao, foto_url: op.foto || "", ordem: oi
        })));
      if (erroOp) throw erroOp;
    }
  }
}
async function salvarCardapioBanco(loja) {
  const sb = B.supabase();
  if (estado.excluidos.itens.length) {
    const { error } = await sb.from("pedidos_itens")
      .delete().in("id", estado.excluidos.itens);
    if (error) throw error;
  }
  if (estado.excluidos.categorias.length) {
    const { error } = await sb.from("pedidos_categorias")
      .delete().in("id", estado.excluidos.categorias);
    if (error) throw error;
  }
  for (const [ci, cat] of loja.categorias.entries()) {
    const linhaCat = {
      loja_id: loja._id, slug: cat.id, nome: cat.nome,
      descricao: cat.descricao || "", tipo: cat.tipo || "simples",
      montador: cat.tipo === "montavel"
        ? { nomeItem: cat.montador.nomeItem, detalhe: cat.montador.detalhe,
            maxSabores: cat.montador.maxSabores, regraPreco: "media" }
        : {},
      ordem: ci, ativa: true
    };
    if (ehUuid(cat._id)) linhaCat.id = cat._id;
    const { data: catSalva, error: erroCat } = await sb
      .from("pedidos_categorias")
      .upsert(linhaCat, { onConflict: "loja_id,slug" })
      .select("id").single();
    if (erroCat) throw erroCat;
    cat._id = catSalva.id;
    await salvarGruposBanco(sb, loja._id,
      cat.tipo === "montavel" ? (cat.montador.opcoes || []) : [],
      { categoria_id: cat._id });
    for (const [ii, item] of cat.itens.entries()) {
      const linhaItem = {
        loja_id: loja._id, categoria_id: cat._id, slug: item.id,
        nome: item.nome, descricao: item.descricao || "",
        preco: item.preco, foto_url: item.foto || "",
        destaque: !!item.destaque, pausado: !!item.pausado, ordem: ii
      };
      if (ehUuid(item._id)) linhaItem.id = item._id;
      const { data: itemSalvo, error: erroItem } = await sb
        .from("pedidos_itens")
        .upsert(linhaItem, { onConflict: "categoria_id,slug" })
        .select("id").single();
      if (erroItem) throw erroItem;
      item._id = itemSalvo.id;
      await salvarGruposBanco(sb, loja._id, item.opcoes || [], { item_id: item._id });
    }
  }
}
async function enviarFoto(arquivo) {
  if (estado.modo === "demo") {
    avisar("Na demonstração local, cole o endereço (URL) da foto. " +
      "Upload de foto funciona com o banco ligado.");
    return null;
  }
  try {
    const sb = B.supabase();
    const extensao = (arquivo.name.split(".").pop() || "jpg").toLowerCase();
    const caminho = estado.loja.slug + "/" + Date.now() + "-" +
      B.slugify(arquivo.name.replace(/\.[^.]+$/, "")) + "." + extensao;
    const { error } = await sb.storage.from("pedidos-fotos")
      .upload(caminho, arquivo, { upsert: true });
    if (error) throw error;
    return sb.storage.from("pedidos-fotos").getPublicUrl(caminho).data.publicUrl;
  } catch (e) {
    console.error(e);
    avisar("Não deu pra enviar a foto: " + (e.message || e));
    return null;
  }
}

/* ---------- aba Loja ---------- */
const PAGAMENTOS_MODELO = [
  { id: "pix", nome: "Pix", detalhe: "Pagamento na confirmação do pedido" },
  { id: "dinheiro", nome: "Dinheiro", detalhe: "Pagamento na entrega", pedeTroco: true },
  { id: "cartao", nome: "Cartão na entrega", detalhe: "Crédito ou débito na maquininha" }
];
function desenharLoja() {
  const loja = estado.loja;
  loja.horarios = B.horariosPadrao(loja);
  const cores = loja.cores || (loja.cores = {});
  const campoCor = (chave, rotulo) =>
    '<label class="g-rotulo">' + rotulo + '<input type="color" value="' +
    esc(cores[chave] || "#17100c") + '" data-lcor="' + chave + '"></label>';
  $("#g-aba-loja").innerHTML =
    '<div class="g-linha-topo"><h2>Dados da loja</h2></div>' +
    '<section class="g-categoria">' +
      '<div class="g-interruptores" style="margin:0 0 6px">' +
        '<label class="g-interruptor"><input type="checkbox" data-lcampo="fechadaManual"' +
          (loja.fechadaManual ? " checked" : "") +
          "> Pausar pedidos agora (loja fechada no site)</label>" +
        '<label class="g-interruptor"><input type="checkbox" data-lcampo="aceitarForaDoHorario"' +
          (loja.aceitarForaDoHorario ? " checked" : "") +
          "> Aceitar pedido fora do horário</label>" +
        '<label class="g-interruptor"><input type="checkbox" data-lcampo="demo"' +
          (loja.demo ? " checked" : "") +
          "> Modo demonstração (pedidos vão pro WhatsApp de teste)</label>" +
      "</div>" +
      '<div class="g-grade2" style="margin-top:12px">' +
        '<label class="g-rotulo">Nome da loja<input class="campo" value="' + esc(loja.nome) + '" data-lcampo="nome"></label>' +
        '<label class="g-rotulo">Slogan<input class="campo" value="' + esc(loja.slogan || "") + '" data-lcampo="slogan"></label>' +
        '<label class="g-rotulo">WhatsApp da loja<small>só números, com DDD</small><input class="campo" inputmode="tel" value="' +
          esc(loja.whatsapp || "") + '" data-lcampo="whatsapp"></label>' +
        '<label class="g-rotulo">WhatsApp (como aparece)<input class="campo" value="' +
          esc(loja.whatsappTexto || "") + '" data-lcampo="whatsappTexto"></label>' +
        '<label class="g-rotulo">WhatsApp de teste (demo)<input class="campo" inputmode="tel" value="' +
          esc(loja.demoWhatsapp || "") + '" data-lcampo="demoWhatsapp"></label>' +
        '<label class="g-rotulo">Instagram<input class="campo" value="' + esc(loja.instagram || "") +
          '" placeholder="@sualoja" data-lcampo="instagram"></label>' +
      "</div>" +
      '<label class="g-rotulo" style="margin-top:10px">Endereço<input class="campo" value="' +
        esc(loja.endereco || "") + '" data-lcampo="endereco"></label>' +
      '<div class="g-foto-linha" style="margin-top:10px">' +
        '<label class="g-rotulo">Logo (URL)<input class="campo" value="' + esc(loja.logo || "") + '" data-lcampo="logo"></label>' +
        '<label class="g-botao-claro" style="text-align:center;cursor:pointer">Enviar logo' +
          '<input type="file" accept="image/*" hidden data-upload-loja="logo"></label></div>' +
      '<div class="g-foto-linha" style="margin-top:10px">' +
        '<label class="g-rotulo">Foto de capa (URL)<input class="campo" value="' + esc(loja.fotoCapa || "") + '" data-lcampo="fotoCapa"></label>' +
        '<label class="g-botao-claro" style="text-align:center;cursor:pointer">Enviar capa' +
          '<input type="file" accept="image/*" hidden data-upload-loja="fotoCapa"></label></div>' +
    "</section>" +
    '<section class="g-categoria"><h3 style="margin-bottom:10px">Cores do site</h3>' +
      '<div class="g-cores">' +
        campoCor("fundo", "Fundo") + campoCor("superficie", "Cartões") +
        campoCor("primaria", "Cor principal") + campoCor("secundaria", "Destaque") +
        campoCor("creme", "Texto") + campoCor("textoSuave", "Texto suave") +
      "</div></section>" +
    '<section class="g-categoria"><h3 style="margin-bottom:6px">Horário de funcionamento</h3>' +
      loja.horarios.map((h, i) =>
        '<div class="g-horario"><span class="dia">' + B.DIAS[h.dia] + "</span>" +
        '<label class="g-interruptor"><input type="checkbox" data-horario="' + i +
          '" data-hcampo="fechado"' + (h.fechado ? " checked" : "") + "> Fechado</label>" +
        '<input class="campo" type="time" value="' + esc(h.abre || "18:00") +
          '" data-horario="' + i + '" data-hcampo="abre"' + (h.fechado ? " disabled" : "") + ">" +
        '<input class="campo" type="time" value="' + esc(h.fecha || "23:00") +
          '" data-horario="' + i + '" data-hcampo="fecha"' + (h.fechado ? " disabled" : "") + ">" +
        "</div>").join("") +
      '<p class="g-ajuda" style="margin-top:8px">No site aparece: <strong id="g-horario-texto">' +
        esc(B.horarioTextoDe(loja.horarios)) + "</strong></p>" +
    "</section>" +
    '<section class="g-categoria"><h3 style="margin-bottom:10px">Pedido e pagamento</h3>' +
      '<div class="g-grade3">' +
        '<label class="g-rotulo">Taxa de entrega fixa (R$)' +
          "<small>só vale se a lista de bairros estiver vazia</small>" +
          '<input class="campo" inputmode="decimal" value="' +
          valorInput(loja.taxaEntrega) + '" data-lnumero="taxaEntrega"></label>' +
        '<label class="g-rotulo">Pedido mínimo (R$)<input class="campo" inputmode="decimal" value="' +
          valorInput(loja.pedidoMinimo) + '" data-lnumero="pedidoMinimo"></label>' +
        '<label class="g-rotulo">Tempo estimado<input class="campo" value="' +
          esc(loja.tempoEntregaTexto || "") + '" placeholder="Ex.: 40 a 60 min" data-lcampo="tempoEntregaTexto"></label>' +
      "</div>" +
      '<span class="rotulo">Taxa de entrega por bairro</span>' +
      '<p class="g-ajuda" style="margin:0 0 10px">Com bairros cadastrados, o cliente ' +
      "escolhe o bairro no checkout e paga a taxa dele. Bairro fora da lista entra como " +
      "“taxa a combinar” (você confirma no WhatsApp). Lista vazia = taxa fixa acima " +
      "pra todo mundo. A lista também aparece em “Mais informações” no site.</p>" +
      '<div id="g-bairros">' +
      ((Array.isArray(loja.bairrosEntrega) ? loja.bairrosEntrega : [])
        .map((b, i) =>
        '<div class="g-bairro-linha">' +
          '<label class="g-rotulo">Bairro<input class="campo" value="' + esc(b.bairro) +
            '" placeholder="Ex.: São Gerardo" data-bairro="' + i + '" data-bcampo="bairro"></label>' +
          '<label class="g-rotulo">Taxa (R$)<input class="campo" inputmode="decimal" value="' +
            valorInput(b.taxa) + '" data-bairro="' + i + '" data-bcampo="taxa"></label>' +
          '<button type="button" class="g-botao-claro perigo" data-remover-bairro="' + i +
            '">Remover</button>' +
        "</div>").join("")) +
      "</div>" +
      '<button type="button" class="g-botao-claro" id="g-adicionar-bairro" ' +
        'style="margin-top:10px">+ Adicionar bairro</button>' +
      '<span class="rotulo">Formas de pagamento aceitas</span><div class="g-interruptores" style="margin-top:0">' +
        PAGAMENTOS_MODELO.map(p =>
          '<label class="g-interruptor"><input type="checkbox" data-pagamento="' + p.id + '"' +
          ((loja.pagamentos || []).some(x => x.id === p.id) ? " checked" : "") + "> " +
          esc(p.nome) + "</label>").join("") +
      "</div>" +
      '<p class="g-ajuda" style="margin-top:10px">Pix desmarcado no Pix online abaixo = ' +
      "Pix manual (cliente paga na confirmação e manda o comprovante).</p>" +
      '<span class="rotulo">Pix online com split (Mercado Pago)</span>' +
      '<div class="g-interruptores" style="margin-top:0">' +
        '<label class="g-interruptor"><input type="checkbox" data-lcampo="pixOnline"' +
          (loja.pixOnline ? " checked" : "") +
          "> Ligar Pix online (QR Code no site + confirmação automática)</label>" +
      "</div>" +
      '<div class="g-grade2" style="margin-top:10px">' +
        '<label class="g-rotulo">Taxa de serviço do Pix (R$ por pedido)' +
          "<small>o cliente paga a mais no Pix; vai pro Tony via split</small>" +
          '<input class="campo" inputmode="decimal" value="' +
          valorInput(loja.taxaServicoPix == null ? 1 : loja.taxaServicoPix) +
          '" data-lnumero="taxaServicoPix"></label>' +
      "</div>" +
      '<p class="g-ajuda" style="margin-top:10px">⚠️ Só ligue depois de seguir o guia ' +
      "(banco/PIX-ONLINE-GUIA.md): conta/aplicação no Mercado Pago, SQL do Pix, " +
      "secrets no Supabase e loja conectada. Ligar antes disso faz o site tentar o " +
      "QR Code, falhar e cair pro WhatsApp (o pedido não trava, mas a taxa entra no total). " +
      "Este campo é editável aqui no painel da loja (dono e admin).</p>" +
    "</section>" +
    '<button type="button" class="botao-principal g-salvar" id="g-salvar-loja">' +
      "<span>Salvar dados da loja</span></button>";
  ligarLoja();
}
function ligarLoja() {
  const raiz = $("#g-aba-loja"), loja = estado.loja;
  raiz.oninput = e => {
    const el = e.target;
    if (el.dataset.lcampo)
      loja[el.dataset.lcampo] = el.type === "checkbox" ? el.checked : el.value;
    else if (el.dataset.lnumero) loja[el.dataset.lnumero] = paraNumero(el.value);
    else if (el.dataset.lcor) { loja.cores[el.dataset.lcor] = el.value; aplicarCores(loja); }
    else if (el.dataset.hcampo) {
      const h = loja.horarios[+el.dataset.horario];
      h[el.dataset.hcampo] = el.type === "checkbox" ? el.checked : el.value;
      $("#g-horario-texto").textContent = B.horarioTextoDe(loja.horarios);
    } else if (el.dataset.pagamento) {
      const marcados = $$("[data-pagamento]", raiz)
        .filter(x => x.checked).map(x => x.dataset.pagamento);
      loja.pagamentos = PAGAMENTOS_MODELO.filter(p => marcados.includes(p.id));
    } else if (el.dataset.bcampo) {
      if (!Array.isArray(loja.bairrosEntrega)) loja.bairrosEntrega = [];
      const linhaBairro = loja.bairrosEntrega[+el.dataset.bairro];
      if (linhaBairro)
        linhaBairro[el.dataset.bcampo] =
          el.dataset.bcampo === "taxa" ? paraNumero(el.value) : el.value;
    }
  };
  raiz.onclick = e => {
    const remover = e.target.closest("[data-remover-bairro]");
    if (remover) {
      loja.bairrosEntrega.splice(+remover.dataset.removerBairro, 1);
      desenharLoja();
      return;
    }
    if (e.target.closest("#g-adicionar-bairro")) {
      if (!Array.isArray(loja.bairrosEntrega)) loja.bairrosEntrega = [];
      loja.bairrosEntrega.push({ bairro: "", taxa: 0 });
      desenharLoja();
      const campos = $$("[data-bcampo='bairro']", $("#g-aba-loja"));
      if (campos.length) campos[campos.length - 1].focus();
    }
  };
  raiz.onchange = async e => {
    const el = e.target;
    if (el.dataset.hcampo === "fechado") desenharLoja();
    if (el.dataset.uploadLoja && el.files && el.files[0]) {
      const url = await enviarFoto(el.files[0]);
      if (url) {
        loja[el.dataset.uploadLoja] = url;
        desenharLoja();
        avisar("Foto enviada ✓ Não esquece de salvar.");
      }
    }
  };
  $("#g-salvar-loja").addEventListener("click", salvarLoja);
}
async function salvarLoja() {
  const loja = estado.loja;
  loja.whatsapp = String(loja.whatsapp || "").replace(/\D/g, "");
  if (loja.whatsapp && loja.whatsapp.length >= 10 && !loja.whatsapp.startsWith("55"))
    loja.whatsapp = "55" + loja.whatsapp;
  loja.demoWhatsapp = String(loja.demoWhatsapp || "").replace(/\D/g, "");
  loja.horarios = B.horariosPadrao(loja);
  loja.horarioTexto = B.horarioTextoDe(loja.horarios);
  loja.diasAbertos = loja.horarios.filter(h => !h.fechado).map(h => h.dia);
  const primeiro = loja.horarios.find(h => !h.fechado);
  if (primeiro) {
    loja.horaAbre = parseInt(primeiro.abre, 10);
    loja.horaFecha = parseInt(primeiro.fecha, 10);
  }
  /* bairros: tira linha vazia/duplicada antes de salvar */
  loja.bairrosEntrega = B.bairrosEntregaDe(loja.bairrosEntrega);
  if (loja.instagram && !loja.instagramUrl)
    loja.instagramUrl = "https://www.instagram.com/" +
      loja.instagram.replace(/^@/, "") + "/";
  try {
    if (estado.modo === "demo") {
      B.salvarLojaDemo(loja);
    } else {
      const linha = B.linhaDaLoja(loja);
      let { error } = await B.supabase().from("pedidos_lojas")
        .update(linha).eq("id", loja._id);
      if (error && B.erroColunaPix(error)) {
        /* SQL do Pix ainda não rodado: salva o resto sem as
           colunas novas, em vez de travar o painel */
        ({ error } = await B.supabase().from("pedidos_lojas")
          .update(B.semColunasPix(linha)).eq("id", loja._id));
        if (!error) {
          avisar("Salvo, mas Pix online/bairros precisam dos SQLs " +
            "banco/pix-online.sql e banco/taxa-por-bairro.sql no Supabase.");
          return;
        }
      }
      if (error) throw error;
    }
    $("#g-loja-nome").textContent = loja.nome +
      (estado.modo === "demo" ? " • demonstração local" : "");
    avisar("Dados da loja salvos ✓ Já vale no site" +
      (estado.modo === "demo" ? " (neste aparelho)." : "."));
  } catch (e) {
    console.error(e);
    avisar("Não deu pra salvar: " + (e.message || e));
  }
}

/* ---------- criar loja nova (admin) ---------- */
async function criarLojaNova() {
  const nome = prompt("Nome da loja nova:");
  if (!nome) return;
  const slug = B.slugify(prompt("Endereço (slug) da loja:", B.slugify(nome)) || nome);
  if (estado.lojas.some(l => l.slug === slug)) {
    avisar("Já existe uma loja com esse slug.");
    return;
  }
  try {
    if (estado.modo === "demo") {
      const nova = lojaNova(nome, slug);
      B.salvarLojaDemo(nova);
      estado.lojas.push({ slug, nome });
    } else {
      const nova = lojaNova(nome, slug);
      const linhaNova = B.linhaDaLoja(nova);
      let { data, error } = await B.supabase().from("pedidos_lojas")
        .insert(linhaNova).select("id, slug, nome").single();
      if (error && B.erroColunaPix(error)) {
        ({ data, error } = await B.supabase().from("pedidos_lojas")
          .insert(B.semColunasPix(linhaNova)).select("id, slug, nome").single());
      }
      if (error) throw error;
      const { error: erroCat } = await B.supabase().from("pedidos_categorias")
        .insert({ loja_id: data.id, slug: "cardapio", nome: "Cardápio",
                  tipo: "simples", ordem: 0 });
      if (erroCat) throw erroCat;
      estado.lojas.push({ _id: data.id, slug: data.slug, nome: data.nome });
    }
    desenharSeletor();
    await abrirLoja(slug);
    estado.aba = "loja";
    desenharAba();
    avisar("Loja criada ✓ Complete os dados e o cardápio dela.");
  } catch (e) {
    console.error(e);
    avisar("Não deu pra criar a loja: " + (e.message || e));
  }
}

/* ---------- início / login ---------- */
async function iniciarPainel() {
  aplicarCores(LOJA);
  $$(".g-aba").forEach(b => b.addEventListener("click", () => {
    estado.aba = b.dataset.aba;
    desenharAba();
  }));
  $("#g-seletor-loja").addEventListener("change", e => abrirLoja(e.target.value));
  $("#g-nova-loja").addEventListener("click", criarLojaNova);
  $("#g-sair").addEventListener("click", async () => {
    if (estado.modo === "banco") await B.supabase().auth.signOut();
    location.reload();
  });
  $("#g-entrar").addEventListener("click", entrar);
  $("#g-senha").addEventListener("keydown", e => { if (e.key === "Enter") entrar(); });

  if (estado.modo === "demo") {
    estado.papel = "admin"; // demo local: testa tudo, inclusive criar loja
    $("#selo-demo-gestao").hidden = false;
    document.body.classList.add("com-demo");
    estado.lojas = B.slugsDemo(LOJA).map(slug => {
      const salva = B.lojaDemoSalva(slug);
      return { slug, nome: (salva && salva.nome) ||
        (slug === LOJA.slug ? LOJA.nome : slug) };
    });
    desenharSeletor();
    $("#g-conteudo").hidden = false;
    await abrirLoja(B.slugPedido(LOJA));
    return;
  }

  const sb = B.supabase();
  if (!sb) {
    $("#g-loja-nome").textContent =
      "Banco configurado, mas a biblioteca do Supabase não carregou. Confira a internet.";
    return;
  }
  const { data } = await sb.auth.getSession();
  if (data && data.session) {
    estado.usuario = data.session.user;
    await entrarComSessao();
  } else {
    $("#g-loja-nome").textContent = "Faça login pra gerenciar sua loja";
    $("#g-login").hidden = false;
  }
}
async function entrar() {
  const erro = $("#g-login-erro");
  erro.hidden = true;
  const { data, error } = await B.supabase().auth.signInWithPassword({
    email: $("#g-email").value.trim(),
    password: $("#g-senha").value
  });
  if (error) {
    erro.textContent = "Não deu pra entrar: " + error.message;
    erro.hidden = false;
    return;
  }
  estado.usuario = data.user;
  $("#g-login").hidden = true;
  await entrarComSessao();
}
async function entrarComSessao() {
  try {
    estado.lojas = await carregarLojasBanco(B.supabase());
    $("#g-sair").hidden = false;
    if (!estado.lojas.length) {
      $("#g-loja-nome").textContent =
        "Seu usuário ainda não está vinculado a nenhuma loja. " +
        "Peça ao administrador pra vincular você na tabela pedidos_loja_usuarios.";
      return;
    }
    desenharSeletor();
    $("#g-conteudo").hidden = false;
    const slugInicial = estado.lojas.some(l => l.slug === B.slugPedido(LOJA))
      ? B.slugPedido(LOJA) : estado.lojas[0].slug;
    await abrirLoja(slugInicial);
  } catch (e) {
    console.error(e);
    $("#g-loja-nome").textContent =
      "Erro ao carregar suas lojas: " + (e.message || e);
  }
}
document.addEventListener("DOMContentLoaded", iniciarPainel);
