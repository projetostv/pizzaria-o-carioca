-- ============================================================
-- TAXA DE ENTREGA POR BAIRRO
-- Rode este arquivo inteiro no SQL Editor do projeto Supabase
-- "Cardápios online". Pode rodar de novo: é idempotente.
--
-- O que ele faz:
--  * pedidos_lojas.bairros_entrega (jsonb): lista de bairros
--    atendidos com a taxa de cada um, ex.:
--    [{"bairro": "São Gerardo", "taxa": 4.00}]
--    Lista vazia = loja cobra a taxa fixa (taxa_entrega).
--  * pedidos_pedidos: bairro escolhido e taxa_a_combinar
--    (true quando o cliente escolheu "Outro bairro").
--  * Pizzaria O Carioca: cadastra SÓ o São Gerardo R$ 4,00
--    (único bairro/taxa confirmado, do pedido real do Tony),
--    sem sobrescrever se a lista já tiver sido editada.
--    Os outros bairros/taxas a casa completa no painel
--    (aba Loja → Taxa de entrega por bairro).
--  * pedidos_criar_pedido passa a conferir a taxa NO BANCO:
--    bairro da lista = taxa da lista; outro bairro = taxa 0
--    marcada "a combinar"; lista vazia = taxa fixa da loja;
--    retirada = sem taxa. Mantém a regra da taxa de serviço
--    do Pix online (banco/pix-online.sql) — por isso também
--    garante aquelas colunas, pra poder rodar em qualquer ordem.
--
-- Sem rodar este SQL o site continua funcionando com a taxa
-- fixa atual (R$ 4,00) — ele só é necessário pra valer a
-- lista de bairros no site publicado e salvar a tabela do
-- painel no banco.
-- ============================================================

-- ---------- lojas: lista de bairros com taxa ----------
alter table public.pedidos_lojas
  add column if not exists bairros_entrega jsonb not null default '[]'::jsonb;

-- ---------- pedidos: bairro + taxa a combinar ----------
alter table public.pedidos_pedidos
  add column if not exists bairro text not null default '';
alter table public.pedidos_pedidos
  add column if not exists taxa_a_combinar boolean not null default false;

-- ---------- colunas do Pix online (garantia p/ qualquer ordem) ----------
alter table public.pedidos_lojas
  add column if not exists pix_online boolean not null default false;
alter table public.pedidos_lojas
  add column if not exists taxa_servico_pix numeric(10,2) not null default 1.00;
alter table public.pedidos_pedidos
  add column if not exists taxa_servico numeric(10,2) not null default 0;
alter table public.pedidos_pedidos
  add column if not exists pagamento_status text not null default '';
alter table public.pedidos_pedidos
  add column if not exists mp_payment_id text;
alter table public.pedidos_pedidos
  add column if not exists cliente_email text not null default '';

-- ---------- Carioca: só o bairro confirmado ----------
update public.pedidos_lojas
   set bairros_entrega = '[{"bairro": "São Gerardo", "taxa": 4.00}]'::jsonb
 where slug = 'pizzaria-o-carioca'
   and (bairros_entrega is null or bairros_entrega = '[]'::jsonb);

-- ---------- criar pedido conferindo taxa por bairro + Pix ----------
create or replace function public.pedidos_criar_pedido(p_loja_id uuid, p_pedido jsonb)
returns bigint
language plpgsql security definer set search_path = public
as $$
declare
  v_demo boolean;
  v_pix_online boolean;
  v_taxa_servico_loja numeric(10,2);
  v_taxa_fixa numeric(10,2);
  v_bairros jsonb;
  v_entrega boolean;
  v_bairro text;
  v_subtotal numeric(10,2);
  v_taxa numeric(10,2) := 0;
  v_taxa_a_combinar boolean := false;
  v_taxa_servico numeric(10,2) := 0;
  v_pagamento_status text := '';
  v_id bigint;
begin
  select demo, pix_online, taxa_servico_pix, taxa_entrega, bairros_entrega
    into v_demo, v_pix_online, v_taxa_servico_loja, v_taxa_fixa, v_bairros
    from public.pedidos_lojas
   where id = p_loja_id and ativa = true;
  if not found then
    raise exception 'Loja não encontrada ou inativa';
  end if;

  v_subtotal := coalesce((p_pedido->>'subtotal')::numeric, 0);
  v_entrega := coalesce((p_pedido->>'entrega')::boolean, true);
  v_bairro := coalesce(p_pedido->>'bairro', '');

  -- taxa de entrega: quem decide é a configuração da LOJA
  if v_entrega then
    if v_bairros is not null and jsonb_typeof(v_bairros) = 'array'
       and jsonb_array_length(v_bairros) > 0 then
      select (elem->>'taxa')::numeric
        into v_taxa
        from jsonb_array_elements(v_bairros) as elem
       where lower(trim(elem->>'bairro')) = lower(trim(v_bairro))
       limit 1;
      if not found then
        -- bairro fora da lista: taxa a combinar com a loja
        v_taxa := 0;
        v_taxa_a_combinar := true;
      end if;
    else
      v_taxa := coalesce(v_taxa_fixa, 0);
    end if;
  end if;

  -- taxa de serviço só existe no Pix online; valor vem da LOJA
  if v_pix_online and coalesce(p_pedido->>'pagamento_id', '') = 'pix' then
    v_taxa_servico := coalesce(v_taxa_servico_loja, 1.00);
    v_pagamento_status := 'aguardando';
  end if;

  insert into public.pedidos_pedidos
    (loja_id, cliente_nome, cliente_whatsapp, cliente_email, itens,
     subtotal, taxa, taxa_servico, total,
     entrega, endereco, bairro, taxa_a_combinar,
     pagamento, pagamento_status, troco,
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
    v_entrega,
    coalesce(p_pedido->>'endereco', ''),
    case when v_entrega then v_bairro else '' end,
    v_taxa_a_combinar,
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
select slug, nome, taxa_entrega, bairros_entrega
from public.pedidos_lojas
order by nome;
