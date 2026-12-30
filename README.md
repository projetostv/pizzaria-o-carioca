# Modelo de Pedidos — site de cardápio reutilizável

Um modelo fixo de site de pedidos (estilo Anota AI, visual premium)
pra **qualquer loja com cardápio**: pizzaria, sushi, hamburgueria,
açaí, marmita... Cada loja nova = **trocar só os dados**, sem mexer
no motor do site. A loja de exemplo é a **Pizzaria O Carioca**
(modo demonstração), e há um exemplo completo de **sushi** em
`js/loja-exemplo-sushi.js`.

## Estrutura

```
modelo-pedidos/
├── index.html      ← site público da loja (não muda)
├── gestao.html     ← PAINEL DO DONO (sem link no site público)
├── css/style.css   ← visual do modelo (não muda)
├── css/gestao.css  ← visual do painel
├── js/config-banco.js ★ URL + chave anon do Supabase (vazio = demo local)
├── js/banco.js     ← camada de dados: banco OU demo local
├── banco/supabase-pedidos.sql ← tabelas pedidos_* + travas (RLS)
├── js/main.js      ← motor: cardápio, montador meio a meio,
│                     configurador de opções, carrinho, checkout,
│                     WhatsApp, meus pedidos
│                     (não muda — nenhum dado de loja aqui)
├── js/loja.js      ★ DADOS DA LOJA + CARDÁPIO (só isto muda)
├── js/loja-exemplo-sushi.js ← exemplo de loja de sushi (não é
│                     carregado pelo site; serve de modelo)
├── assets/         ← fotos da loja
└── README.md       ← este arquivo
```

## Como criar o site de outra loja

1. Copie a pasta inteira e renomeie com o nome da loja
   (ex.: `greys-burguer`, `acai-do-ze`, `sushi-do-ze`).
2. Abra `js/loja.js` e troque:
   - `nome`, `slogan`, `logo`, `fotoCapa`, `instagram`
     (logo/foto vazias são escondidas)
   - `cores` (acentos valem nos temas claro/escuro; fundo/texto
     pintam o tema escuro) e `temaPadrao` ("claro" é o principal;
     o cliente alterna no ícone sol/lua e a escolha fica salva)
   - `whatsapp` da loja, `endereco`, `horarioTexto`,
     `diasAbertos` (0=domingo … 6=sábado), `horaAbre`, `horaFecha`
   - `pedidoMinimo`, `bairrosEntrega` (taxa por bairro: `[{bairro, taxa}]`; bairro fora da lista = taxa a combinar), `taxaEntrega` (taxa fixa, só vale com a lista de bairros vazia), `pagamentos`
   - `categorias`: o cardápio (tipos e opções abaixo)
   - Troque o `slug` (identifica os pedidos salvos no aparelho).
3. Troque as fotos da pasta `assets/` pelas fotos da loja nova
   (mantenha os nomes ou ajuste os caminhos no `loja.js`).
4. Teste abrindo o `index.html` e fazendo um pedido de teste.

## Tipos de categoria e de item

- **`"montavel"`** — cliente escolhe 1 ou 2 itens (sabores) e o
  preço de 2 é a **média** (pizza meio a meio). Ajuste `montador`
  (nome do item, detalhe, máximo de sabores). O montador também
  aceita `opcoes` (ex.: borda recheada como grupo de adicional).
- **`"simples"`** — itens da categoria. Cada item pode ser:
  - **direto**: sem `opcoes`, toca e vai pro carrinho (bebida);
  - **configurável**: com `opcoes`, abre uma tela de escolhas
    (tamanho, molho, adicionais...) antes de ir pro carrinho.
- `destaque: true` coloca o item também em Destaques.
- `foto: ""` mostra um bloco com a inicial do nome.
- `descricao` (item ou categoria) é o textinho embaixo do nome.

## Grupos de opções (`opcoes`)

É o que faz o modelo servir pra qualquer cardápio. Cada grupo:

```js
{
  id: "tamanho", nome: "Tamanho",
  tipo: "unica",          // "unica" = escolhe 1
  obrigatoria: true,      // tem que escolher pra adicionar
  opcoes: [
    { id: "p", nome: "Pequeno (10 peças)", preco: 59.90, padrao: true },
    { id: "m", nome: "Médio (20 peças)",   preco: 79.90 },
    { id: "g", nome: "Grande (30 peças)",  preco: 99.90 }
  ]
}
```

```js
{
  id: "acompanhamentos", nome: "Acompanhamentos",
  tipo: "multipla",       // escolhe vários, com limite
  minimo: 0, maximo: 3,   // "escolha até 3"
  opcoes: [
    { id: "cream-cheese", nome: "Cream cheese extra", acrescimo: 6.00 },
    { id: "cebolinha",    nome: "Cebolinha",          acrescimo: 3.00 }
  ]
}
```

Regras:

