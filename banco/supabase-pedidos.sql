-- ============================================================
-- MODELO DE PEDIDOS — banco no Supabase (tabelas pedidos_*)
-- Rode este arquivo inteiro no SQL Editor do projeto Supabase
-- escolhido. Pode rodar de novo: é idempotente o quanto dá
-- (create table if not exists, drop policy if exists...).
--
-- Segurança:
--  * Público (anon) só LÊ loja ativa + cardápio e INSERE pedido.
--    Não lê pedido de ninguém.
--  * Dono autenticado só acessa a própria loja
--    (vínculo em pedidos_loja_usuarios).
--  * Admin (papel 'admin', loja_id nulo) acessa tudo.
--  * No site vai SÓ a chave "anon public". Nunca service_role.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- tabelas ----------
create table if not exists public.pedidos_lojas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  nome text not null,
  slogan text not null default '',
  logo_url text not null default '',
  capa_url text not null default '',
  instagram text not null default '',
  instagram_url text not null default '',
  cores jsonb not null default '{}'::jsonb,
  whatsapp text not null default '',
  whatsapp_texto text not null default '',
  endereco text not null default '',
  horario_texto text not null default '',
  horarios jsonb not null default '[]'::jsonb,
  dias_abertos int[] not null default '{}',
  hora_abre int,
  hora_fecha int,
  aceitar_fora_horario boolean not null default false,
  fechada_manual boolean not null default false,
  pedido_minimo numeric(10,2) not null default 0,
  taxa_entrega numeric(10,2) not null default 0,
  tempo_entrega_texto text not null default '',
  pagamentos jsonb not null default '[]'::jsonb,
  demo boolean not null default true,
  demo_whatsapp text not null default '',
  credito_modelo text not null default 'Feito por projetostv',
  ativa boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pedidos_loja_usuarios (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid references public.pedidos_lojas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  papel text not null check (papel in ('admin','dono')),
  created_at timestamptz not null default now(),
  unique (loja_id, user_id)
);
-- um admin global por usuário (loja_id nulo)
create unique index if not exists pedidos_loja_usuarios_admin_unico
  on public.pedidos_loja_usuarios (user_id) where papel = 'admin';

create table if not exists public.pedidos_categorias (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.pedidos_lojas(id) on delete cascade,
  slug text not null,
  nome text not null,
  descricao text not null default '',
  tipo text not null default 'simples' check (tipo in ('simples','montavel')),
  montador jsonb not null default '{}'::jsonb,
  ordem int not null default 0,
  ativa boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (loja_id, slug)
);

create table if not exists public.pedidos_itens (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.pedidos_lojas(id) on delete cascade,
  categoria_id uuid not null references public.pedidos_categorias(id) on delete cascade,
  slug text not null,
  nome text not null,
  descricao text not null default '',
  preco numeric(10,2) not null default 0,
  foto_url text not null default '',
  destaque boolean not null default false,
  pausado boolean not null default false,
  ordem int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (categoria_id, slug)
);

create table if not exists public.pedidos_opcoes_grupos (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.pedidos_lojas(id) on delete cascade,
  item_id uuid references public.pedidos_itens(id) on delete cascade,
  categoria_id uuid references public.pedidos_categorias(id) on delete cascade,
  slug text not null,
  nome text not null,
  tipo text not null default 'multipla' check (tipo in ('unica','multipla')),
  obrigatoria boolean not null default false,
  minimo int,
  maximo int,
  ordem int not null default 0,
  created_at timestamptz not null default now(),
  check (item_id is not null or categoria_id is not null)
);

