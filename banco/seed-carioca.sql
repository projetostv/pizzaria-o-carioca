-- ============================================================
-- PASSO 2: loja Pizzaria O Carioca + cardápio conferido
-- Rode no SQL Editor do projeto "Cardápios online".
-- Pode rodar mais de uma vez (não duplica).
-- ============================================================
insert into public.pedidos_lojas
  (slug, nome, slogan, logo_url, capa_url, instagram, instagram_url, cores,
   whatsapp, whatsapp_texto, endereco, horario_texto, dias_abertos,
   hora_abre, hora_fecha, aceitar_fora_horario, pedido_minimo, taxa_entrega,
   pagamentos, demo, demo_whatsapp, credito_modelo)
values ('pizzaria-o-carioca', 'Pizzaria O Carioca', 'TUDO ACABA EM PIZZA!', 'assets/logo.jpg', 'assets/grande.jpg',
  '@pizzaria_o_carioca', 'https://www.instagram.com/pizzaria_o_carioca/', '{"fundo":"#17100c","superficie":"#221812","primaria":"#e23b2e","secundaria":"#ffb62e","creme":"#fff3e0","textoSuave":"#cbb9a6"}'::jsonb,
  '5585988795296', '85 98879-5296', 'Rua Livreiro Arlindo, 333 – Farias Brito, Fortaleza/CE', 'Terça a domingo • 18h às 23h',
  array[0,2,3,4,5,6], 18, 23,
  true, 10.00, 4.00,
  '[{"id":"pix","nome":"Pix","detalhe":"Pagamento na confirmação do pedido"},{"id":"dinheiro","nome":"Dinheiro","detalhe":"Pagamento na entrega","pedeTroco":true}]'::jsonb, true, '5585982281857', 'Feito por projetostv')
on conflict (slug) do nothing;
insert into public.pedidos_categorias (loja_id, slug, nome, tipo, montador, ordem)
select id, 'pizzas', 'Pizzas', 'montavel', '{"nomeItem":"Pizza Grande","detalhe":"8 fatias • escolha 1 ou 2 sabores","maxSabores":2,"regraPreco":"media"}'::jsonb, 0
from public.pedidos_lojas where slug = 'pizzaria-o-carioca'
on conflict (loja_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'calabresa', 'Calabresa', 23.00,
  'assets/calabresa.jpg', true, 0
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'mista', 'Mista', 23.00,
  'assets/mista.jpg', false, 1
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'napolitana', 'Napolitana', 23.00,
  'assets/napolitana.jpg', false, 2
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'frango', 'Frango', 23.00,
  'assets/frango.jpg', false, 3
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'frango-com-catupiry', 'Frango com Catupiry', 23.00,
  'assets/frango-com-catupiry.jpg', false, 4
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'frango-com-bacon', 'Frango com Bacon', 23.00,
  'assets/frango-com-bacon.jpg', false, 5
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'frango-com-cheddar', 'Frango com Cheddar', 23.00,
  'assets/frango-com-cheddar.jpg', false, 6
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'portuguesa', 'Portuguesa', 23.00,
  'assets/portuguesa.jpg', false, 7
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'americana', 'Americana', 25.00,
  'assets/americana.jpg', false, 8
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'caipira', 'Caipira', 25.00,
  'assets/caipira.jpg', true, 9
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'toscana', 'Toscana', 25.00,
  'assets/toscana.jpg', false, 10
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'paulista', 'Paulista', 25.00,
  'assets/paulista.jpg', false, 11
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'a-moda-da-casa', 'À Moda da Casa', 25.00,
  'assets/a-moda-da-casa.jpg', false, 12
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'marguerita', 'Marguerita', 25.00,
  'assets/marguerita.jpg', false, 13
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'brasileira', 'Brasileira', 25.00,
  'assets/brasileira.jpg', false, 14
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'bacon', 'Bacon', 25.00,
  'assets/bacon.jpg', false, 15
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'a-moda-do-chef-ii', 'À Moda do Chef II', 30.00,
  '', false, 16
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'a-moda-do-chef-i', 'À Moda do Chef I', 32.00,
  'assets/a-moda-do-chef-i.jpg', true, 17
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'carne-de-sol', 'Carne de Sol', 32.00,
  'assets/carne-de-sol.jpg', false, 18
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'nutella-com-ninho', 'Nutella com Ninho', 27.00,
  'assets/nutella-com-ninho.jpg', true, 19
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'pizzas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_categorias (loja_id, slug, nome, tipo, montador, ordem)
select id, 'bebidas', 'Bebidas', 'simples', '{}'::jsonb, 1
from public.pedidos_lojas where slug = 'pizzaria-o-carioca'
on conflict (loja_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'pepsi-1l', 'PEPSI 1L', 8.00,
  '', true, 0
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'bebidas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'coca-zero-1l', 'COCA ZERO 1L', 8.00,
  '', true, 1
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'bebidas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'guarana-15l', 'GUARANÁ 1,5L', 9.00,
  'assets/guarana-15l.jpg', true, 2
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'bebidas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'pepsi-2l', 'PEPSI 2L', 11.00,
  '', false, 3
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'bebidas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'pepsi-black-2l', 'PEPSI BLACK 2L', 11.00,
  '', false, 4
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'bebidas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'pepsi-1l-black', 'PEPSI 1L BLACK', 8.00,
  '', false, 5
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'bebidas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'coca-2l-zero', 'COCA 2L ZERO', 12.00,
  'assets/coca-2l-zero.jpg', false, 6
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'bebidas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'coca-zero-lata', 'COCA ZERO LATA', 4.50,
  '', false, 7
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'bebidas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'pepsi-lata', 'PEPSI LATA', 4.50,
  '', false, 8
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'bebidas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'guarana-lata', 'GUARANÁ LATA', 4.50,
  '', false, 9
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'bebidas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'agua-mineral', 'ÁGUA MINERAL', 2.00,
  '', false, 10
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'bebidas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_categorias (loja_id, slug, nome, tipo, montador, ordem)
select id, 'cervejas', 'Cervejas', 'simples', '{}'::jsonb, 2
from public.pedidos_lojas where slug = 'pizzaria-o-carioca'
on conflict (loja_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'skol-lata', 'SKOL LATA', 5.00,
  '', false, 0
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'cervejas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'brahma-lata', 'BRAHMA LATA', 5.00,
  '', false, 1
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'cervejas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'heineken', 'HEINEKEN', 7.00,
  '', false, 2
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'cervejas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;
insert into public.pedidos_itens
  (loja_id, categoria_id, slug, nome, preco, foto_url, destaque, ordem)
select l.id, c.id, 'red-bull', 'RED BULL', 8.00,
  '', false, 3
from public.pedidos_lojas l
join public.pedidos_categorias c on c.loja_id = l.id and c.slug = 'cervejas'
where l.slug = 'pizzaria-o-carioca'
on conflict (categoria_id, slug) do nothing;

-- ============================================================
-- PASSO 3 (depois de criar teu usuário em Authentication):
-- troca o email abaixo pelo teu e roda só este bloco pra
-- virar ADMIN do modelo (vê todas as lojas).
-- ============================================================
-- insert into public.pedidos_loja_usuarios (user_id, loja_id, papel)
-- select id, null, 'admin' from auth.users where email = 'TEU-EMAIL-AQUI'
-- on conflict do nothing;
