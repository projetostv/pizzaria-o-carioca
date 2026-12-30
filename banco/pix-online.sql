-- ============================================================
-- PIX ONLINE COM SPLIT (Mercado Pago) — fase gateway
-- Rode este arquivo inteiro no SQL Editor do projeto Supabase
-- "Cardápios online". Pode rodar de novo: é idempotente.
--
-- O que ele faz:
--  * pedidos_lojas: pix_online (padrão DESLIGADO) e
--    taxa_servico_pix (padrão R$ 1,00 — o cliente paga a mais
--    no Pix e esse valor vai pro Tony via split).
--  * pedidos_pedidos: taxa_servico, pagamento_status
--    ('aguardando'/'pago'), mp_payment_id e cliente_email.
--  * pedidos_pix_credenciais: token OAuth da loja no Mercado
--    Pago. Tabela PRIVADA: sem política de leitura/escrita,
--    só a Edge Function (service_role) acessa. Token NUNCA
--    vai pro site/GitHub.
--  * pedidos_criar_pedido passa a conferir a taxa no banco:
--    só cobra taxa de serviço se a loja estiver com pix_online
--    ligado E o pagamento for Pix; o total é recalculado aqui.
--
-- Sem rodar este SQL o site continua funcionando igual
-- (Pix manual, sem taxa) — ele só é necessário pra ligar
-- o Pix online. Guia completo: banco/PIX-ONLINE-GUIA.md
-- ============================================================

-- ---------- lojas: liga/desliga + valor da taxa ----------
alter table public.pedidos_lojas
  add column if not exists pix_online boolean not null default false;
alter table public.pedidos_lojas
  add column if not exists taxa_servico_pix numeric(10,2) not null default 1.00;

-- ---------- pedidos: taxa, status do Pix e e-mail ----------
alter table public.pedidos_pedidos
  add column if not exists taxa_servico numeric(10,2) not null default 0;
alter table public.pedidos_pedidos
  add column if not exists pagamento_status text not null default '';
alter table public.pedidos_pedidos
  add column if not exists mp_payment_id text;
alter table public.pedidos_pedidos
  add column if not exists cliente_email text not null default '';

create unique index if not exists pedidos_pedidos_mp_payment_idx
  on public.pedidos_pedidos (mp_payment_id)
  where mp_payment_id is not null;

-- ---------- credenciais do Mercado Pago (privado) ----------
create table if not exists public.pedidos_pix_credenciais (
  loja_id uuid primary key references public.pedidos_lojas(id) on delete cascade,
  mp_user_id text,
  access_token text not null,
  refresh_token text,
  expira_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.pedidos_pix_credenciais enable row level security;
-- nenhuma política = anon/authenticated não leem nem escrevem.
-- Só a Edge Function com service_role (que ignora RLS) acessa.
revoke all on public.pedidos_pix_credenciais from anon, authenticated;

drop trigger if exists pedidos_pix_credenciais_updated_at
  on public.pedidos_pix_credenciais;
create trigger pedidos_pix_credenciais_updated_at
  before update on public.pedidos_pix_credenciais
  for each row execute function public.pedidos_tocar_updated_at();

-- ---------- criar pedido conferindo a taxa de serviço ----------
create or replace function public.pedidos_criar_pedido(p_loja_id uuid, p_pedido jsonb)
returns bigint
language plpgsql security definer set search_path = public
as $$
declare
  v_demo boolean;
  v_pix_online boolean;
  v_taxa_servico_loja numeric(10,2);
  v_subtotal numeric(10,2);
  v_taxa numeric(10,2);
  v_taxa_servico numeric(10,2) := 0;
  v_pagamento_status text := '';
  v_id bigint;
begin
  select demo, pix_online, taxa_servico_pix
    into v_demo, v_pix_online, v_taxa_servico_loja
    from public.pedidos_lojas
   where id = p_loja_id and ativa = true;
  if not found then
    raise exception 'Loja não encontrada ou inativa';
  end if;

  v_subtotal := coalesce((p_pedido->>'subtotal')::numeric, 0);
  v_taxa := coalesce((p_pedido->>'taxa')::numeric, 0);

  -- taxa de serviço só existe no Pix online; valor vem da LOJA
  -- (o site não escolhe quanto cobrar)
  if v_pix_online and coalesce(p_pedido->>'pagamento_id', '') = 'pix' then
    v_taxa_servico := coalesce(v_taxa_servico_loja, 1.00);
    v_pagamento_status := 'aguardando';
  end if;

  insert into public.pedidos_pedidos
    (loja_id, cliente_nome, cliente_whatsapp, cliente_email, itens,
     subtotal, taxa, taxa_servico, total,
     entrega, endereco, pagamento, pagamento_status, troco,
     observacao, status, demo)
  values (
    p_loja_id,
    coalesce(p_pedido->>'cliente_nome', ''),
    coalesce(p_pedido->>'cliente_whatsapp', ''),
    coalesce(p_pedido->>'cliente_email', ''),
    coalesce(p_pedido->'itens', '[]'::jsonb),
    v_subtotal,
    v_taxa,
    v_taxa_servico,
    v_subtotal + v_taxa + v_taxa_servico,
    coalesce((p_pedido->>'entrega')::boolean, true),
    coalesce(p_pedido->>'endereco', ''),
    coalesce(p_pedido->>'pagamento', ''),
    v_pagamento_status,
    coalesce(p_pedido->>'troco', ''),
    coalesce(p_pedido->>'observacao', ''),
    'recebido', v_demo)
  returning id into v_id;
  return v_id;
end;
$$;
grant execute on function public.pedidos_criar_pedido(uuid, jsonb)
  to anon, authenticated;

-- ---------- conferência ----------
select slug, nome, pix_online, taxa_servico_pix
from public.pedidos_lojas
order by nome;
