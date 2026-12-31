-- Cliente pelo WhatsApp: nome, endereço e últimos pedidos salvos.
-- Rodar UMA vez no SQL Editor do projeto "Cardápios online".
-- Só devolve dados de quem informar o número exato daquela loja.
create or replace function public.pedidos_cliente_por_whatsapp(p_loja_id uuid, p_whatsapp text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_digitos text := regexp_replace(coalesce(p_whatsapp,''), '\D', '', 'g');
  v_resultado jsonb;
begin
  if length(v_digitos) < 10 then
    return null;
  end if;
  select jsonb_build_object(
    'nome', (array_agg(cliente_nome order by id desc))[1],
    'endereco', (array_agg(endereco order by id desc) filter (where endereco <> ''))[1],
    'bairro', (array_agg(bairro order by id desc) filter (where coalesce(bairro,'') <> ''))[1],
    'pedidos', coalesce(jsonb_agg(jsonb_build_object(
      'numero', id,
      'data', created_at,
      'total', total,
      'status', status,
      'itens', itens
    ) order by id desc), '[]'::jsonb)
  )
  into v_resultado
  from (
    select * from public.pedidos_pedidos
    where loja_id = p_loja_id
      and regexp_replace(cliente_whatsapp, '\D', '', 'g') = v_digitos
    order by id desc
    limit 5
  ) ultimos;
  return v_resultado;
end;
$$;
grant execute on function public.pedidos_cliente_por_whatsapp(uuid, text) to anon, authenticated;
