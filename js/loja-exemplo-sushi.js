/* ============================================================
   EXEMPLO — LOJA DE SUSHI (NÃO é uma loja real!)
   ============================================================
   Este arquivo NÃO é carregado pelo site. Ele só mostra como
   montar uma loja de sushi no modelo de pedidos.

   TODOS os nomes, preços, telefone e endereço abaixo são
   EXEMPLOS pra trocar pelos dados reais da loja.

   Pra usar: copie a pasta do modelo, renomeie (ex.: sushi-do-ze),
   apague o conteúdo do js/loja.js e cole o conteúdo DESTE arquivo
   no lugar, trocando todos os valores de exemplo. Depois troque
   as fotos da pasta assets/.

   O que este exemplo demonstra:
   - categoria "simples" com itens que têm `opcoes` (grupos de
     escolha): tamanho com preço próprio, molho, adicionais e
     "escolha até 3" com limite mínimo/máximo;
   - item simples direto pro carrinho (bebida);
   - preço final = tamanho + acréscimos, com o detalhe das
     escolhas no carrinho, no WhatsApp e em Meus pedidos.
   ============================================================ */

const LOJA = {
  /* Modo demonstração: pedidos de teste vão pro demoWhatsapp.
     EXEMPLO: troque pelos números reais. demo: false = produção. */
  demo: true,
  demoWhatsapp: "5585999999999", // EXEMPLO — trocar

  /* ---------- IDENTIDADE (EXEMPLO — trocar tudo) ---------- */
  slug: "sushi-exemplo",
  nome: "Sushi Exemplo",
  slogan: "EXEMPLO — troque pelo slogan da loja",
  logo: "",      // ex.: "assets/logo.jpg" (vazio esconde a logo)
  fotoCapa: "",  // ex.: "assets/capa.jpg" (vazio usa só o fundo)
  instagram: "",
  instagramUrl: "",

  cores: {
    fundo: "#101418",
    superficie: "#1a2129",
    primaria: "#e4572e",
    secundaria: "#f2c14e",
    creme: "#fdf6ec",
    textoSuave: "#b9c2cc"
  },

  /* ---------- CONTATO (EXEMPLO — trocar tudo) ---------- */
  whatsapp: "5585999999999", // EXEMPLO — WhatsApp da loja
  whatsappTexto: "85 99999-9999",
  endereco: "Rua Exemplo, 000 – Bairro, Fortaleza/CE",
  horarioTexto: "Terça a domingo • 18h às 23h",
  diasAbertos: [0, 2, 3, 4, 5, 6], // 0=domingo ... 6=sábado
  horaAbre: 18,
  horaFecha: 23,
  aceitarForaDoHorario: true,

  /* ---------- PEDIDO (valores de EXEMPLO) ---------- */
  pedidoMinimo: 20.00,
  /* Taxa por bairro (EXEMPLO): com a lista preenchida, o cliente
     escolhe o bairro no checkout e paga a taxa dele; bairro fora
     da lista cai em "taxa a combinar". Lista vazia = taxa fixa. */
  bairrosEntrega: [
    { bairro: "Centro (exemplo)", taxa: 5.00 },
    { bairro: "Aldeota (exemplo)", taxa: 7.00 }
  ],
  taxaEntrega: 6.00, // taxa fixa: só vale se bairrosEntrega estiver vazio
  tempoEntregaTexto: "40 a 60 min",
  pagamentos: [
    { id: "pix", nome: "Pix", detalhe: "Pagamento na confirmação do pedido" },
    { id: "cartao", nome: "Cartão", detalhe: "Pagamento na entrega" },
    { id: "dinheiro", nome: "Dinheiro", detalhe: "Pagamento na entrega", pedeTroco: true }
  ],
  creditoModelo: "Feito por projetostv",

  /* ---------- CARDÁPIO (preços de EXEMPLO — trocar) ----------
     Grupos de opções (`opcoes` dentro do item):
     - tipo "unica": escolhe 1. obrigatoria: true = tem que escolher.
     - tipo "multipla": escolhe de `minimo` até `maximo`.
     - opcao.preco = preço TOTAL do item naquela escolha
       (substitui o preço base — usado no tamanho).
     - opcao.acrescimo = soma ao preço (adicional, molho extra).
     - opcao.padrao: true = já vem marcada.
     Preço final = tamanho (ou base) + acréscimos escolhidos.   */
  categorias: [
    {
      id: "combos",
      nome: "Combos",
      tipo: "simples",
      descricao: "Monte o combo do seu jeito",
      itens: [
        {
          id: "combo-sushi",
          nome: "Combo de Sushi",
          descricao: "Sushis e sashimis variados (EXEMPLO)",
          preco: 59.90, // preço do tamanho P; os outros têm preco próprio
          foto: "",
          destaque: true,
          opcoes: [
            {
              id: "tamanho", nome: "Tamanho", tipo: "unica", obrigatoria: true,
              opcoes: [
                { id: "p", nome: "Pequeno (10 peças)", preco: 59.90, padrao: true },
                { id: "m", nome: "Médio (20 peças)", preco: 79.90 },
                { id: "g", nome: "Grande (30 peças)", preco: 99.90 }
              ]
            },
            {
              id: "molho", nome: "Molho", tipo: "unica", obrigatoria: false,
              opcoes: [
                { id: "shoyu", nome: "Shoyu", acrescimo: 0, padrao: true },
                { id: "tare", nome: "Tarê", acrescimo: 0 },
                { id: "apimentado", nome: "Molho apimentado da casa", acrescimo: 2.00 }
              ]
            },
            {
              id: "acompanhamentos", nome: "Acompanhamentos",
              tipo: "multipla", minimo: 0, maximo: 3, // "escolha até 3"
              opcoes: [
                { id: "cream-cheese", nome: "Cream cheese extra", acrescimo: 6.00 },
                { id: "cebolinha", nome: "Cebolinha", acrescimo: 3.00 },
                { id: "gengibre", nome: "Gengibre em conserva", acrescimo: 4.00 },
                { id: "wasabi", nome: "Wasabi extra", acrescimo: 4.00 },
                { id: "salmao-extra", nome: "Salmão extra (4 fatias)", acrescimo: 12.00 }
              ]
            }
          ]
        },
        {
          id: "combo-casal",
          nome: "Combo Casal",
          descricao: "Pra dividir (EXEMPLO)",
          preco: 119.90,
          foto: "",
          opcoes: [
            {
              id: "molho", nome: "Molho", tipo: "unica", obrigatoria: true,
              opcoes: [
                { id: "shoyu", nome: "Shoyu", acrescimo: 0, padrao: true },
                { id: "tare", nome: "Tarê", acrescimo: 0 }
              ]
            },
            {
              // mínimo 1: tem que escolher pelo menos 1, no máximo 2
              id: "extras", nome: "Extras inclusos",
              tipo: "multipla", minimo: 1, maximo: 2,
              opcoes: [
                { id: "hot-roll", nome: "Hot roll (4 peças)", acrescimo: 0 },
                { id: "temaki-mini", nome: "Mini temaki", acrescimo: 0 },
                { id: "sobremesa", nome: "Sobremesa do dia", acrescimo: 0 }
              ]
            }
          ]
        }
      ]
    },
    {
      id: "temakis",
      nome: "Temakis",
      tipo: "simples",
      itens: [
        {
          id: "temaki-salmao",
          nome: "Temaki de Salmão",
          descricao: "Cone de alga com salmão e arroz (EXEMPLO)",
          preco: 32.90,
          foto: "",
          destaque: true,
          opcoes: [
            {
              id: "adicionais", nome: "Adicionais",
              tipo: "multipla", minimo: 0, maximo: 4,
              opcoes: [
                { id: "cream-cheese", nome: "Cream cheese", acrescimo: 5.00 },
                { id: "cebolinha", nome: "Cebolinha", acrescimo: 2.00 },
                { id: "crispy", nome: "Crispy de couve", acrescimo: 4.00 },
                { id: "gergelim", nome: "Gergelim torrado", acrescimo: 0 }
              ]
            },
            {
              id: "molho", nome: "Molho", tipo: "unica", obrigatoria: false,
              opcoes: [
                { id: "sem", nome: "Sem molho", acrescimo: 0, padrao: true },
                { id: "tare", nome: "Tarê por cima", acrescimo: 0 },
                { id: "apimentado", nome: "Molho apimentado", acrescimo: 2.00 }
              ]
            }
          ]
        }
      ]
    },
    {
      id: "hot-rolls",
      nome: "Hot Rolls",
      tipo: "simples",
      itens: [
        {
          id: "hot-roll-salmao",
          nome: "Hot Roll de Salmão (10 peças)",
          descricao: "Empanado e frito, com cream cheese (EXEMPLO)",
          preco: 36.90,
          foto: "",
          opcoes: [
            {
              id: "molho", nome: "Molho", tipo: "unica", obrigatoria: true,
              opcoes: [
                { id: "tare", nome: "Tarê", acrescimo: 0, padrao: true },
                { id: "shoyu", nome: "Shoyu", acrescimo: 0 },
                { id: "apimentado", nome: "Molho apimentado da casa", acrescimo: 2.00 }
              ]
            }
          ]
        }
      ]
    },
    {
      id: "bebidas",
      nome: "Bebidas",
      tipo: "simples",
      itens: [
        // item sem `opcoes`: vai direto pro carrinho
        { id: "refrigerante-lata", nome: "Refrigerante lata", preco: 6.00, foto: "" },
        { id: "agua-mineral", nome: "Água mineral", preco: 3.00, foto: "" },
        { id: "cha-gelado", nome: "Chá gelado", preco: 8.00, foto: "" }
      ]
    }
  ]
};
