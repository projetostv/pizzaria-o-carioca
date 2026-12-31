/* ============================================================
   MODELO DE PEDIDOS — motor do site (NÃO muda de loja pra loja)
   Todos os dados da loja vêm de js/loja.js (constante LOJA).
   ============================================================ */
"use strict";

/* ---------- utilidades ---------- */
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
const moeda = v => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const semAcento = t => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/* número que recebe os pedidos: demo = Tony, produção = loja */
const whatsappPedidos = () => LOJA.demo ? LOJA.demoWhatsapp : LOJA.whatsapp;

/* ---------- Pix online com taxa de serviço (split) ----------
   Decisão do Tony (30/12/2026): no Pix ONLINE o cliente paga
   R$ 1,00 a mais por pedido ("Taxa de serviço (Pix)") e esse
   valor vai pro Tony via split do Mercado Pago. A taxa SÓ
   existe com pixOnline ligado E pagamento Pix escolhido —
   Pix manual, dinheiro e cartão nunca têm a taxa.           */
const arredondarCentavos = v => Math.round((Number(v) || 0) * 100) / 100;
function taxaServicoPixDe(loja, pagamentoId) {
  loja = loja || LOJA;
  if (!loja.pixOnline || pagamentoId !== "pix") return 0;
  const taxa = loja.taxaServicoPix == null ? 1.00 : Number(loja.taxaServicoPix);
  return taxa > 0 ? arredondarCentavos(taxa) : 0;
}
function calcularTotalPedido(subtotalValor, taxaEntrega, taxaServico) {
  return arredondarCentavos(
    (Number(subtotalValor) || 0) + (Number(taxaEntrega) || 0) +
    (Number(taxaServico) || 0));
}

/* ---------- taxa de entrega por bairro ----------
   loja.bairrosEntrega = [{ bairro: "São Gerardo", taxa: 4.00 }]
   Com a lista preenchida, o cliente escolhe o bairro no checkout
   e paga a taxa dele; "Outro bairro" = taxa a combinar (total
   sem taxa, a loja confirma no WhatsApp). Lista vazia/ausente =
   taxa fixa loja.taxaEntrega pra todo mundo (fallback).        */
const BAIRRO_OUTRO = "__outro__";
function bairrosEntregaDe(loja) {
  loja = loja || LOJA;
  if (!Array.isArray(loja.bairrosEntrega)) return [];
  const vistos = new Set();
  return loja.bairrosEntrega
    .map(b => ({
      bairro: String((b && b.bairro) || "").trim(),
      taxa: arredondarCentavos(Math.max(0, Number(b && b.taxa) || 0))
    }))
    .filter(b => {
      const chave = semAcento(b.bairro);
      if (!b.bairro || vistos.has(chave)) return false;
      vistos.add(chave);
      return true;
    });
}
/* selecao = nome do bairro da lista, BAIRRO_OUTRO, ou "" (nada).
   Retorna { porBairro, bairro, taxa, aCombinar, valido } */
function taxaEntregaDe(loja, selecao) {
  loja = loja || LOJA;
  const bairros = bairrosEntregaDe(loja);
  if (!bairros.length) {
    return { porBairro: false, bairro: "", aCombinar: false, valido: true,
             taxa: arredondarCentavos(Math.max(0, Number(loja.taxaEntrega) || 0)) };
  }
  if (selecao === BAIRRO_OUTRO)
    return { porBairro: true, bairro: "", taxa: 0, aCombinar: true, valido: true };
  const achado = bairros.find(b => b.bairro === selecao) ||
    bairros.find(b => semAcento(b.bairro) === semAcento(selecao || ""));
  if (achado)
    return { porBairro: true, bairro: achado.bairro, taxa: achado.taxa,
             aCombinar: false, valido: true };
  return { porBairro: true, bairro: "", taxa: 0, aCombinar: false, valido: false };
}
/* mensagem do pedido pro WhatsApp (função pura, testável) */
function montarMensagemPedido(loja, pedido, numero) {
  const linhasItens = pedido.itens.map(item =>
    item.qtd + "x " + item.nome + " — " + item.detalhe + " — " +
    moeda(item.precoUnit * item.qtd) +
    (item.obs ? "\n   Obs.: " + item.obs : ""));
  const icone = pedido.pagamentoId === "dinheiro" ? "💵 "
    : pedido.pagamentoId === "pix" ? "⚡ " : "💳 ";
  return [
    "Olá, " + loja.nome + "! 🍕 Quero fazer um pedido:",
    "",
    "🧾 Pedido nº " + numero + (loja.demo ? " (demonstração)" : ""),
    linhasItens.join("\n"),
    "",
    "Subtotal: " + moeda(pedido.subtotal),
    pedido.entrega
      ? (pedido.taxaACombinar
        ? "🛵 Delivery — " + (pedido.bairro || "outro bairro") +
          " (taxa de entrega a combinar — a loja confirma a taxa)\n📍 " + pedido.endereco
        : "🛵 Delivery" + (pedido.bairro ? " — " + pedido.bairro : "") +
          " (taxa " + moeda(pedido.taxa) + ")\n📍 " + pedido.endereco)
      : "🏪 Retirada na loja",
    pedido.taxaServico > 0
      ? "Taxa de serviço (Pix): " + moeda(pedido.taxaServico) : "",
    icone + pedido.pagamento +
      (pedido.pagamentoId === "dinheiro"
        ? (pedido.troco
          ? " (troco para R$ " + String(pedido.troco).replace(/^R\$\s*/i, "") + ")"
          : " (não precisa de troco)")
        : "") +
      (pedido.pagamentoStatus === "pago" ? " (pago online ✓)" : ""),
    pedido.obsGeral ? "📝 Obs.: " + pedido.obsGeral : "",
    "👤 " + pedido.nome + " • " + pedido.whats,
    "",
    "Total: " + moeda(pedido.total) +
      (pedido.entrega && pedido.taxaACombinar
        ? " + taxa de entrega a combinar" : "")
  ].filter(Boolean).join("\n");
}

/* preço de item montável: 1 sabor = preço dele; 2 = média */
function precoMontavel(sabores) {
  if (!sabores.length) return 0;
  const soma = sabores.reduce((s, i) => s + i.preco, 0);
  return Math.round((soma / sabores.length) * 100) / 100;
}

/* ---------- grupos de opções (qualquer loja com cardápio) ----------
   Um item (ou o montador de uma categoria) pode ter `opcoes`: lista
   de grupos configuráveis no js/loja.js. Cada grupo:
     { id, nome, tipo: "unica" | "multipla", obrigatoria, minimo,
       maximo, opcoes: [{ id, nome, preco?, acrescimo?, padrao? }] }
   - "unica": escolhe 1 (tamanho, ponto da carne, molho...).
   - "multipla": escolhe de `minimo` até `maximo` (adicionais,
     acompanhamentos, "escolha até 3"...).
   - opcao.preco    = preço TOTAL do item com aquela escolha
                      (substitui o preço base; ex.: tamanho).
   - opcao.acrescimo = valor somado ao preço (ex.: adicional).
   - opcao.padrao: true = já vem marcada ao abrir o item.
   Preço final = base/tamanho + acréscimos das opções escolhidas. */
function gruposDeOpcoes(fonte) {
  return (fonte && Array.isArray(fonte.opcoes)) ? fonte.opcoes : [];
}
function minimoGrupo(grupo) {
  if (grupo.tipo === "unica") return grupo.obrigatoria ? 1 : 0;
  if (typeof grupo.minimo === "number") return grupo.minimo;
  return grupo.obrigatoria ? 1 : 0;
}
function maximoGrupo(grupo) {
  if (grupo.tipo === "unica") return 1;
  if (typeof grupo.maximo === "number") return grupo.maximo;
  return (grupo.opcoes || []).length;
}
function selecoesPadrao(grupos) {
  const selecoes = {};
  grupos.forEach(grupo => {
    selecoes[grupo.id] = (grupo.opcoes || [])
      .filter(op => op.padrao).map(op => op.id)
      .slice(0, maximoGrupo(grupo));
  });
  return selecoes;
}
/* selecoes = { grupoId: [opcaoId, ...] }
   Retorna { preco, valido, faltando: [nome do grupo], detalhe } */
