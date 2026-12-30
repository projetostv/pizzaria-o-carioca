/* ============================================================
   DADOS DA LOJA — É SÓ ESTE ARQUIVO QUE MUDA DE LOJA PRA LOJA
   ============================================================
   Pra criar o site de outra loja (hamburgueria, açaí, marmita...):
   1. Copie a pasta inteira do modelo e renomeie (ex.: greys-burguer).
   2. Troque os dados abaixo: nome, slogan, cores, WhatsApp,
      horário, endereço, taxa, pagamento e o cardápio.
   3. Troque as fotos da pasta assets/ pelas fotos da loja nova
      (mantenha os nomes dos arquivos ou ajuste os caminhos aqui).
   4. Pronto: index.html, css/style.css e js/main.js NÃO mudam.
   ============================================================ */

const LOJA = {
  /* ---------- MODO DEMONSTRAÇÃO ----------
     demo: true  -> selo "Demonstração" no site e os pedidos de
                    teste vão pro WhatsApp do Tony (demoWhatsapp),
                    NÃO pra loja.
     Pra sair do demo quando a loja aprovar: demo: false.
     Aí os pedidos passam a ir pro whatsapp da loja, abaixo.   */
  demo: true,
  demoWhatsapp: "5585982281857", // WhatsApp do Tony (teste)

  /* ---------- IDENTIDADE DA LOJA ---------- */
  slug: "pizzaria-o-carioca", // usado pra guardar os pedidos no aparelho
  nome: "Pizzaria O Carioca",
  slogan: "TUDO ACABA EM PIZZA!",
  logo: "assets/logo-carioca.jpg",
  fotoCapa: "assets/grande.jpg",
  instagram: "@pizzaria_o_carioca",
  instagramUrl: "https://www.instagram.com/pizzaria_o_carioca/",

  /* Tema que abre na primeira visita: "claro" (principal) ou
     "escuro". O cliente pode trocar no ícone sol/lua do topo e
     a escolha dele fica salva no aparelho. */
  temaPadrao: "claro",

  /* Cores da loja. primaria/secundaria são os acentos e valem
     nos DOIS temas. fundo/superficie/creme/textoSuave pintam o
     tema ESCURO; o tema claro usa fundo creme e cartões brancos
     do motor (dá pra ajustar em coresClaras, opcional). */
  cores: {
    fundo: "#17100c",     // quase-preto quente (tema escuro)
    superficie: "#221812", // cartões (tema escuro)
    primaria: "#e23b2e",   // vermelho tomate (acento, 2 temas)
    secundaria: "#ffb62e", // amarelo queijo (acento, 2 temas)
    creme: "#fff3e0",      // creme massa (texto no tema escuro)
    textoSuave: "#cbb9a6"
  },
  // coresClaras: { fundo: "#fff7ec", superficie: "#ffffff",
  //                texto: "#2e1c11", textoSuave: "#7c6650" },

  /* ---------- CONTATO E FUNCIONAMENTO ---------- */
  whatsapp: "5585988795296", // WhatsApp da casa: 85 98879-5296
  whatsappTexto: "85 98879-5296",
  endereco: "Rua Livreiro Arlindo, 333 – Farias Brito, Fortaleza/CE",
  horarioTexto: "Terça a domingo • 18h às 23h",
  // dias: 0=domingo, 1=segunda ... 6=sábado (segunda fechado)
  diasAbertos: [0, 2, 3, 4, 5, 6],
  horaAbre: 18,
  horaFecha: 23,
  // true = aceita montar pedido mesmo fora do horário (bom pra demo)
  aceitarForaDoHorario: true,

  /* ---------- PEDIDO ---------- */
  pedidoMinimo: 10.00,
  /* Taxa de entrega POR BAIRRO: cada bairro atendido com a taxa
     dele. No checkout o cliente escolhe o bairro numa lista e a
     taxa entra no total; bairro fora da lista = "Outro bairro —
     taxa a combinar" (a loja confirma a taxa no WhatsApp).
     ⚠️ Só o São Gerardo está confirmado (R$ 4,00, do pedido real
     do Tony) — completar os outros bairros/taxas com a casa,
     aqui ou no painel (aba Loja). NÃO inventar bairro nem taxa. */
  bairrosEntrega: [
    { bairro: "São Gerardo", taxa: 4.00 }
    // { bairro: "Nome do bairro", taxa: 0.00 }, // completar com a casa
  ],
  /* Taxa FIXA (fallback): só vale pra loja que cobra o mesmo pra
     todo bairro — ou seja, quando bairrosEntrega estiver vazio.
     Com a lista acima preenchida, ela não é usada no checkout. */
  taxaEntrega: 4.00,
  tempoEntregaTexto: "", // ex.: "40 a 60 min" — vazio esconde
  pagamentos: [
    { id: "pix", nome: "Pix", detalhe: "Pagamento online" },
    { id: "dinheiro", nome: "Dinheiro", detalhe: "Pagamento na entrega", pedeTroco: true },
    { id: "cartao", nome: "Cartões", detalhe: "Pagamento na entrega" }
  ],

  /* ---------- PIX ONLINE COM SPLIT (Mercado Pago) ----------
     pixOnline: false = Pix MANUAL (como hoje: cliente paga na
       confirmação e manda o comprovante). É o padrão.
     pixOnline: true  = cliente paga o Pix direto no site (QR
       Code), com confirmação automática, e paga taxaServicoPix
       a mais como "Taxa de serviço (Pix)" — esse valor vai pro
       Tony via split (application_fee) do Mercado Pago.
     ⚠️ Só ligue DEPOIS de seguir banco/PIX-ONLINE-GUIA.md
     (conta/app no Mercado Pago, SQL banco/pix-online.sql,
     secrets no Supabase e loja conectada). Sem isso, deixe
     false. Dá pra ligar/desligar e editar a taxa no painel
     (aba Loja), quando o banco estiver ligado.              */
  pixOnline: false,
  taxaServicoPix: 1.00, // R$ por pedido no Pix online (cliente paga)
  creditoModelo: "Feito por projetostv",

  /* ---------- CARDÁPIO ----------
     O modelo atende QUALQUER loja com cardápio (pizzaria, sushi,
     hamburgueria, açaí, marmita...). Tipos de categoria:
     tipo "montavel": o cliente escolhe 1 ou 2 itens (sabores) e o
       preço de 2 sabores é a MÉDIA dos dois (regraPreco: "media").
       Serve pra pizza meio a meio. O montador também aceita
       `opcoes` (ex.: borda recheada como adicional).
     tipo "simples": item direto pro carrinho (bebida, lanche...).
       Se o item tiver `opcoes`, abre o configurador com grupos
       de escolha (tamanho, molho, adicionais com limite etc.).
       Veja o exemplo completo em js/loja-exemplo-sushi.js.
     destaque: true coloca o item também na seção Destaques.
     foto: "" (vazio) mostra um bloco com a inicial do nome.
     descricao: texto curto opcional embaixo do nome do item.     */
  categorias: [
    {
      id: "pizzas",
      nome: "Pizzas",
      tipo: "montavel",
      montador: {
        nomeItem: "Pizza Grande",
        detalhe: "8 fatias • escolha 1 ou 2 sabores",
        maxSabores: 2,
        regraPreco: "media" // meio a meio = média dos sabores
      },
      itens: [
        { id: "calabresa",          nome: "Calabresa",          preco: 23.00, foto: "assets/calabresa.jpg",          destaque: true },
        { id: "mista",              nome: "Mista",              preco: 23.00, foto: "assets/mista.jpg" },
        { id: "napolitana",         nome: "Napolitana",         preco: 23.00, foto: "assets/napolitana.jpg" },
        { id: "frango",             nome: "Frango",             preco: 23.00, foto: "assets/frango.jpg" },
        { id: "frango-com-catupiry",nome: "Frango com Catupiry",preco: 23.00, foto: "assets/frango-com-catupiry.jpg" },
        { id: "frango-com-bacon",   nome: "Frango com Bacon",   preco: 23.00, foto: "assets/frango-com-bacon.jpg" },
        { id: "frango-com-cheddar", nome: "Frango com Cheddar", preco: 23.00, foto: "assets/frango-com-cheddar.jpg" },
        { id: "portuguesa",         nome: "Portuguesa",         preco: 23.00, foto: "assets/portuguesa.jpg" },
        { id: "americana",          nome: "Americana",          preco: 25.00, foto: "assets/americana.jpg" },
        { id: "caipira",            nome: "Caipira",            preco: 25.00, foto: "assets/caipira.jpg", destaque: true },
        { id: "toscana",            nome: "Toscana",            preco: 25.00, foto: "assets/toscana.jpg" },
        { id: "paulista",           nome: "Paulista",           preco: 25.00, foto: "assets/paulista.jpg" },
        { id: "a-moda-da-casa",     nome: "À Moda da Casa",     preco: 25.00, foto: "assets/a-moda-da-casa.jpg" },
        { id: "marguerita",         nome: "Marguerita",         preco: 25.00, foto: "assets/marguerita.jpg" },
        { id: "brasileira",         nome: "Brasileira",         preco: 25.00, foto: "assets/brasileira.jpg" },
        { id: "bacon",              nome: "Bacon",              preco: 25.00, foto: "assets/bacon.jpg" },
        { id: "a-moda-do-chef-ii",  nome: "À Moda do Chef II",  preco: 30.00, foto: "" },
        { id: "a-moda-do-chef-i",   nome: "À Moda do Chef I",   preco: 32.00, foto: "assets/a-moda-do-chef-i.jpg", destaque: true },
        { id: "carne-de-sol",       nome: "Carne de Sol",       preco: 32.00, foto: "assets/carne-de-sol.jpg" },
        { id: "nutella-com-ninho",  nome: "Nutella com Ninho",  preco: 27.00, foto: "assets/nutella-com-ninho.jpg", destaque: true }
      ]
    },
    {
      id: "bebidas",
      nome: "Bebidas",
      tipo: "simples",
      itens: [
        { id: "pepsi-1l",       nome: "PEPSI 1L",       preco: 8.00,  foto: "assets/pepsi-1l.jpg", destaque: true },
        { id: "coca-zero-1l",   nome: "COCA ZERO 1L",   preco: 8.00,  foto: "assets/coca-zero-1l.jpg", destaque: true },
        { id: "guarana-15l",    nome: "GUARANÁ 1,5L",   preco: 9.00,  foto: "assets/guarana-15l.jpg", destaque: true },
        { id: "pepsi-2l",       nome: "PEPSI 2L",       preco: 11.00, foto: "assets/pepsi-2l.jpg" },
        { id: "pepsi-black-2l", nome: "PEPSI BLACK 2L", preco: 11.00, foto: "assets/pepsi-black-2l.jpg" },
        { id: "pepsi-1l-black", nome: "PEPSI 1L BLACK", preco: 8.00,  foto: "assets/pepsi-1l-black.jpg" },
        { id: "coca-2l-zero",   nome: "COCA 2L ZERO",   preco: 12.00, foto: "assets/coca-2l-zero.jpg" },
        { id: "coca-zero-lata", nome: "COCA ZERO LATA", preco: 4.50,  foto: "assets/coca-zero-lata.jpg" },
        { id: "pepsi-lata",     nome: "PEPSI LATA",     preco: 4.50,  foto: "assets/pepsi-lata.jpg" },
        { id: "guarana-lata",   nome: "GUARANÁ LATA",   preco: 4.50,  foto: "assets/guarana-lata.jpg" },
        { id: "agua-mineral",   nome: "ÁGUA MINERAL",   preco: 2.00,  foto: "assets/agua-mineral.jpg" }
      ]
    },
    {
      id: "cervejas",
      nome: "Cervejas",
      tipo: "simples",
      itens: [
        { id: "skol-lata",   nome: "SKOL LATA",   preco: 5.00, foto: "assets/skol-lata.jpg" },
        { id: "brahma-lata", nome: "BRAHMA LATA", preco: 5.00, foto: "assets/brahma-lata.jpg" },
        { id: "heineken",    nome: "HEINEKEN",    preco: 7.00, foto: "assets/heineken.jpg" },
        { id: "red-bull",    nome: "RED BULL",    preco: 8.00, foto: "assets/red-bull.jpg" }
      ]
    }
  ]
};
