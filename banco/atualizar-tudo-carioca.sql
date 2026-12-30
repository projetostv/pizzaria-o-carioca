-- Rode tudo de uma vez no SQL Editor do Supabase Cardápios online

-- ============================================================
-- Fotos (ilustrações) das bebidas e cervejas da Pizzaria O Carioca
-- que estavam sem imagem no cardápio.
-- Rode no SQL Editor do projeto Supabase "Cardápios online",
-- DEPOIS de subir as imagens novas (assets/*.jpg) no GitHub.
-- Pode rodar mais de uma vez.
-- À Moda do Chef II continua sem foto de propósito:
-- foto de pizza só a original da casa.
-- ============================================================
update public.pedidos_itens i
set foto_url = 'assets/' || i.slug || '.jpg'
from public.pedidos_lojas l
where i.loja_id = l.id
  and l.slug = 'pizzaria-o-carioca'
  and i.slug in (
    'pepsi-1l', 'coca-zero-1l', 'pepsi-2l', 'pepsi-black-2l',
    'pepsi-1l-black', 'coca-zero-lata', 'pepsi-lata', 'guarana-lata',
    'agua-mineral', 'skol-lata', 'brahma-lata', 'heineken', 'red-bull'
  );

-- Conferência: deve voltar 13 linhas, todas com foto_url preenchida.
select i.slug, i.nome, i.foto_url
from public.pedidos_itens i
join public.pedidos_lojas l on l.id = i.loja_id
where l.slug = 'pizzaria-o-carioca'
  and i.slug in (
    'pepsi-1l', 'coca-zero-1l', 'pepsi-2l', 'pepsi-black-2l',
    'pepsi-1l-black', 'coca-zero-lata', 'pepsi-lata', 'guarana-lata',
    'agua-mineral', 'skol-lata', 'brahma-lata', 'heineken', 'red-bull'
  )
order by i.slug;


-- ============================================================
-- Atualiza as formas de pagamento da Pizzaria O Carioca
-- (confirmadas na tela "Mais informações" do cardápio atual:
--  Pix online, Dinheiro na entrega e Cartões na entrega).
-- Rode no SQL Editor do projeto Supabase "Cardápios online".
-- Pode rodar mais de uma vez.
-- ============================================================
update public.pedidos_lojas
set pagamentos = '[
  {"id":"pix","nome":"Pix","detalhe":"Pagamento online"},
  {"id":"dinheiro","nome":"Dinheiro","detalhe":"Pagamento na entrega","pedeTroco":true},
  {"id":"cartao","nome":"Cartões","detalhe":"Pagamento na entrega"}
]'::jsonb
where slug = 'pizzaria-o-carioca'
returning slug, nome, pagamentos;


-- Troca a logo da Pizzaria O Carioca pela foto nova inteira
-- (assets/logo-carioca.jpg, sem corte), exibida no campo
-- redondo do topo do site.
-- Rode no SQL Editor do Supabase "Cardápios online".
update public.pedidos_lojas
set logo_url = 'assets/logo-carioca.jpg'
where slug = 'pizzaria-o-carioca'
returning slug, nome, logo_url;
