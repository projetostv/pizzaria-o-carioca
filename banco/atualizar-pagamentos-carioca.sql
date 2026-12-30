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