function calcularPrecoComOpcoes(precoBase, grupos, selecoes) {
  let preco = precoBase || 0;
  const faltando = [];
  const partesDetalhe = [];
  (grupos || []).forEach(grupo => {
    const escolhidas = ((selecoes || {})[grupo.id] || [])
      .map(id => (grupo.opcoes || []).find(op => op.id === id))
      .filter(Boolean);
    if (escolhidas.length < minimoGrupo(grupo) ||
        escolhidas.length > maximoGrupo(grupo)) {
      faltando.push(grupo.nome);
    }
    escolhidas.forEach(op => {
      if (typeof op.preco === "number") preco = op.preco;
      if (typeof op.acrescimo === "number") preco += op.acrescimo;
    });
    if (escolhidas.length) {
      partesDetalhe.push(grupo.nome + ": " +
        escolhidas.map(op => op.nome).join(", "));
    }
  });
  return {
    preco: Math.round(preco * 100) / 100,
    valido: faltando.length === 0,
    faltando,
    detalhe: partesDetalhe.join(" • ")
  };
}
function regraGrupoTexto(grupo) {
  const min = minimoGrupo(grupo), max = maximoGrupo(grupo);
  if (grupo.tipo === "unica")
    return min ? "Escolha 1 • obrigatório" : "Escolha 1 • opcional";
  if (min === max) return "Escolha " + max + " • obrigatório";
  if (min > 0) return "Escolha de " + min + " a " + max;
  return "Escolha até " + max + " • opcional";
}
function precoOpcaoTexto(op) {
  if (typeof op.preco === "number") return moeda(op.preco);
  if (typeof op.acrescimo === "number" && op.acrescimo > 0)
    return "+ " + moeda(op.acrescimo);
  return "Grátis";
}
/* menor preço possível do item (pro "a partir de" no cardápio) */
function precoMinimoItem(item) {
  let menor = item.preco;
  gruposDeOpcoes(item).forEach(grupo => {
    if (grupo.tipo !== "unica") return;
    (grupo.opcoes || []).forEach(op => {
      if (typeof op.preco === "number" && op.preco < menor) menor = op.preco;
    });
  });
  return menor;
}

/* ---------- estado ---------- */
let carrinho = []; // {chave, nome, detalhe, obs, foto, precoUnit, qtd}
/* a loja pode vir do banco/demo (js/banco.js): a chave usa o slug atual */
const chavePedidos = () => "modelo-pedidos:" + LOJA.slug;
const chaveContador = () => chavePedidos() + ":contador";

function lerPedidos() {
  try { return JSON.parse(localStorage.getItem(chavePedidos())) || []; }
  catch (e) { return []; }
}
function salvarPedido(pedido) {
  const pedidos = lerPedidos();
  pedidos.unshift(pedido);
  localStorage.setItem(chavePedidos(), JSON.stringify(pedidos));
}
function proximoNumero() {
  const n = (parseInt(localStorage.getItem(chaveContador()), 10) || 0) + 1;
  localStorage.setItem(chaveContador(), String(n));
  return n;
}

/* ---------- visual da loja: cores + temas claro/escuro ----------
   primaria/secundaria são acentos e valem nos dois temas.
   fundo/superficie/creme/textoSuave da loja pintam o tema
   ESCURO; o CLARO (principal) usa a paleta creme/branco do
   motor, ajustável em LOJA.coresClaras. */
function aplicarCores() {
  const r = document.documentElement.style;
  const c = LOJA.cores || {};
  if (c.primaria) r.setProperty("--primaria", c.primaria);
  if (c.secundaria) r.setProperty("--secundaria", c.secundaria);
  if (c.fundo) r.setProperty("--escuro-fundo", c.fundo);
  if (c.superficie) r.setProperty("--escuro-superficie", c.superficie);
  if (c.creme) r.setProperty("--escuro-texto", c.creme);
  if (c.textoSuave) r.setProperty("--escuro-texto-suave", c.textoSuave);
  const cl = LOJA.coresClaras || {};
  if (cl.fundo) r.setProperty("--claro-fundo", cl.fundo);
  if (cl.superficie) r.setProperty("--claro-superficie", cl.superficie);
  if (cl.texto) r.setProperty("--claro-texto", cl.texto);
  if (cl.textoSuave) r.setProperty("--claro-texto-suave", cl.textoSuave);
}

/* tema: escolha salva no aparelho vence; senão o temaPadrao
   da loja; padrão do modelo é o CLARO. O index já aplica antes
   da pintura (sem flash); aqui só sincroniza botão/meta. */
const CHAVE_TEMA = "modelo-pedidos:tema";
function temaValido(t) { return (t === "claro" || t === "escuro") ? t : null; }
function resolverTema(salvo, padraoLoja) {
  return temaValido(salvo) || temaValido(padraoLoja) || "claro";
}
function proximoTema(atual) { return atual === "escuro" ? "claro" : "escuro"; }
function temaAtual() {
  return temaValido(document.documentElement.dataset.tema) || "claro";
}
function aplicarTema(tema, salvar) {
  tema = temaValido(tema) || "claro";
  document.documentElement.dataset.tema = tema;
  const btn = $("#topo-tema");
  if (btn) {
    const rotulo = tema === "claro" ? "Ativar tema escuro" : "Ativar tema claro";
    btn.setAttribute("aria-label", rotulo);
    btn.title = rotulo;
  }
  const meta = $("#meta-tema");
  if (meta) meta.setAttribute("content", tema === "claro" ? "#fff7ec" : "#17100c");
  if (salvar) {
    try { localStorage.setItem(CHAVE_TEMA, tema); } catch (e) {}
  }
  return tema;
}
function iniciarTema() {
  let salvo = null;
  try { salvo = localStorage.getItem(CHAVE_TEMA); } catch (e) {}
  aplicarTema(resolverTema(salvo, LOJA.temaPadrao), false);
}

/* ---------- ícones do topo: busca / tema / compartilhar ---------- */
function irParaBusca() {
  const campo = $("#busca");
  if (!campo) return;
  const barra = campo.closest(".barra-busca");
  const r = barra ? barra.getBoundingClientRect() : campo.getBoundingClientRect();
  const visivel = r.top >= 0 && r.bottom <= window.innerHeight;
  if (!visivel && barra) barra.scrollIntoView({ behavior: "smooth", block: "start" });
  setTimeout(() => campo.focus({ preventScroll: true }), visivel ? 0 : 380);
}
function dadosCompartilhar(loja, url) {
  loja = loja || LOJA;
  return {
    title: loja.nome || "Cardápio",
    text: loja.slogan ? loja.nome + " — " + loja.slogan : (loja.nome || ""),
    url: url
  };
}
async function compartilharLoja() {
  const dados = dadosCompartilhar(LOJA, window.location.href);
  if (navigator.share) {
    try { await navigator.share(dados); return; }
    catch (e) { if (e && e.name === "AbortError") return; }
  }
  try {
    await navigator.clipboard.writeText(dados.url);
    avisar("Link copiado");
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = dados.url;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); avisar("Link copiado"); }
    catch (e2) { avisar(dados.url); }
    ta.remove();
  }
}
function ligarTopo() {
  const busca = $("#topo-busca"), tema = $("#topo-tema"),
        compartilhar = $("#topo-compartilhar");
  if (busca) busca.addEventListener("click", irParaBusca);
  if (tema) tema.addEventListener("click", () =>
    aplicarTema(proximoTema(temaAtual()), true));
  if (compartilhar) compartilhar.addEventListener("click", compartilharLoja);
}

function lojaAbertaAgora() {
  if (LOJA.fechadaManual) return false;
  const agora = new Date();
  if (Array.isArray(LOJA.horarios) && LOJA.horarios.length) {
    const hoje = LOJA.horarios.find(h => h.dia === agora.getDay());
    if (!hoje || hoje.fechado || !hoje.abre || !hoje.fecha) return false;
    const minutos = agora.getHours() * 60 + agora.getMinutes();
    const paraMin = t => { const [h, m] = String(t).split(":").map(Number); return h * 60 + (m || 0); };
    const abre = paraMin(hoje.abre), fecha = paraMin(hoje.fecha);
    return fecha > abre
      ? minutos >= abre && minutos < fecha
      : minutos >= abre || minutos < fecha; // fecha depois da meia-noite
  }
  return LOJA.diasAbertos.includes(agora.getDay()) &&
    agora.getHours() >= LOJA.horaAbre && agora.getHours() < LOJA.horaFecha;
}
/* loja fechada (pausada ou fora do horário): cardápio visível, sem comprar.
   Se o dono ligou "aceitar fora do horário", só a pausa manual bloqueia. */
function pedidosPausados() {
  if (LOJA.fechadaManual) return true;
  if (LOJA.aceitarForaDoHorario) return false;
  return !lojaAbertaAgora();
}
function avisoLojaFechada() {
  return LOJA.fechadaManual
    ? "A loja pausou os pedidos no momento. O cardápio continua aqui pra você olhar."
    : "A loja está fechada no momento. Você pode olhar o cardápio e pedir quando abrir" +
      (LOJA.horarioTexto ? " (" + LOJA.horarioTexto + ")" : "") + ".";
}


function instagramLink() {
  if (LOJA.instagramUrl) return LOJA.instagramUrl;
  const handle = String(LOJA.instagram || "").replace(/^@/, "").trim();
  return handle ? "https://www.instagram.com/" + handle + "/" : "#";
}