create table if not exists public.pedidos_opcoes (
  id uuid primary key default gen_random_uuid(),
  grupo_id uuid not null references public.pedidos_opcoes_grupos(id) on delete cascade,
  loja_id uuid not null references public.pedidos_lojas(id) on delete cascade,
  slug text not null,
  nome text not null,
  preco numeric(10,2),
  acrescimo numeric(10,2),
  padrao boolean not null default false,
  foto_url text not null default '',
  ordem int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.pedidos_pedidos (
  id bigint generated always as identity primary key,
  loja_id uuid not null references public.pedidos_lojas(id) on delete cascade,
  cliente_nome text not null default '',
  cliente_whatsapp text not null default '',
  itens jsonb not null default '[]'::jsonb,
  subtotal numeric(10,2) not null default 0,
  taxa numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  entrega boolean not null default true,
  endereco text not null default '',
  pagamento text not null default '',
  troco text not null default '',
  observacao text not null default '',
  status text not null default 'recebido'
    check (status in ('recebido','preparo','saiu','entregue','cancelado')),
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists pedidos_categorias_loja_idx on public.pedidos_categorias (loja_id, ordem);
create index if not exists pedidos_itens_loja_idx on public.pedidos_itens (loja_id, categoria_id, ordem);
create index if not exists pedidos_grupos_loja_idx on public.pedidos_opcoes_grupos (loja_id);
create index if not exists pedidos_opcoes_grupo_idx on public.pedidos_opcoes (grupo_id, ordem);
create index if not exists pedidos_pedidos_loja_idx on public.pedidos_pedidos (loja_id, id desc);
create index if not exists pedidos_loja_usuarios_user_idx on public.pedidos_loja_usuarios (user_id);

-- ---------- updated_at automático ----------
create or replace function public.pedidos_tocar_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
do $$
declare t text;
begin
  foreach t in array array['pedidos_lojas','pedidos_categorias','pedidos_itens','pedidos_pedidos']
  loop
    execute format('drop trigger if exists %I on public.%I', t || '_updated_at', t);
    execute format(
      'create trigger %I before update on public.%I
       for each row execute function public.pedidos_tocar_updated_at()',
      t || '_updated_at', t);
  end loop;
end;
$$;

-- ---------- funções de acesso (usadas nas políticas) ----------
create or replace function public.pedidos_eh_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.pedidos_loja_usuarios
    where user_id = auth.uid() and papel = 'admin'
  );
$$;

create or replace function public.pedidos_tem_acesso_loja(p_loja_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.pedidos_eh_admin() or exists (
    select 1 from public.pedidos_loja_usuarios
    where user_id = auth.uid() and loja_id = p_loja_id
  );
$$;

-- ---------- RLS ----------
alter table public.pedidos_lojas enable row level security;
alter table public.pedidos_loja_usuarios enable row level security;
alter table public.pedidos_categorias enable row level security;
alter table public.pedidos_itens enable row level security;
alter table public.pedidos_opcoes_grupos enable row level security;
alter table public.pedidos_opcoes enable row level security;
alter table public.pedidos_pedidos enable row level security;

-- lojas: público lê ativa; dono/admin leem e alteram as suas; só admin cria/apaga
drop policy if exists pedidos_lojas_publico_le on public.pedidos_lojas;
create policy pedidos_lojas_publico_le on public.pedidos_lojas
  for select to anon, authenticated using (ativa = true);
drop policy if exists pedidos_lojas_dono_le on public.pedidos_lojas;
create policy pedidos_lojas_dono_le on public.pedidos_lojas
  for select to authenticated using (public.pedidos_tem_acesso_loja(id));
drop policy if exists pedidos_lojas_dono_altera on public.pedidos_lojas;
create policy pedidos_lojas_dono_altera on public.pedidos_lojas
  for update to authenticated
  using (public.pedidos_tem_acesso_loja(id))
  with check (public.pedidos_tem_acesso_loja(id));
drop policy if exists pedidos_lojas_admin_cria on public.pedidos_lojas;
create policy pedidos_lojas_admin_cria on public.pedidos_lojas
  for insert to authenticated with check (public.pedidos_eh_admin());
drop policy if exists pedidos_lojas_admin_apaga on public.pedidos_lojas;
create policy pedidos_lojas_admin_apaga on public.pedidos_lojas
  for delete to authenticated using (public.pedidos_eh_admin());

-- vínculos: cada usuário lê os próprios; admin gerencia todos
drop policy if exists pedidos_vinculos_le on public.pedidos_loja_usuarios;
create policy pedidos_vinculos_le on public.pedidos_loja_usuarios
  for select to authenticated
  using (user_id = auth.uid() or public.pedidos_eh_admin());
drop policy if exists pedidos_vinculos_admin on public.pedidos_loja_usuarios;
create policy pedidos_vinculos_admin on public.pedidos_loja_usuarios
  for all to authenticated
  using (public.pedidos_eh_admin())
  with check (public.pedidos_eh_admin());

-- cardápio (categorias/itens/grupos/opções):
-- público lê o de loja ativa; dono/admin mexem no da própria loja
do $$
declare t text;
begin
  foreach t in array array[
    'pedidos_categorias','pedidos_itens','pedidos_opcoes_grupos','pedidos_opcoes']
  loop
    execute format('drop policy if exists %I on public.%I', t || '_publico_le', t);
    execute format(
      'create policy %I on public.%I for select to anon, authenticated
       using (exists (select 1 from public.pedidos_lojas l
                      where l.id = loja_id and l.ativa = true))',
      t || '_publico_le', t);
    execute format('drop policy if exists %I on public.%I', t || '_dono_tudo', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
       using (public.pedidos_tem_acesso_loja(loja_id))
       with check (public.pedidos_tem_acesso_loja(loja_id))',
      t || '_dono_tudo', t);
  end loop;
end;
$$;

-- pedidos: público INSERE (loja ativa) e não lê nada;
-- dono/admin leem e mudam status dos da própria loja
drop policy if exists pedidos_pedidos_publico_insere on public.pedidos_pedidos;
create policy pedidos_pedidos_publico_insere on public.pedidos_pedidos
  for insert to anon, authenticated
  with check (exists (
    select 1 from public.pedidos_lojas l
    where l.id = loja_id and l.ativa = true));
drop policy if exists pedidos_pedidos_dono_le on public.pedidos_pedidos;
create policy pedidos_pedidos_dono_le on public.pedidos_pedidos
  for select to authenticated using (public.pedidos_tem_acesso_loja(loja_id));
drop policy if exists pedidos_pedidos_dono_altera on public.pedidos_pedidos;
create policy pedidos_pedidos_dono_altera on public.pedidos_pedidos
  for update to authenticated
  using (public.pedidos_tem_acesso_loja(loja_id))
  with check (public.pedidos_tem_acesso_loja(loja_id));
drop policy if exists pedidos_pedidos_admin_apaga on public.pedidos_pedidos;
create policy pedidos_pedidos_admin_apaga on public.pedidos_pedidos
  for delete to authenticated using (public.pedidos_eh_admin());

-- ---------- GRANTs (RLS continua valendo por cima) ----------
grant usage on schema public to anon, authenticated;
grant select on public.pedidos_lojas, public.pedidos_categorias,
  public.pedidos_itens, public.pedidos_opcoes_grupos, public.pedidos_opcoes
  to anon, authenticated;
grant insert, update, delete on public.pedidos_lojas, public.pedidos_categorias,
  public.pedidos_itens, public.pedidos_opcoes_grupos, public.pedidos_opcoes
  to authenticated;
grant select, insert, update, delete on public.pedidos_loja_usuarios to authenticated;
grant insert on public.pedidos_pedidos to anon, authenticated;
grant select, update, delete on public.pedidos_pedidos to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;


-- criar pedido pelo site público devolvendo o número oficial.
-- (INSERT ... RETURNING exigiria permissão de leitura pro anon,
--  e público NÃO pode ler pedidos — por isso a função.)
create or replace function public.pedidos_criar_pedido(p_loja_id uuid, p_pedido jsonb)
returns bigint
language plpgsql security definer set search_path = public
as $$
declare
  v_demo boolean;
  v_id bigint;
begin
  select demo into v_demo from public.pedidos_lojas
   where id = p_loja_id and ativa = true;
  if not found then
    raise exception 'Loja não encontrada ou inativa';
  end if;
  insert into public.pedidos_pedidos
    (loja_id, cliente_nome, cliente_whatsapp, itens, subtotal, taxa, total,
     entrega, endereco, pagamento, troco, observacao, status, demo)
  values (
    p_loja_id,
    coalesce(p_pedido->>'cliente_nome', ''),
    coalesce(p_pedido->>'cliente_whatsapp', ''),
    coalesce(p_pedido->'itens', '[]'::jsonb),
    coalesce((p_pedido->>'subtotal')::numeric, 0),
    coalesce((p_pedido->>'taxa')::numeric, 0),
    coalesce((p_pedido->>'total')::numeric, 0),
    coalesce((p_pedido->>'entrega')::boolean, true),
    coalesce(p_pedido->>'endereco', ''),
    coalesce(p_pedido->>'pagamento', ''),
    coalesce(p_pedido->>'troco', ''),
    coalesce(p_pedido->>'observacao', ''),
    'recebido', v_demo)
  returning id into v_id;
  return v_id;
end;
$$;
grant execute on function public.pedidos_criar_pedido(uuid, jsonb) to anon, authenticated;

-- ---------- bucket de fotos ----------
insert into storage.buckets (id, name, public)
values ('pedidos-fotos', 'pedidos-fotos', true)
on conflict (id) do update set public = true;

drop policy if exists pedidos_fotos_publico_le on storage.objects;
create policy pedidos_fotos_publico_le on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'pedidos-fotos');
-- escrita só de quem tem acesso à loja da pasta (caminho: <slug-da-loja>/foto.jpg)
drop policy if exists pedidos_fotos_dono_escreve on storage.objects;
create policy pedidos_fotos_dono_escreve on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'pedidos-fotos' and (
      public.pedidos_eh_admin() or exists (
        select 1 from public.pedidos_lojas l
        where l.slug = (storage.foldername(name))[1]
          and public.pedidos_tem_acesso_loja(l.id))));