- **`tipo: "unica"`** — escolhe 1 (tamanho, ponto da carne, molho).
  Com `obrigatoria: true`, o botão de adicionar só libera depois
  de escolher. Sem obrigatória, pode deixar sem e tocar de novo
  pra desmarcar.
- **`tipo: "multipla"`** — escolhe de `minimo` até `maximo`
  (adicionais, acompanhamentos do açaí, "escolha até 3" do combo).
  `minimo: 1, maximo: 2` = tem que escolher 1 ou 2.
- **`preco`** numa opção = preço **total** do item com aquela
  escolha (substitui o preço base — é assim que tamanho funciona).
- **`acrescimo`** numa opção = valor **somado** ao preço
  (adicional, molho extra). `acrescimo: 0` aparece como "Grátis".
- **`padrao: true`** = opção já vem marcada ao abrir o item.
- **Preço final = tamanho (ou preço base) + acréscimos** das
  opções escolhidas. O detalhe das escolhas aparece no carrinho,
  na mensagem do WhatsApp e em "Meus pedidos".

Exemplos rápidos por tipo de loja:

- **Sushi**: combo com tamanho (preço próprio) + molho +
  acompanhamentos até 3; temaki com adicionais. Exemplo completo
  e comentado em `js/loja-exemplo-sushi.js` (valores de exemplo,
  pra trocar — não é uma loja real). Pra usar, copie o conteúdo
  dele pro `js/loja.js` da pasta da loja nova e troque os dados.
- **Hamburgueria**: lanche com ponto da carne (`unica`,
  obrigatória, acréscimo 0) + adicionais (`multipla`, queijo,
  bacon, ovo...) + tamanho da batata (`unica` com `preco`).
- **Açaí**: tamanho (`unica` com `preco`) + acompanhamentos
  (`multipla` com máximo, ex.: até 4) + caldas (`multipla`).
- **Pizzaria**: categoria `"montavel"` meio a meio pela média,
  com borda como grupo `opcoes` no `montador` se a casa tiver.

## Painel do dono (gestao.html)

O dono altera **o que quiser sozinho**, sem editar arquivo e sem
link no site público (ele acessa direto: `.../gestao.html`):

