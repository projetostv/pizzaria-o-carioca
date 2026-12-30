# Pix online com split — guia passo a passo (pro Tony)

**O que é:** o cliente paga o Pix **direto no site** (QR Code na tela),
o pedido confirma **sozinho** no painel, e em cada pedido o cliente
paga **R$ 1,00 a mais** de "Taxa de serviço (Pix)" que cai **pra você**
via split do Mercado Pago. Dinheiro e cartão na entrega continuam
iguais, sem taxa nenhuma.

**A conta, num pedido de exemplo** (pizza R$ 26 + entrega R$ 4):

| Quem | Valor |
|---|---|
| Cliente paga no Pix | **R$ 31,00** (26 + 4 + 1 de taxa de serviço) |
| Mercado Pago fica com ~0,99% | ≈ R$ 0,31 |
| **Você (Tony) recebe** | **R$ 1,00** |
| Loja recebe na hora | ≈ R$ 29,69 |

> ⚠️ A taxa do Mercado Pago de **0,99% no Pix online** foi conferida
> em **dezembro/2026**. Confirme a taxa vigente na sua conta antes de
> fechar com a loja — ela pode mudar e pode variar por conta.

Enquanto você não fizer os passos abaixo, **deixe o Pix online
desligado** (é o padrão). Desligado = site igual a hoje, Pix manual,
sem taxa. Se ligar antes da hora, o site tenta o QR Code, falha e
cai pro WhatsApp — o pedido não trava, mas a taxa de R$ 1 entra no
total, então não ligue antes de testar.

---

## Passo 1 — Criar sua aplicação no Mercado Pago

É a **sua** conta (a que recebe o R$ 1 de cada pedido).

1. Entre em **mercadopago.com.br/developers** com a sua conta
   Mercado Pago.
2. **Suas integrações → Criar aplicação**.
3. Nome: algo como `Cardápios online — projetostv`.
4. Em produtos, marque **Checkout / Pagamentos** (o que oferecer
   Pix e split/marketplace — se aparecer "marketplace" ou
   "split de pagamentos", marque).
5. Guarde o **Client ID** e o **Client Secret** da aplicação
   (credenciais de **produção**; as de teste servem pro passo 6).

> Nunca cole o Client Secret no site, no GitHub ou em conversa.
> Ele só vai nos *secrets* do Supabase (passo 3).

## Passo 2 — Rodar o SQL do Pix no Supabase

1. Supabase → projeto **Cardápios online** → **SQL Editor**.
2. Cole o arquivo **`banco/pix-online.sql`** inteiro e clique em
   **Run**. Pode rodar mais de uma vez.
3. A conferência no fim mostra cada loja com `pix_online = false`
   e `taxa_servico_pix = 1.00`. É assim mesmo por enquanto.

## Passo 3 — Publicar a Edge Function e os secrets

1. Supabase → **Edge Functions → Create function**.
2. Nome exato: **`pix-mercadopago`**.
3. Cole o arquivo **`banco/edge-function-pix-mercadopago.ts`**
   inteiro e publique.
4. Se aparecer a opção **Verify JWT**, **desative** — quem chama
   o webhook e o retorno do OAuth é o Mercado Pago, sem login.
   (O token da loja continua protegido: fica em tabela privada
   que só a função acessa.)
5. Supabase → **Edge Functions → Secrets**, crie:
   - `MP_CLIENT_ID` = Client ID da sua aplicação (passo 1)
   - `MP_CLIENT_SECRET` = Client Secret da sua aplicação
   - `MP_REDIRECT_URI` = endereço da função + `?acao=oauth`, ex.:
     `https://SEU-PROJETO.supabase.co/functions/v1/pix-mercadopago?acao=oauth`
     (troque SEU-PROJETO pelo ID do projeto Cardápios online)

## Passo 4 — Configurar o retorno (OAuth) e o webhook no Mercado Pago

Na sua aplicação (Mercado Pago Developers):

1. **Redirect URI / URL de retorno:** cole o mesmo endereço do
   `MP_REDIRECT_URI` acima.