function montarHero() {
  document.title = LOJA.nome + " — Cardápio";
  if (LOJA.fotoCapa)
    $("#hero-foto").style.backgroundImage = "url('" + LOJA.fotoCapa + "')";
  const logo = $("#hero-logo");
  if (LOJA.logo) { logo.src = LOJA.logo; logo.alt = "Logo " + LOJA.nome; }
  else logo.hidden = true;
  $("#hero-nome").textContent = LOJA.nome;
  $("#hero-slogan").textContent = LOJA.slogan || "";
  const aberta = lojaAbertaAgora();
  $("#hero-status").innerHTML =
    '<span class="pilula' + (aberta ? "" : " fechado") + '"><span class="ponto"></span>' +
    (aberta ? "Aberto agora" : LOJA.fechadaManual ? "Pedidos pausados" : "Fechado no momento") + "</span>" +
    '<span class="pilula">Pedido mínimo ' + moeda(LOJA.pedidoMinimo) + "</span>" +
    (LOJA.tempoEntregaTexto ? '<span class="pilula">🛵 ' + esc(LOJA.tempoEntregaTexto) + "</span>" : "");
  $("#hero-info").innerHTML =
    "<li>🕐 " + esc(LOJA.horarioTexto) + "</li>" +
    "<li>📍 " + esc(LOJA.endereco) + "</li>" +
    (LOJA.instagram ? '<li><a href="' + esc(instagramLink()) + '" target="_blank" rel="noopener">' + esc(LOJA.instagram) + "</a></li>" : "");
  if (LOJA.demo) {
    $("#selo-demo").hidden = false;
    document.body.classList.add("com-demo");
  }
  $("#rodape").innerHTML =
    "<p><strong>" + esc(LOJA.nome) + "</strong></p>" +
    "<p>" + esc(LOJA.endereco) + "</p>" +
    "<p>" + esc(LOJA.horarioTexto) + " • WhatsApp " + esc(LOJA.whatsappTexto) + "</p>" +
    (LOJA.instagram ? '<p><a href="' + esc(instagramLink()) + '" target="_blank" rel="noopener">' + esc(LOJA.instagram) + "</a></p>" : "") +
    '<p><button type="button" class="rodape-mais-info" data-mais-info><svg class="icone-solido" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1.2 8h2.4v7h-2.4v-7zm1.2-4.2a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z"/></svg> Mais informações</button></p>' +
    '<p class="credito">' + esc(LOJA.creditoModelo || "") + "</p>";
}

/* ---------- mais informações da loja ----------
   Tudo vem da configuração da loja (banco ou loja.js);
   seção sem dado configurado simplesmente não aparece. */
function iconePagamento(p) {
  return p.id === "pix" ? "⚡" : p.id === "dinheiro" ? "💵" : "💳";
}
function htmlMaisInformacoes(loja, aberta) {
  loja = loja || LOJA;
  if (aberta == null) aberta = lojaAbertaAgora();
  const endereco = String(loja.endereco || "").trim();
  const pagamentos = Array.isArray(loja.pagamentos) ? loja.pagamentos : [];
  const whatsDigitos = String(loja.whatsapp || "").replace(/\D/g, "");
  const handle = loja.instagram || loja.slug || "";
  let html = '<div class="info-loja">' +
    '<p class="info-nome">' + esc(loja.nome) + "</p>" +
    (handle ? '<p class="info-handle">' + esc(handle) + "</p>" : "") +
    "</div>";
  html += '<section class="info-secao"><h3>Pedido mínimo</h3><p>' +
    (Number(loja.pedidoMinimo) > 0 ? moeda(Number(loja.pedidoMinimo)) : "Sem pedido mínimo") +
    "</p></section>";
  html += '<section class="info-secao"><h3>Horário de atendimento</h3>' +
    '<p class="info-status' + (aberta ? "" : " fechado") + '"><span class="ponto"></span>' +
    (aberta ? "Aberto agora" : loja.fechadaManual ? "Pedidos pausados" : "Fechado no momento") + "</p>" +
    (loja.horarioTexto ? "<p>" + esc(loja.horarioTexto) + "</p>" : "") +
    "</section>";
  const bairros = bairrosEntregaDe(loja);
  if (bairros.length) {
    html += '<section class="info-secao"><h3>Bairros atendidos</h3>' +
      '<ul class="info-bairros">' +
      bairros.map(b =>
        "<li><span>" + esc(b.bairro) + "</span><strong>" +
        moeda(b.taxa) + "</strong></li>").join("") +
      "</ul>" +
      '<p class="info-nota">Outro bairro? A taxa de entrega é ' +
      "combinada com a loja na confirmação do pedido.</p></section>";
  }
  if (pagamentos.length) {
    html += '<section class="info-secao"><h3>Formas de pagamento</h3><ul class="info-pagamentos">' +
      pagamentos.map(pg =>
        "<li><span class=\"info-pag-icone\" aria-hidden=\"true\">" + iconePagamento(pg) + "</span>" +
        "<span><strong>" + esc(pg.nome) + "</strong>" +
        (pg.detalhe ? "<small>" + esc(pg.detalhe) + "</small>" : "") +
        "</span></li>").join("") +
      "</ul></section>";
  }
  if (endereco) {
    const q = encodeURIComponent(endereco);
    html += '<section class="info-secao"><h3>Endereço</h3><p>' + esc(endereco) + "</p>" +
      '<iframe class="info-mapa" title="Mapa — ' + esc(loja.nome) + '" loading="lazy" ' +
      'referrerpolicy="no-referrer-when-downgrade" allowfullscreen ' +
      'src="https://www.google.com/maps?q=' + q + '&output=embed"></iframe>' +
      '<a class="info-mapa-link" href="https://www.google.com/maps/search/?api=1&query=' + q +
      '" target="_blank" rel="noopener">📍 Abrir no mapa</a></section>';
  }
  if (loja.whatsappTexto || whatsDigitos) {
    html += '<section class="info-secao"><h3>WhatsApp</h3><p>' +
      (whatsDigitos
        ? '<a href="https://wa.me/' + whatsDigitos + '" target="_blank" rel="noopener">' +
          esc(loja.whatsappTexto || loja.whatsapp) + "</a>"
        : esc(loja.whatsappTexto)) +
      "</p></section>";
  }
  return html;
}
function abrirMaisInformacoes() {
  $("#info-conteudo").innerHTML = htmlMaisInformacoes();
  abrirFolha("veu-info");
}

/* ---------- cardápio ---------- */
function fotoOuInicial(item, classe) {
  if (item.foto) return '<img class="' + classe + '" src="' + esc(item.foto) + '" alt="' + esc(item.nome) + '" loading="lazy">';
  const inicial = esc((item.nome || "?").trim().charAt(0).toUpperCase());
  return '<div class="' + (classe === "cartao-foto" ? "cartao-semfoto" : "semfoto") + '" aria-hidden="true">' + inicial + "</div>";
}

function cartaoItem(cat, item) {
  const montavel = cat.tipo === "montavel";
  const comOpcoes = gruposDeOpcoes(item).length > 0;
  const preco = (montavel || comOpcoes)
    ? "<small>a partir de</small> " + moeda(precoMinimoItem(item))
    : moeda(item.preco);
  const desc = montavel
    ? esc((cat.montador && cat.montador.nomeItem) || item.nome) + ((cat.montador && cat.montador.detalhe) ? " • " + esc(cat.montador.detalhe) : "")
    : esc(item.descricao || (comOpcoes ? "Monte do seu jeito" : cat.nome));
  return '<button type="button" class="cartao" data-cat="' + esc(cat.id) + '" data-item="' + esc(item.id) + '">' +
    fotoOuInicial(item, "cartao-foto") +
    '<span class="cartao-corpo"><span class="cartao-nome">' + esc(item.nome) + "</span>" +
    '<span class="cartao-desc">' + desc + "</span>" +
    '<span class="cartao-rodape"><span class="preco">' + preco + '</span><span class="mais">+</span></span>' +
    "</span></button>";
}

function montarCardapio() {
  const destaques = [];
  LOJA.categorias.forEach(cat => cat.itens.forEach(item => {
    if (item.destaque && !item.pausado) destaques.push({ cat, item });
  }));
  let html = "";
  if (destaques.length) {
    html += '<section class="secao" id="secao-destaques" data-secao="destaques">' +
      '<h2 class="secao-titulo">Destaques</h2>' +
      '<p class="secao-desc">Os queridinhos da casa</p><div class="grade">' +
      destaques.map(d => cartaoItem(d.cat, d.item)).join("") + "</div></section>";
  }
  LOJA.categorias.forEach(cat => {
    const itensVisiveis = cat.itens.filter(i => !i.pausado);
    if (!itensVisiveis.length) return;
    const desc = cat.descricao || (cat.tipo === "montavel"
      ? esc((cat.montador && cat.montador.nomeItem) || cat.nome) + ((cat.montador && cat.montador.detalhe) ? " • " + esc(cat.montador.detalhe) : "") + " • meio a meio pela média"
      : "");
    html += '<section class="secao" id="secao-' + esc(cat.id) + '" data-secao="' + esc(cat.id) + '">' +
      '<h2 class="secao-titulo">' + esc(cat.nome) + "</h2>" +
      (desc ? '<p class="secao-desc">' + desc + "</p>" : "") +
      '<div class="grade">' + itensVisiveis.map(i => cartaoItem(cat, i)).join("") + "</div></section>";
  });
  $("#cardapio").innerHTML = html;

  const chips = [{ id: "destaques", nome: "Destaques" }]
    .concat(LOJA.categorias
      .filter(c => c.itens.some(i => !i.pausado))
      .map(c => ({ id: c.id, nome: c.nome })));
  $("#chips").innerHTML = chips.map((c, i) =>
    '<button type="button" class="chip' + (i === 0 ? " ativo" : "") + '" data-chip="' + esc(c.id) + '">' + esc(c.nome) + "</button>"
  ).join("");
}