- **Pedidos** — lista com número, cliente, itens com opções,
  pagamento/troco, endereço e total; muda o status
  (Pedido recebido → Em preparo → Saiu para entrega → Entregue,
  ou Cancelado); botão **Avisar cliente** abre o WhatsApp dele
  com a mensagem de status pronta ("Oba! Seu pedido está EM
  PRODUÇÃO!..." etc.).
- **Cardápio** — criar/editar/excluir categorias e itens, nome,
  descrição, preço, foto (URL ou upload), **pausar item esgotado**
  com um toque, ordem, destaque e grupos de opções
  (única/múltipla, obrigatório, mínimo/máximo, preço/acréscimo).
  Categoria montável (meio a meio) com sabores e preços.
- **Loja** — nome, slogan, logo/capa, cores, WhatsApp, endereço,
  horário por dia, **pausar pedidos** (fechar a loja), taxa de
  entrega por bairro (tabela de bairros editável) ou fixa,
  pedido mínimo, formas de pagamento
  (Pix manual/dinheiro com troco/cartão na entrega) e tempo
  estimado.
- **Admin (Tony)** — seletor de loja + criar loja nova
  (nome/slug). Dono comum só enxerga a loja dele.

### Sem banco: demonstração local

Enquanto `js/config-banco.js` estiver vazio, site e painel
funcionam em **demonstração local**: dados do `js/loja.js`,
edições do painel salvas **só neste aparelho** (selo avisando no
topo) e pedidos feitos no site neste aparelho aparecendo no
painel. É o modo pra mostrar/testar com o dono antes de ligar o
banco — alteração feita no celular do Tony não aparece no
celular do cliente.

### Ligando o banco (Supabase), passo a passo

1. Escolha/crie um projeto no Supabase (pode ser um que você já
   usa — as tabelas têm prefixo `pedidos_`, não misturam com o
   resto).
2. **SQL Editor** → cole o conteúdo de
   `banco/supabase-pedidos.sql` → **Run**. Isso cria as tabelas,
   as travas de segurança (RLS) e o bucket de fotos
   `pedidos-fotos`. No fim do arquivo há um **seed comentado**
   com a loja Carioca + cardápio: descomente e rode de novo se
   quiser já nascer com ela.
3. **Authentication → Users → Add user**: crie o seu usuário
   (admin) e o do dono de cada loja (email + senha).
4. Vincule os usuários (trecho comentado no fim do SQL):
   você como `admin` (loja_id nulo) e cada dono na loja dele em
   `pedidos_loja_usuarios`.
5. **Settings → API**: copie a **URL do projeto** e a chave
   **anon public** e cole em `js/config-banco.js`
   (`SUPABASE_URL`, `SUPABASE_ANON_KEY` e `slugPadrao` com o
   slug da loja deste site).
6. Suba os arquivos alterados e abra o site: ele passa a ler
   loja + cardápio do banco (também aceita `?loja=<slug>` na
   URL pra abrir outra loja do mesmo banco) e grava cada pedido
   no banco, com número oficial, além de abrir o WhatsApp.
7. Quando a loja aprovar de verdade: no painel, aba **Loja**,
   desmarque **Modo demonstração** — os pedidos passam a ir pro
   WhatsApp da loja.

**Segurança — não pule:**

- No site vai **só a chave anon public**. A chave
  **service_role nunca** entra em arquivo do site: ela ignora
  todas as travas.
- Quem protege os dados são as políticas RLS do SQL: público só
  lê loja ativa/cardápio e insere pedido (não lê pedido de
  ninguém); dono só acessa a própria loja; admin acessa tudo.
- O painel **não tem link no site público** e está com
  `noindex`. Mesmo assim, a proteção de verdade é o login +
  RLS, não o endereço escondido.
- Se o banco cair ou a chave estiver errada, o site **não
  quebra**: ele volta pros dados do `js/loja.js`/demo e avisa no
  console do navegador.

## Modo demonstração × produção

No topo do `js/loja.js`:

- `demo: true` → selo **“Demonstração”** no site e os pedidos vão
  pro WhatsApp do Tony (`demoWhatsapp`), pra testar com o dono
  sem cair pedido de verdade na loja.
- Quando a loja aprovar: `demo: false` → os pedidos passam a ir
  pro `whatsapp` da loja. Só isso.

O rodapé mostra o crédito configurado em `creditoModelo`
(hoje: “Feito por projetostv”).

## Como publicar no GitHub Pages (upload manual)

1. No GitHub, crie um repositório novo com o nome da loja
   (ex.: `pizzaria-o-carioca`).
2. Envie **o conteúdo da pasta** (index.html, css/, js/, assets/)
   pra raiz do repositório — arrastar e soltar na tela de upload.
3. No repositório: **Settings → Pages → Branch: main / (root)** → Save.
4. Em 1–2 minutos o site fica em
   `https://projetostv.github.io/<nome-do-repositorio>/`.
5. Pra atualizar depois: suba só o arquivo alterado por cima
   (ex.: só o `js/loja.js` pra mudar preço) e, se o navegador
   mostrar a versão velha, aumente o `?v=2` pra `?v=3` no
   `index.html` (linhas do css/js).

## O que o modelo faz hoje

- Cardápio com Destaques, categorias, busca e chips fixos
- Montador meio a meio com preço pela média, quantidade e observação
- Configurador de opções: escolha única (tamanho/ponto/molho) e
  múltipla com mínimo/máximo (adicionais/acompanhamentos)
- Carrinho com subtotal, taxa, total e aviso de pedido mínimo
- Taxa de entrega **por bairro** (lista configurável; bairro
  fora da lista = “taxa a combinar”, total sem taxa e aviso na
  mensagem) ou fixa, pra loja que cobra igual pra todo mundo
- Checkout: nome, WhatsApp, delivery/retirada, endereço/bairro/
  referência, Pix/cartão/dinheiro com troco, observação geral
- Pedido formatado enviado pro WhatsApp configurado, com o
  detalhe das opções escolhidas
- “Meus pedidos” salvo no aparelho, com linha de status
  (Pedido recebido → Em preparo → Saiu para entrega → Entregue)
- **Painel do dono** (`gestao.html`): pedidos com mudança de
  status e aviso pronto no WhatsApp do cliente, cardápio e
  dados da loja editáveis, pausar item/loja, admin multi-loja
- Com banco ligado: site lê do Supabase pelo slug, grava o
  pedido com número oficial e respeita item pausado/loja fechada;
  sem banco: demonstração local completa no aparelho
- SQLs de atualização (rodar no Supabase, idempotentes):
  `banco/taxa-por-bairro.sql` (bairros/taxas; sem ele o site
  publicado segue na taxa fixa) e `banco/pix-online.sql`

## Fase 2 (o que ainda falta pra virar plataforma completa)

- Status no aparelho do cliente atualizando sozinho a partir do
  painel (hoje o cliente vê o status salvo no aparelho dele; o
  aviso de mudança vai pela mensagem pronta no WhatsApp)
- Pix online com split (Mercado Pago): código pronto e
  DESLIGADO por padrão — cliente paga R$ 1,00 de taxa de serviço
  por pedido no Pix, que vai pro Tony via `application_fee`.
  Pra ligar: seguir `banco/PIX-ONLINE-GUIA.md` (aplicação no
  Mercado Pago, `banco/pix-online.sql`, Edge Function
  `banco/edge-function-pix-mercadopago.ts` + secrets, conectar
  a conta da loja e ligar no painel, aba Loja)
- Mensagem automática de status no WhatsApp (API oficial) —
  hoje o dono toca em "Avisar cliente" e envia a pronta
- Taxa de entrega por distância (por bairro já tem) e cupom com limite
