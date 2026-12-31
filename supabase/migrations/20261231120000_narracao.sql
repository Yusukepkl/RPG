-- Conta de narrações por IA por dia (UTC). Só o servidor do narrador (service_role) usa.
-- O jogo só chama a IA com GEMINI_API_KEY e NARRATE_ENABLED=1 no servidor; sem saldo, volta à narração do motor.
create table public.narracao_uso (
  dia text primary key check (dia ~ '^\d{4}-\d{2}-\d{2}$'),
  usadas integer not null default 0 check (usadas >= 0)
);
alter table public.narracao_uso enable row level security;
revoke all on public.narracao_uso from anon, authenticated;
grant select, insert, update on public.narracao_uso to service_role;

-- Uma instrução só: dois pedidos juntos não passam do limite. Sem linha de volta (null) = acabou o dia.
create function public.narracao_tirar(p_dia text, p_limite integer) returns integer
language sql set search_path = '' as $$
  insert into public.narracao_uso as u (dia, usadas)
  select p_dia, 1 where p_limite > 0
  on conflict (dia) do update set usadas = u.usadas + 1 where u.usadas < p_limite
  returning usadas;
$$;

revoke execute on function public.narracao_tirar(text, integer) from public, anon, authenticated;
grant execute on function public.narracao_tirar(text, integer) to service_role;