function ligarCardapio() {
  $("#cardapio").addEventListener("click", e => {
    const btn = e.target.closest("[data-item]");
    if (!btn) return;
    if (pedidosPausados()) {
      avisar(avisoLojaFechada());
      return;
    }
    const cat = LOJA.categorias.find(c => c.id === btn.dataset.cat);
    const item = cat.itens.find(i => i.id === btn.dataset.item);
    if (cat.tipo === "montavel") abrirMontador(cat, item);
    else if (gruposDeOpcoes(item).length) abrirConfigurador(cat, item);
    else adicionarSimples(cat, item);
  });
  $("#chips").addEventListener("click", e => {
    const chip = e.target.closest("[data-chip]");
    if (!chip) return;
    $$(".chip").forEach(c => c.classList.toggle("ativo", c === chip));
    const alvo = $("#secao-" + chip.dataset.chip);
    if (alvo) alvo.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  $("#busca").addEventListener("input", e => {
    const termo = semAcento(e.target.value.trim());
    let visiveis = 0;
    $$(".secao").forEach(secao => {
      let algum = false;
      $$(".cartao", secao).forEach(cartao => {
        const nome = semAcento($(".cartao-nome", cartao).textContent);
        const mostra = !termo || nome.includes(termo);
        cartao.style.display = mostra ? "" : "none";
        if (mostra) { algum = true; visiveis++; }
      });
      secao.style.display = algum ? "" : "none";
    });
    $("#sem-resultado").hidden = visiveis > 0;
  });
}

/* ---------- folhas (modais) ---------- */
function abrirFolha(id) { $("#" + id).hidden = false; document.body.style.overflow = "hidden"; }
function fecharFolha(id) { $("#" + id).hidden = true; document.body.style.overflow = ""; }
let avisoTimer = null;
function avisar(texto) {
  const el = $("#aviso");
  el.textContent = texto; el.hidden = false;
  clearTimeout(avisoTimer);
  avisoTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

/* ---------- grupos de opções na tela (montador e configurador) ---------- */
function htmlGruposOpcoes(grupos, selecoes) {
  return grupos.map(grupo =>
    '<span class="rotulo">' + esc(grupo.nome) +
      ' <small class="regra-opcao">' + esc(regraGrupoTexto(grupo)) + "</small></span>" +
    '<div class="lista-sabores">' +
    (grupo.opcoes || []).map(op => {
      const sel = (selecoes[grupo.id] || []).includes(op.id);
      return '<button type="button" class="sabor' + (sel ? " selecionado" : "") +
        '" data-grupo="' + esc(grupo.id) + '" data-opcao="' + esc(op.id) + '">' +
        (op.foto ? fotoOuInicial(op, "foto") : "") +
        '<span class="sabor-info"><strong>' + esc(op.nome) + "</strong><small>" +
        esc(precoOpcaoTexto(op)) + "</small></span>" +
        '<span class="marca">' + (sel ? "✓" : "") + "</span></button>";
    }).join("") + "</div>"
  ).join("");
}
function ligarGruposOpcoes(raiz, grupos, selecoes, aoMudar) {
  $$("[data-opcao]", raiz).forEach(btn =>
    btn.addEventListener("click", () => {
      const grupo = grupos.find(g => g.id === btn.dataset.grupo);
      const atual = selecoes[grupo.id] || (selecoes[grupo.id] = []);
      const idx = atual.indexOf(btn.dataset.opcao);
      if (grupo.tipo === "unica") {
        if (idx >= 0 && !grupo.obrigatoria) atual.splice(idx, 1);
        else selecoes[grupo.id] = [btn.dataset.opcao];
      } else if (idx >= 0) {
        atual.splice(idx, 1);
      } else if (atual.length < maximoGrupo(grupo)) {
        atual.push(btn.dataset.opcao);
      } else {
        avisar("Você já escolheu o máximo de " + maximoGrupo(grupo) +
          " em " + grupo.nome + ".");
        return;
      }
      aoMudar();
    }));
}

/* ---------- montador (meio a meio) ---------- */
let montagem = null; // {cat, sabores:[item], selecoes:{}, qtd, obs}

function abrirMontador(cat, itemInicial) {
  montagem = {
    cat, sabores: itemInicial ? [itemInicial] : [], qtd: 1, obs: "",
    selecoes: selecoesPadrao(gruposDeOpcoes(cat.montador))
  };
  desenharMontador();
  abrirFolha("veu-montador");
}

function desenharMontador() {
  const { cat, sabores, qtd } = montagem;
  const m = cat.montador;
  const grupos = gruposDeOpcoes(m);
  const calculo = calcularPrecoComOpcoes(
    precoMontavel(sabores), grupos, montagem.selecoes);
  const preco = calculo.preco;
  const podeAdicionar = sabores.length > 0 && calculo.valido;
  const slots = [];
  for (let i = 0; i < m.maxSabores; i++) {
    const s = sabores[i];
    slots.push(s
      ? '<div class="escolhido cheio">' + fotoOuInicial(s, "foto") +
        "<strong>" + (m.maxSabores > 1 ? "1/" + m.maxSabores + " " : "") + esc(s.nome) + "</strong>" +
        moeda(s.preco) + "</div>"
      : '<div class="escolhido">Escolha o ' + (i === 0 ? "1º" : "2º") + " sabor<br><small>(opcional: pode ser um só)</small></div>");
  }
  $("#montador-conteudo").innerHTML =
    '<div class="montador-topo">' +
      (sabores[0] && sabores[0].foto ? '<img class="montador-foto" src="' + esc(sabores[0].foto) + '" alt="">' : "") +
      '<div><div class="montador-nome">' + esc(m.nomeItem) + "</div>" +
      '<div class="montador-detalhe">' + esc(m.detalhe) + "</div>" +
      '<div class="montador-detalhe">Meio a meio: preço pela média dos sabores</div></div></div>' +
    '<div class="escolhidos">' + slots.join("") + "</div>" +
    '<span class="rotulo">Sabores</span><div class="lista-sabores">' +
    cat.itens.filter(i => !i.pausado).map(item => {
      const sel = sabores.some(s => s.id === item.id);
      return '<button type="button" class="sabor' + (sel ? " selecionado" : "") + '" data-sabor="' + esc(item.id) + '">' +
        fotoOuInicial(item, "foto") +
        '<span class="sabor-info"><strong>' + esc(item.nome) + "</strong><small>" + moeda(item.preco) + "</small></span>" +
        '<span class="marca">' + (sel ? "✓" : "") + "</span></button>";
    }).join("") + "</div>" +
    htmlGruposOpcoes(grupos, montagem.selecoes) +
    (sabores.length && !calculo.valido
      ? '<p class="alerta-minimo">Falta escolher: ' +
        esc(calculo.faltando.join(", ")) + ".</p>" : "") +
    '<label class="rotulo" for="montador-obs">Observação</label>' +
    '<textarea class="campo" id="montador-obs" placeholder="Ex.: tirar cebola, bem assada...">' +
      esc(montagem.obs || "") + "</textarea>" +
    '<div class="linha-qtd"><strong>Quantidade</strong><div class="qtd">' +
      '<button type="button" id="montador-menos" aria-label="Diminuir">−</button>' +
      "<strong>" + qtd + "</strong>" +
      '<button type="button" id="montador-mais" aria-label="Aumentar">+</button></div></div>' +
    '<button type="button" class="botao-principal" id="montador-adicionar"' + (podeAdicionar ? "" : " disabled") + ">" +
      "<span>Adicionar ao pedido</span><span class=\"valor\">" + moeda(preco * qtd) + "</span></button>";

  $$("[data-sabor]", $("#montador-conteudo")).forEach(btn =>
    btn.addEventListener("click", () => {
      montagem.obs = $("#montador-obs").value;
      const item = cat.itens.find(i => i.id === btn.dataset.sabor);
      const idx = montagem.sabores.findIndex(s => s.id === item.id);
      if (idx >= 0) montagem.sabores.splice(idx, 1);
      else if (montagem.sabores.length < m.maxSabores) montagem.sabores.push(item);
      else montagem.sabores[montagem.sabores.length - 1] = item; // troca o último
      desenharMontador();
    }));
  $("#montador-menos").addEventListener("click", () => {
    montagem.obs = $("#montador-obs").value;
    montagem.qtd = Math.max(1, montagem.qtd - 1); desenharMontador();
  });
  $("#montador-mais").addEventListener("click", () => {
    montagem.obs = $("#montador-obs").value;
    montagem.qtd += 1; desenharMontador();
  });
  ligarGruposOpcoes($("#montador-conteudo"), grupos, montagem.selecoes, () => {
    montagem.obs = $("#montador-obs").value;
    desenharMontador();
  });
  $("#montador-adicionar").addEventListener("click", () => {
    const obs = $("#montador-obs").value.trim();
    const nomes = montagem.sabores.map(s => s.nome);
    const detalheSabores = montagem.sabores.length > 1
      ? nomes.map(n => "1/" + m.maxSabores + " " + n).join(" + ")
      : nomes[0];
    const detalhe = calculo.detalhe
      ? detalheSabores + " • " + calculo.detalhe : detalheSabores;
    adicionarAoCarrinho({
      chave: cat.id + ":" + montagem.sabores.map(s => s.id).sort().join("+") +
        "|" + chaveSelecoes(montagem.selecoes) + "|" + obs,
      nome: m.nomeItem, detalhe, obs,
      foto: (montagem.sabores.find(s => s.foto) || {}).foto || "",
      inicial: m.nomeItem.charAt(0),
      precoUnit: preco, qtd: montagem.qtd
    });
    fecharFolha("veu-montador");
    avisar("Adicionado ao pedido ✓");
  });
}

function chaveSelecoes(selecoes) {
  return Object.keys(selecoes || {}).sort()
    .map(g => g + "=" + (selecoes[g] || []).slice().sort().join(","))
    .join(";");
}

/* ---------- configurador (item com grupos de opções) ----------
   Serve pra qualquer loja: combo de sushi com tamanho/molho/
   adicionais, hambúrguer com ponto da carne, açaí com
   acompanhamentos etc. Os grupos vêm de item.opcoes no loja.js. */
let configuracao = null; // {cat, item, selecoes:{}, qtd, obs}

function abrirConfigurador(cat, item) {
  configuracao = {
    cat, item, qtd: 1, obs: "",
    selecoes: selecoesPadrao(gruposDeOpcoes(item))
  };
  desenharConfigurador();
  abrirFolha("veu-montador");
}

function desenharConfigurador() {
  const { cat, item, qtd } = configuracao;
  const grupos = gruposDeOpcoes(item);
  const calculo = calcularPrecoComOpcoes(item.preco, grupos, configuracao.selecoes);
  $("#montador-conteudo").innerHTML =
    '<div class="montador-topo">' +
      (item.foto ? '<img class="montador-foto" src="' + esc(item.foto) + '" alt="">' : "") +
      '<div><div class="montador-nome">' + esc(item.nome) + "</div>" +
      '<div class="montador-detalhe">' + esc(item.descricao || cat.nome) + "</div>" +
      '<div class="montador-detalhe">' +
        (grupos.some(g => g.tipo === "unica" &&
          (g.opcoes || []).some(op => typeof op.preco === "number"))
          ? "a partir de " : "") + moeda(precoMinimoItem(item)) +
      "</div></div></div>" +
    htmlGruposOpcoes(grupos, configuracao.selecoes) +
    (!calculo.valido
      ? '<p class="alerta-minimo">Falta escolher: ' +
        esc(calculo.faltando.join(", ")) + ".</p>" : "") +
    '<label class="rotulo" for="config-obs">Observação</label>' +
    '<textarea class="campo" id="config-obs" placeholder="Ex.: sem cebolinha, molho à parte...">' +
      esc(configuracao.obs || "") + "</textarea>" +
    '<div class="linha-qtd"><strong>Quantidade</strong><div class="qtd">' +
      '<button type="button" id="config-menos" aria-label="Diminuir">−</button>' +
      "<strong>" + qtd + "</strong>" +
      '<button type="button" id="config-mais" aria-label="Aumentar">+</button></div></div>' +
    '<button type="button" class="botao-principal" id="config-adicionar"' +
      (calculo.valido ? "" : " disabled") + ">" +
      "<span>Adicionar ao pedido</span><span class=\"valor\">" +
      moeda(calculo.preco * qtd) + "</span></button>";

  ligarGruposOpcoes($("#montador-conteudo"), grupos, configuracao.selecoes, () => {
    configuracao.obs = $("#config-obs").value;
    desenharConfigurador();
  });
  $("#config-menos").addEventListener("click", () => {
    configuracao.obs = $("#config-obs").value;
    configuracao.qtd = Math.max(1, configuracao.qtd - 1);
    desenharConfigurador();
  });
  $("#config-mais").addEventListener("click", () => {
    configuracao.obs = $("#config-obs").value;
    configuracao.qtd += 1;
    desenharConfigurador();
  });
  $("#config-adicionar").addEventListener("click", () => {
    const obs = $("#config-obs").value.trim();
    adicionarAoCarrinho({
      chave: cat.id + ":" + item.id + "|" +
        chaveSelecoes(configuracao.selecoes) + "|" + obs,
      nome: item.nome,
      detalhe: calculo.detalhe || cat.nome,
      obs,
      foto: item.foto || "",
      inicial: item.nome.charAt(0),
      precoUnit: calculo.preco, qtd: configuracao.qtd
    });
    fecharFolha("veu-montador");
    avisar(item.nome + " adicionado ✓");
  });
}

/* ---------- carrinho ---------- */
function adicionarSimples(cat, item) {
  adicionarAoCarrinho({
    chave: cat.id + ":" + item.id, nome: item.nome, detalhe: cat.nome, obs: "",
    foto: item.foto || "", inicial: item.nome.charAt(0),
    precoUnit: item.preco, qtd: 1
  });
  avisar(item.nome + " adicionado ✓");
}
function adicionarAoCarrinho(novo) {
  const existente = carrinho.find(i => i.chave === novo.chave);
  if (existente) existente.qtd += novo.qtd;
  else carrinho.push(novo);
  atualizarBarra();
}
function subtotal() { return carrinho.reduce((s, i) => s + i.precoUnit * i.qtd, 0); }
function totalItens() { return carrinho.reduce((s, i) => s + i.qtd, 0); }

function atualizarBarra() {
  const total = $("#bi-total");
  if (carrinho.length) {
    total.hidden = false;
    total.textContent = totalItens() + (totalItens() === 1 ? " item • " : " itens • ") + moeda(subtotal());
  } else total.hidden = true;
}

function desenharCarrinho() {
  const el = $("#carrinho-conteudo");
  if (!carrinho.length) {
    el.innerHTML = '<div class="vazio"><span class="grande">🛒</span>Seu pedido está vazio.<br>Escolha algo gostoso no cardápio.</div>';
    return;
  }
  const sub = subtotal();
  const falta = LOJA.pedidoMinimo - sub;
  const porBairro = bairrosEntregaDe(LOJA).length > 0;
  el.innerHTML =
    carrinho.map((item, i) =>
      '<div class="item-carrinho">' +
      (item.foto ? '<img src="' + esc(item.foto) + '" alt="">' : '<div class="semfoto">' + esc(item.inicial || "?") + "</div>") +
      '<div class="item-corpo"><div class="item-nome">' + esc(item.nome) + "</div>" +
      '<div class="item-detalhe">' + esc(item.detalhe) + "</div>" +
      (item.obs ? '<div class="item-obs">Obs.: ' + esc(item.obs) + "</div>" : "") +
      '<div class="item-linha"><div class="qtd mini">' +
        '<button type="button" data-menos="' + i + '" aria-label="Diminuir">−</button>' +
        "<strong>" + item.qtd + "</strong>" +
        '<button type="button" data-mais="' + i + '" aria-label="Aumentar">+</button></div>' +
        '<strong>' + moeda(item.precoUnit * item.qtd) + "</strong></div>" +
      '<button type="button" class="remover" data-remover="' + i + '">Remover</button>' +
      "</div></div>").join("") +
    '<div class="resumo"><div><span>Subtotal</span><span>' + moeda(sub) + "</span></div>" +
    (porBairro
      ? "<div><span>Taxa de entrega</span><span>por bairro</span></div>" +
        '<div class="total"><span>Subtotal</span><span>' + moeda(sub) + "</span></div></div>" +
        '<p class="alerta-minimo">🛵 A taxa de entrega é por bairro — ' +
        "você escolhe o seu na próxima tela.</p>"
      : "<div><span>Taxa de entrega</span><span>" + moeda(LOJA.taxaEntrega) + "</span></div>" +
        '<div class="total"><span>Total com entrega</span><span>' + moeda(sub + LOJA.taxaEntrega) + "</span></div></div>") +
    (falta > 0
      ? '<p class="alerta-minimo">Pedido mínimo de ' + moeda(LOJA.pedidoMinimo) +
        " — faltam <strong>" + moeda(falta) + "</strong> pra fechar.</p>"
      : "") +
    '<button type="button" class="botao-principal" id="ir-checkout"' + (falta > 0 ? " disabled" : "") + ">" +
      "<span>Continuar</span><span class=\"valor\">" +
      moeda(porBairro ? sub : sub + LOJA.taxaEntrega) + "</span></button>" +
    '<button type="button" class="botao-secundario" id="continuar-comprando">Continuar comprando</button>';

  $$("[data-mais]", el).forEach(b => b.addEventListener("click", () => {
    carrinho[+b.dataset.mais].qtd++; atualizarBarra(); desenharCarrinho();
  }));
  $$("[data-menos]", el).forEach(b => b.addEventListener("click", () => {
    const i = +b.dataset.menos;
    carrinho[i].qtd--;
    if (carrinho[i].qtd <= 0) carrinho.splice(i, 1);
    atualizarBarra(); desenharCarrinho();
  }));
  $$("[data-remover]", el).forEach(b => b.addEventListener("click", () => {
    carrinho.splice(+b.dataset.remover, 1);
    atualizarBarra(); desenharCarrinho();
  }));
  $("#continuar-comprando").addEventListener("click", () => fecharFolha("veu-carrinho"));
  const ir = $("#ir-checkout");
  if (ir) ir.addEventListener("click", () => {
    fecharFolha("veu-carrinho");
    desenharCheckout();
    abrirFolha("veu-checkout");
  });
}

/* ---------- checkout ---------- */
let checkout = { entrega: true, pagamento: null, bairro: "" };

function desenharCheckout() {
  const sub = subtotal();
  const bairros = bairrosEntregaDe(LOJA);
  const entregaInfo = taxaEntregaDe(LOJA, checkout.bairro);
  const taxa = checkout.entrega ? entregaInfo.taxa : 0;
  const pag = LOJA.pagamentos.find(p => p.id === checkout.pagamento) || {};
  /* taxa de serviço só no Pix online (transparente no resumo) */
  const taxaServico = taxaServicoPixDe(LOJA, checkout.pagamento);
  const total = calcularTotalPedido(sub, taxa, taxaServico);
  $("#checkout-conteudo").innerHTML =
    '<span class="rotulo">Seus dados</span>' +
    '<div class="grade-campos">' +
      '<input class="campo" id="ck-nome" placeholder="Seu nome *" autocomplete="name">' +
      '<input class="campo" id="ck-whats" placeholder="Seu WhatsApp (85) 9....-.... *" inputmode="tel" autocomplete="tel">' +
    "</div>" +
    '<p class="alerta-minimo" id="ck-cliente-salvo" hidden></p>' +
    '<span class="rotulo">Como quer receber?</span><div class="opcoes">' +
      '<button type="button" class="opcao' + (checkout.entrega ? " selecionada" : "") + '" data-receber="entrega">' +
        "<strong>🛵 Delivery</strong><small>" +
        (bairros.length ? "Taxa por bairro" : "Taxa " + moeda(LOJA.taxaEntrega)) +
        "</small></button>" +
      '<button type="button" class="opcao' + (!checkout.entrega ? " selecionada" : "") + '" data-receber="retirada">' +
        "<strong>🏪 Retirada</strong><small>Sem taxa, pega na loja</small></button>" +
    "</div>" +
    (checkout.entrega
      ? '<span class="rotulo">Endereço de entrega</span>' +
        '<input class="campo" id="ck-rua" placeholder="Rua e número *" autocomplete="street-address" style="margin-bottom:10px">' +
        (bairros.length
          ? '<label class="rotulo" for="ck-bairro-select">Bairro *</label>' +
            '<select class="campo" id="ck-bairro-select" style="margin-bottom:10px">' +
              '<option value=""' + (!checkout.bairro ? " selected" : "") +
                ">Selecione o bairro…</option>" +
              bairros.map(b =>
                '<option value="' + esc(b.bairro) + '"' +
                (checkout.bairro === b.bairro ? " selected" : "") + ">" +
                esc(b.bairro) + " — taxa " + moeda(b.taxa) + "</option>").join("") +
              '<option value="' + BAIRRO_OUTRO + '"' +
              (checkout.bairro === BAIRRO_OUTRO ? " selected" : "") +
              ">Outro bairro — taxa a combinar</option>" +
            "</select>" +
            (checkout.bairro === BAIRRO_OUTRO
              ? '<input class="campo" id="ck-bairro" placeholder="Qual é o bairro? *" style="margin-bottom:10px">' +
                '<p class="alerta-minimo">🛵 Seu bairro não está na lista: o total abaixo ' +
                "está <strong>sem a taxa de entrega</strong> — a loja confirma a taxa " +
                "na confirmação do pedido.</p>"
              : "") +
            '<input class="campo" id="ck-referencia" placeholder="Referência (opcional)">'
          : '<div class="grade-campos">' +
              '<input class="campo" id="ck-bairro" placeholder="Bairro *">' +
              '<input class="campo" id="ck-referencia" placeholder="Referência (opcional)">' +
            "</div>")
      : "") +
    '<span class="rotulo">Pagamento</span><div class="opcoes">' +
      LOJA.pagamentos.map(p =>
        '<button type="button" class="opcao' + (checkout.pagamento === p.id ? " selecionada" : "") +
        '" data-pagamento="' + esc(p.id) + '"><strong>' +
        (p.id === "pix" ? "⚡ " : p.id === "dinheiro" ? "💵 " : "💳 ") + esc(p.nome) +
        "</strong><small>" + esc(p.detalhe || "") + "</small></button>").join("") +
    "</div>" +
    (pag.pedeTroco
      ? '<label class="rotulo" for="ck-troco">Precisa de troco pra quanto?</label>' +
        '<input class="campo" id="ck-troco" placeholder="Ex.: 50,00 (vazio = não precisa)" inputmode="decimal">'
      : "") +
    (taxaServico > 0 || (LOJA.pixOnline && checkout.pagamento === "pix")
      ? '<label class="rotulo" for="ck-email">Seu e-mail (pro Pix online) *</label>' +
        '<input class="campo" id="ck-email" placeholder="voce@email.com" type="email" autocomplete="email">' +
        '<p class="alerta-minimo">⚡ Pix online: na próxima tela aparece o QR Code ' +
        "pra pagar aqui no site, com confirmação automática.</p>"
      : "") +
    '<label class="rotulo" for="ck-obs">Observação do pedido</label>' +
    '<textarea class="campo" id="ck-obs" placeholder="Algo mais que a loja precise saber?"></textarea>' +
    '<p class="erro-texto" id="ck-erro" hidden></p>' +
    '<div class="resumo"><div><span>Subtotal</span><span>' + moeda(sub) + "</span></div>" +
    "<div><span>" +
      (!checkout.entrega ? "Retirada"
        : entregaInfo.aCombinar ? "Taxa de entrega"
        : entregaInfo.bairro ? "Taxa de entrega (" + esc(entregaInfo.bairro) + ")"
        : "Taxa de entrega") +
      "</span><span>" +
      (!checkout.entrega ? "Grátis"
        : entregaInfo.aCombinar ? "a combinar"
        : !entregaInfo.valido ? "escolha o bairro"
        : moeda(taxa)) +
      "</span></div>" +
    (taxaServico > 0
      ? "<div><span>Taxa de serviço (Pix)</span><span>" + moeda(taxaServico) + "</span></div>"
      : "") +
    '<div class="total"><span>' +
      (checkout.entrega && entregaInfo.aCombinar
        ? "Total (sem a taxa de entrega)" : "Total") +
      '</span><span>' + moeda(total) + "</span></div></div>" +
    '<button type="button" class="botao-principal" id="ck-enviar">' +
      "<span>" + (LOJA.pixOnline && checkout.pagamento === "pix"
        ? "Pagar com Pix" : "Enviar pedido no WhatsApp") +
      "</span><span class=\"valor\">" + moeda(total) + "</span></button>" +
    (LOJA.demo ? '<p class="alerta-minimo">Demonstração: este pedido de teste vai pro WhatsApp do Tony, não pra loja.</p>' : "");

  $$("[data-receber]", $("#checkout-conteudo")).forEach(b =>
    b.addEventListener("click", () => {
      guardarCheckout();
      checkout.entrega = b.dataset.receber === "entrega";
      desenharCheckout(); restaurarCheckout();
    }));
  $$("[data-pagamento]", $("#checkout-conteudo")).forEach(b =>
    b.addEventListener("click", () => {
      guardarCheckout();
      checkout.pagamento = b.dataset.pagamento;
      desenharCheckout(); restaurarCheckout();
    }));
  const selBairro = $("#ck-bairro-select");
  if (selBairro) selBairro.addEventListener("change", () => {
    guardarCheckout();
    checkout.bairro = selBairro.value;
    desenharCheckout(); restaurarCheckout();
  });
  $("#ck-enviar").addEventListener("click", enviarPedido);
  const salvo = clienteSalvo();
  if (salvo.nome && !$("#ck-nome").value) $("#ck-nome").value = salvo.nome;
  if (salvo.whats && !$("#ck-whats").value) $("#ck-whats").value = salvo.whats;
  if (salvo.endereco && $("#ck-rua") && !$("#ck-rua").value)
    $("#ck-rua").value = salvo.endereco.split(" - ")[0];
  $("#ck-whats").addEventListener("change", e => buscarCliente(e.target.value));
  $("#ck-whats").addEventListener("blur", e => buscarCliente(e.target.value));
  if (salvo.whats) buscarCliente(salvo.whats);
}

/* cliente salvo: nome/WhatsApp/endereço ficam neste aparelho e,
   com banco ligado, voltam pelo número em qualquer aparelho */
const CHAVE_CLIENTE = "modelo-pedidos-cliente:" + (LOJA.slug || "");
function clienteSalvo() {
  try { return JSON.parse(localStorage.getItem(CHAVE_CLIENTE)) || {}; } catch (e) { return {}; }
}
function salvarCliente(dados) {
  try { localStorage.setItem(CHAVE_CLIENTE, JSON.stringify(dados)); } catch (e) {}
}
let clienteBuscado = "";
async function buscarCliente(whats) {
  const digitos = String(whats || "").replace(/\D/g, "");
  if (digitos.length < 10 || digitos === clienteBuscado) return;
  clienteBuscado = digitos;
  try {
    const cli = await BancoPedidos.buscarClientePorWhatsapp(LOJA, digitos);
    if (!cli || !cli.nome) return;
    const nome = $("#ck-nome"); if (nome && !nome.value.trim()) nome.value = cli.nome;
    const rua = $("#ck-rua");
    if (rua && !rua.value.trim() && cli.endereco) rua.value = cli.endereco.split(" - ")[0];
    if (cli.bairro && !checkout.bairro) {
      checkout.bairro = cli.bairro;
      guardarCheckout(); desenharCheckout(); restaurarCheckout();
      const w = $("#ck-whats"); if (w) w.value = digitos;
      const n = $("#ck-nome"); if (n && !n.value.trim()) n.value = cli.nome;
    }
    const box = $("#ck-cliente-salvo");
    if (box && cli.pedidos && cli.pedidos.length) {
      box.hidden = false;
      box.innerHTML = "<strong>Oi, " + esc(cli.nome.split(" ")[0]) + "! Seus últimos pedidos aqui:</strong>" +
        cli.pedidos.map(p => "<div>Pedido nº " + p.numero + " · " +
          new Date(p.data).toLocaleDateString("pt-BR") + " · " + moeda(Number(p.total) || 0) + "</div>").join("");
    }
    salvarCliente({ nome: cli.nome, whats: digitos, endereco: cli.endereco || "", bairro: cli.bairro || "" });
  } catch (e) { /* sem banco/SQL: segue normal */ }
}

/* guarda o que já foi digitado ao trocar entrega/pagamento */
let checkoutGuardado = {};
function guardarCheckout() {
  ["ck-nome", "ck-whats", "ck-rua", "ck-bairro", "ck-referencia", "ck-troco", "ck-obs", "ck-email"]
    .forEach(id => { const el = $("#" + id); if (el) checkoutGuardado[id] = el.value; });
}
function restaurarCheckout() {
  Object.keys(checkoutGuardado).forEach(id => {
    const el = $("#" + id); if (el) el.value = checkoutGuardado[id];
  });
}

async function enviarPedido() {
  guardarCheckout();
  const nome = ($("#ck-nome").value || "").trim();
  const whats = ($("#ck-whats").value || "").replace(/\D/g, "");
  const rua = $("#ck-rua") ? $("#ck-rua").value.trim() : "";
  const entregaInfo = taxaEntregaDe(LOJA, checkout.bairro);
  const bairroDigitado = $("#ck-bairro") ? $("#ck-bairro").value.trim() : "";
  /* bairro do pedido: o da lista escolhida, ou o digitado em
     "Outro bairro" / no campo livre da taxa fixa */
  const bairro = entregaInfo.bairro || bairroDigitado;
  const referencia = $("#ck-referencia") ? $("#ck-referencia").value.trim() : "";
  const troco = $("#ck-troco") ? $("#ck-troco").value.trim() : "";
  const clienteEmail = $("#ck-email") ? $("#ck-email").value.trim() : "";
  const obsGeral = $("#ck-obs").value.trim();
  const erro = $("#ck-erro");
  const pixOnline = !!(LOJA.pixOnline && checkout.pagamento === "pix");

  const faltando = [];
  if (!nome) faltando.push("seu nome");
  if (whats.length < 10) faltando.push("seu WhatsApp com DDD");
  if (pixOnline && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clienteEmail))
    faltando.push("seu e-mail (pro Pix online)");
  if (checkout.entrega && !rua) faltando.push("rua e número");
  if (checkout.entrega && entregaInfo.porBairro && !entregaInfo.valido)
    faltando.push("escolher o bairro na lista");
  else if (checkout.entrega && !bairro)
    faltando.push(entregaInfo.aCombinar ? "qual é o bairro" : "bairro");
  if (!carrinho.length) faltando.push("itens no pedido");
  if (pedidosPausados()) faltando.push("a loja abrir para fazer o pedido");
  if (subtotal() < LOJA.pedidoMinimo) faltando.push("atingir o pedido mínimo de " + moeda(LOJA.pedidoMinimo));
  if (faltando.length) {
    erro.textContent = "Falta preencher: " + faltando.join(", ") + ".";
    erro.hidden = false;
    return;
  }
  erro.hidden = true;

  const sub = subtotal();
  const taxa = checkout.entrega ? entregaInfo.taxa : 0;
  const taxaACombinar = !!(checkout.entrega && entregaInfo.aCombinar);
  const taxaServico = taxaServicoPixDe(LOJA, checkout.pagamento);
  const total = calcularTotalPedido(sub, taxa, taxaServico);
  const pag = LOJA.pagamentos.find(p => p.id === checkout.pagamento) || {};
  const endereco = checkout.entrega
    ? rua + " - " + bairro + (referencia ? " (ref.: " + referencia + ")" : "")
    : "";

  const pedidoBase = {
    data: new Date().toISOString(), status: 0, // 0 = Pedido recebido
    itens: carrinho.map(i => ({ nome: i.nome, detalhe: i.detalhe, obs: i.obs, qtd: i.qtd, precoUnit: i.precoUnit })),
    subtotal: sub, taxa, taxaServico, total, entrega: checkout.entrega, endereco,
    bairro: checkout.entrega ? bairro : "", taxaACombinar,
    pagamento: pag.nome, pagamentoId: pag.id, troco, obsGeral, nome, whats,
    clienteEmail,
    pagamentoStatus: pixOnline ? "aguardando" : ""
  };
  /* com banco ligado, grava o pedido e usa o número oficial;
     sem banco (ou se falhar), número local do aparelho */
  let numero = null;
  let gravouNoBanco = false;
  try {
    numero = await BancoPedidos.gravarPedidoBanco(LOJA, pedidoBase);
    gravouNoBanco = !!numero;
  } catch (e) {
    console.warn("[modelo-pedidos] Não deu pra gravar o pedido no banco:", e);
  }
  if (!numero) numero = proximoNumero();

  salvarPedido(Object.assign({ numero }, pedidoBase));
  salvarCliente({ nome, whats, endereco, bairro });
  carrinho = [];
  checkoutGuardado = {};
  checkout.bairro = "";
  atualizarBarra();
  fecharFolha("veu-checkout");

  /* Pix online: tenta criar o pagamento na Edge Function e mostra
     o QR Code. Se qualquer coisa falhar (função não publicada,
     loja não conectada, pedido fora do banco...), cai pro fluxo
     de sempre: pedido no WhatsApp, sem travar nada. */
  if (pixOnline && gravouNoBanco) {
    try {
      const pagamento = await BancoPedidos.criarPagamentoPix(LOJA, numero);
      abrirTelaPix(numero, pedidoBase, pagamento);
      avisar("Pedido nº " + numero + " criado — pague o Pix pra confirmar ✓");
      return;
    } catch (e) {
      console.warn("[modelo-pedidos] Pix online indisponível, " +
        "seguindo pelo WhatsApp:", e);
    }
  }

  const mensagem = montarMensagemPedido(LOJA, pedidoBase, numero);
  window.open("https://wa.me/" + whatsappPedidos() + "?text=" + encodeURIComponent(mensagem), "_blank");
  avisar("Pedido nº " + numero + " salvo em Meus pedidos ✓");
}

/* ---------- tela do Pix online (QR Code) ----------
   Só aparece com pixOnline ligado E a Edge Function respondendo.
   Fica consultando o status; quando o webhook do Mercado Pago
   confirmar, mostra "pago" e libera o envio pro WhatsApp.     */
let pixAtual = null; // { numero, pedido, timer }

function atualizarPedidoLocal(numero, mudancas) {
  const pedidos = lerPedidos();
  let mudou = false;
  pedidos.forEach(p => {
    if (p.numero === numero) { Object.assign(p, mudancas); mudou = true; }
  });
  if (mudou) localStorage.setItem(chavePedidos(), JSON.stringify(pedidos));
}

function abrirTelaPix(numero, pedido, pagamento) {
  pararConsultaPix();
  pixAtual = { numero, pedido, timer: null, pago: false };
  desenharTelaPix(pagamento);
  abrirFolha("veu-pix");
  pixAtual.timer = setInterval(consultarStatusPix, 4000);
}

function pararConsultaPix() {
  if (pixAtual && pixAtual.timer) clearInterval(pixAtual.timer);
  if (pixAtual) pixAtual.timer = null;
}

async function consultarStatusPix() {
  if (!pixAtual || pixAtual.pago) return;
  try {
    const r = await BancoPedidos.statusPagamentoPix(LOJA, pixAtual.numero);
    if (r && r.pagamentoStatus === "pago") {
      pixAtual.pago = true;
      pararConsultaPix();
      pixAtual.pedido.pagamentoStatus = "pago";
      atualizarPedidoLocal(pixAtual.numero, { pagamentoStatus: "pago" });
      desenharTelaPix(null);
      avisar("Pix confirmado ✓ Pedido nº " + pixAtual.numero + " pago!");
    }
  } catch (e) { /* segue aguardando; o botão do WhatsApp continua lá */ }
}

function desenharTelaPix(pagamento) {
  const { numero, pedido, pago } = pixAtual;
  const mensagem = montarMensagemPedido(LOJA, pedido, numero);
  const linkWhats = "https://wa.me/" + whatsappPedidos() +
    "?text=" + encodeURIComponent(mensagem);
  $("#pix-conteudo").innerHTML = pago
    ? '<div class="pix-pago"><span class="grande">✅</span>' +
      "<strong>Pagamento confirmado!</strong>" +
      "<p>Pedido nº " + numero + " pago no Pix: " + moeda(pedido.total) + ".</p>" +
      '<a class="botao-principal pix-botao" href="' + linkWhats +
      '" target="_blank" rel="noopener"><span>Enviar pedido no WhatsApp</span></a>' +
      '<button type="button" class="botao-secundario" data-fechar="veu-pix">Fechar</button></div>'
    : '<p class="pix-instrucao">Escaneie o QR Code ou copie o código abaixo ' +
      "no app do seu banco pra pagar <strong>" + moeda(pedido.total) + "</strong> " +
      "(pedido nº " + numero + ").</p>" +
      (pagamento && pagamento.qrCodeBase64
        ? '<img class="pix-qr" alt="QR Code do Pix" src="data:image/png;base64,' +
          esc(pagamento.qrCodeBase64) + '">'
        : "") +
      (pagamento && pagamento.qrCode
        ? '<label class="rotulo" for="pix-copia">Pix copia e cola</label>' +
          '<textarea class="campo pix-copia" id="pix-copia" readonly rows="3">' +
          esc(pagamento.qrCode) + "</textarea>" +
          '<button type="button" class="botao-secundario" id="pix-copiar">Copiar código Pix</button>'
        : "") +
      '<p class="pix-aguardando"><span class="ponto"></span> Aguardando confirmação do pagamento…</p>' +
      '<p class="alerta-minimo">Pagou e não confirmou aqui? Sem problema: ' +
      "envie o pedido no WhatsApp que a loja confere.</p>" +
      '<a class="botao-secundario pix-botao" href="' + linkWhats +
      '" target="_blank" rel="noopener">Enviar pedido no WhatsApp</a>';
  const copiar = $("#pix-copiar");
  if (copiar) copiar.addEventListener("click", async () => {
    const campo = $("#pix-copia");
    try {
      await navigator.clipboard.writeText(campo.value);
      avisar("Código Pix copiado ✓");
    } catch (e) {
      campo.select();
      try { document.execCommand("copy"); avisar("Código Pix copiado ✓"); }
      catch (e2) { avisar("Segure no código pra copiar"); }
    }
  });
  $$("[data-fechar]", $("#pix-conteudo")).forEach(b =>
    b.addEventListener("click", () => { pararConsultaPix(); fecharFolha(b.dataset.fechar); }));
}

/* ---------- meus pedidos ---------- */
const ETAPAS = ["Pedido recebido", "Em preparo", "Saiu para entrega", "Entregue"];

function desenharPedidos() {
  const pedidos = lerPedidos();
  const el = $("#pedidos-conteudo");
  if (!pedidos.length) {
    el.innerHTML = '<div class="vazio"><span class="grande">🧾</span>Você ainda não fez pedidos por aqui.</div>';
    return;
  }
  el.innerHTML = pedidos.map(p => {
    const data = new Date(p.data).toLocaleString("pt-BR",
      { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    const itens = p.itens.map(i =>
      esc(i.qtd + "x " + i.nome + " — " + i.detalhe) +
      (i.obs ? "<br><em>Obs.: " + esc(i.obs) + "</em>" : "")).join("<br>");
    const etapas = p.status >= 4
      ? '<div class="etapa feita">Pedido cancelado</div>'
      : ETAPAS.map((nomeEtapa, i) =>
        '<div class="etapa' + (i <= p.status ? " feita" : "") + '">' + nomeEtapa + "</div>").join("");
    return '<article class="pedido"><div class="pedido-topo">' +
      '<span class="pedido-numero">Pedido nº ' + p.numero + "</span>" +
      '<span class="pedido-data">' + data + "</span></div>" +
      '<p class="pedido-itens">' + itens + "</p>" +
      '<p class="pedido-itens">' + (p.entrega ? "🛵 Delivery • " + esc(p.endereco) : "🏪 Retirada na loja") +
      " • " + esc(p.pagamento) +
      (p.pagamentoStatus === "pago" ? " (pago online ✓)"
        : p.pagamentoStatus === "aguardando" ? " (aguardando pagamento)" : "") +
      (p.entrega
        ? "<br>Taxa de entrega" + (p.bairro ? " (" + esc(p.bairro) + ")" : "") +
          ": " + (p.taxaACombinar ? "a combinar com a loja" : moeda(p.taxa || 0))
        : "") +
      (p.taxaServico > 0 ? "<br>Taxa de serviço (Pix): " + moeda(p.taxaServico) : "") +
      "</p>" +
      '<span class="pedido-total">Total ' + moeda(p.total) +
      (p.entrega && p.taxaACombinar ? " + taxa a combinar" : "") + "</span>" +
      '<div class="linha-status">' + etapas + "</div>" +
      '<a class="botao-whats" href="https://wa.me/' + whatsappPedidos() +
      "?text=" + encodeURIComponent("Olá, " + LOJA.nome + "! Sobre meu pedido nº " + p.numero + "...") +
      '" target="_blank" rel="noopener">💬 Falar no WhatsApp</a></article>';
  }).join("");
}


function mostrarLojaPausada() {
  document.body.innerHTML =
    '<main style="min-height:100vh;display:grid;place-items:center;background:#17102b;color:#f4efff;' +
    'font-family:system-ui,sans-serif;text-align:center;padding:24px">' +
    '<div><p style="font-size:28px;font-weight:800;margin:0">linke<span style="color:#b7e62e">aqui</span></p>' +
    '<h1 style="font-size:22px;margin:18px 0 8px">Esta loja ainda não está no ar</h1>' +
    '<p style="color:#c3b4e6;margin:0 0 22px">O endereço existe, mas a loja ainda está sendo montada ou está pausada.</p>' +
    '<a href="https://www.linkeaqui.com.br" style="display:inline-block;background:#b7e62e;color:#17102b;' +
    'font-weight:700;padding:12px 22px;border-radius:999px;text-decoration:none">Conhecer a LinkeAqui</a>' +
    '<p style="color:#8f7fc0;font-size:13px;margin-top:26px">Feito por projetostv</p></div></main>';
}

/* ---------- início ---------- */
async function iniciar() {
  try { await BancoPedidos.carregarLojaPublica(LOJA); }
  catch (e) {
    console.warn("[modelo-pedidos] Loja não carregou:", e);
    if (/não encontrada/i.test(String(e && e.message || e)) &&
        /\.linkeaqui\.com\.br$/.test(location.hostname)) {
      mostrarLojaPausada();
      return;
    }
  }
  checkout.pagamento = (LOJA.pagamentos[0] || {}).id;
  aplicarCores();
  iniciarTema();
  montarHero();
  ligarTopo();
  $$("[data-mais-info]").forEach(b =>
    b.addEventListener("click", abrirMaisInformacoes));
  montarCardapio();
  ligarCardapio();
  atualizarBarra();
  $$("[data-fechar]").forEach(b =>
    b.addEventListener("click", () => {
      if (b.dataset.fechar === "veu-pix") pararConsultaPix();
      fecharFolha(b.dataset.fechar);
    }));
  $$(".veu").forEach(veu =>
    veu.addEventListener("click", e => { if (e.target === veu) fecharFolha(veu.id); }));
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") $$(".veu").forEach(v => { if (!v.hidden) fecharFolha(v.id); });
  });
  $("#bi-cardapio").addEventListener("click", () =>
    window.scrollTo({ top: 0, behavior: "smooth" }));
  $("#bi-carrinho").addEventListener("click", () => {
    desenharCarrinho(); abrirFolha("veu-carrinho");
  });
  $("#bi-pedidos").addEventListener("click", () => {
    desenharPedidos(); abrirFolha("veu-pedidos");
  });
}
document.addEventListener("DOMContentLoaded", iniciar);

/* exposto só pra teste automatizado da lógica de preço */
if (typeof globalThis !== "undefined") {
  globalThis.__modeloPedidos = {
    precoMontavel, calcularPrecoComOpcoes, precoMinimoItem, htmlMaisInformacoes,
    minimoGrupo, maximoGrupo, selecoesPadrao,
    resolverTema, proximoTema, dadosCompartilhar,
    taxaServicoPixDe, calcularTotalPedido, montarMensagemPedido,
    bairrosEntregaDe, taxaEntregaDe, BAIRRO_OUTRO
  };
}