2. **Webhooks:** cadastre a URL da função com `?acao=webhook`:
   `https://SEU-PROJETO.supabase.co/functions/v1/pix-mercadopago?acao=webhook`
   e marque o evento de **pagamentos** (`payment`).
3. Se o painel mostrar um **segredo do webhook**, guarde: ele entra
   depois como secret `MP_WEBHOOK_SECRET` pra validar a assinatura
   (já está marcado como TODO no código da função).

## Passo 5 — Conectar a conta da loja

Cada loja conecta **a conta Mercado Pago dela** uma única vez
(é nela que cai o dinheiro do pedido, já sem o seu R$ 1):

1. Monte o link de autorização trocando os dois campos:
   `https://auth.mercadopago.com.br/authorization?client_id=SEU_CLIENT_ID&response_type=code&platform_id=mp&state=SLUG-DA-LOJA&redirect_uri=SEU_MP_REDIRECT_URI`
   - `SLUG-DA-LOJA` = slug da loja no modelo (ex.: `pizzaria-o-carioca`)
   - `SEU_MP_REDIRECT_URI` = o mesmo endereço do passo 3, codificado
     pra URL se o painel pedir.
2. Mande o link pro dono da loja. Ele abre, entra na conta
   Mercado Pago **dele** e autoriza.
3. Cai na tela "✅ Loja conectada!". Pronto: o token da loja ficou
   guardado na tabela privada do banco (ninguém vê pelo site).

> A loja precisa ter conta Mercado Pago (CPF ou CNPJ dela).
> Sem conectar, o Pix online daquela loja não liga.

## Passo 6 — Testar com valor baixo (antes de ligar pra valer)

1. Com as **credenciais de teste** do Mercado Pago nos secrets
   (passo 3), conecte uma conta de teste como se fosse a loja.
2. No painel da loja (aba **Loja → Pix online com split**), ligue
   o **Pix online** e salve. Confira a taxa: **R$ 1,00**.
3. Faça um pedido de teste no site escolhendo **Pix**: tem que
   aparecer a linha **"Taxa de serviço (Pix) R$ 1,00"** no resumo
   e, ao finalizar, a tela com **QR Code + copia e cola**.
4. Pague com a conta de teste do MP e veja a tela virar
   **"Pagamento confirmado!"** sozinha. No painel, o pedido tem
   que mostrar **"pago online ✓"** e o total quebrado
   (subtotal + entrega + taxa de serviço).
5. Confira no Mercado Pago o split: seu R$ 1 na sua conta e o
   resto na conta da loja.
6. Deu certo? Troque os secrets pras credenciais de **produção**,
   conecte a loja de verdade (passo 5) e faça **um pedido real
   pequeno** (pode ser uma água mineral) pagando do seu banco
   pra validar ponta a ponta. Depois é só deixar ligado.

## Ligar/desligar e mudar a taxa

- Painel da loja → aba **Loja → Pix online com split**:
  interruptor liga/desliga e campo da taxa (R$ por pedido).
  Editável pelo dono e pelo admin — se quiser travar só pra você,
  me peça que eu escondo o campo de quem não é admin.
- Desligou = volta o Pix manual na hora, sem taxa, sem QR Code.
- A taxa vale **só pro Pix online**. Dinheiro/cartão nunca têm.

## Se algo der errado

- **Não apareceu QR Code, caiu no WhatsApp:** a função não está
  publicada, faltam secrets ou a loja não conectou a conta.
  O pedido foi salvo do mesmo jeito; confira os passos 3–5.
- **Pagou e não confirmou na tela:** o webhook pode ter atrasado;
  a tela também confere direto no MP a cada 4 segundos, e o botão
  "Enviar pedido no WhatsApp" continua lá pro cliente mandar o
  comprovante. Confira a URL do webhook (passo 4).
- **Erro ao salvar a loja no painel falando de `pix_online`:**
  faltou rodar o SQL do passo 2. O painel salva o resto mesmo
  assim e avisa.
