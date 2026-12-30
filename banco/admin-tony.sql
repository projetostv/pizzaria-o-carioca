-- Liga o usuário tony@varley.com como ADMIN do modelo (vê todas as lojas).
-- Rode no SQL Editor depois de criar o usuário em Authentication.
insert into public.pedidos_loja_usuarios (user_id, loja_id, papel)
select id, null, 'admin' from auth.users where email = 'tony@varley.com'
on conflict do nothing;

-- Conferência: deve voltar 1 linha com papel admin
select u.email, v.papel, v.loja_id
from public.pedidos_loja_usuarios v
join auth.users u on u.id = v.user_id
where u.email = 'tony@varley.com';