drop policy if exists pedidos_fotos_dono_altera on storage.objects;
create policy pedidos_fotos_dono_altera on storage.objects
  for update to authenticated
  using (
    bucket_id = 'pedidos-fotos' and (
      public.pedidos_eh_admin() or exists (
        select 1 from public.pedidos_lojas l
        where l.slug = (storage.foldername(name))[1]
          and public.pedidos_tem_acesso_loja(l.id))));
drop policy if exists pedidos_fotos_dono_apaga on storage.objects;
create policy pedidos_fotos_dono_apaga on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'pedidos-fotos' and (
      public.pedidos_eh_admin() or exists (
        select 1 from public.pedidos_lojas l
        where l.slug = (storage.foldername(name))[1]
          and public.pedidos_tem_acesso_loja(l.id))));

-- ============================================================
-- OPCIONAL: seed da loja de exemplo (Pizzaria O Carioca)
-- Descomente o bloco abaixo pra já nascer com a loja e o
-- cardápio conferido (20 sabores, 11 bebidas, 4 cervejas).
-- As fotos apontam pra pasta assets/ do site publicado.
-- ============================================================
/*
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
*/

-- ============================================================
-- VÍNCULOS DE USUÁRIO (faça depois de criar os usuários em
-- Authentication → Users no painel do Supabase).
-- Troque os emails e descomente:
--
-- -- Tony como ADMIN (vê e cria todas as lojas):
-- insert into public.pedidos_loja_usuarios (loja_id, user_id, papel)
-- select null, id, 'admin' from auth.users where email = 'tony@exemplo.com'
-- on conflict do nothing;
--
-- -- Dono vinculado só à loja dele:
-- insert into public.pedidos_loja_usuarios (loja_id, user_id, papel)
-- select l.id, u.id, 'dono'
-- from public.pedidos_lojas l, auth.users u
-- where l.slug = 'pizzaria-o-carioca' and u.email = 'dono@exemplo.com'
-- on conflict (loja_id, user_id) do nothing;
-- ============================================================
