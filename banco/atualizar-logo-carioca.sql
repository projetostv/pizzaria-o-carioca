-- Troca a logo da Pizzaria O Carioca pela foto nova inteira
-- (assets/logo-carioca.jpg, sem corte), exibida no campo
-- redondo do topo do site.
-- Rode no SQL Editor do Supabase "Cardápios online".
update public.pedidos_lojas
set logo_url = 'assets/logo-carioca.jpg'
where slug = 'pizzaria-o-carioca'
returning slug, nome, logo_url;
