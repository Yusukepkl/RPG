-- Conta de imagens novas por mês e pasta das prontas. Só o servidor de imagens (service_role) usa.
create table public.imagens_uso (
  mes text primary key check (mes ~ '^\d{4}-\d{2}$'),
  usadas integer not null default 0 check (usadas >= 0)
);
alter table public.imagens_uso enable row level security;
revoke all on public.imagens_uso from anon, authenticated;
grant select, insert, update on public.imagens_uso to service_role;

create function public.imagens_usadas(p_mes text) returns integer
language sql stable set search_path = '' as $$
  select coalesce((select usadas from public.imagens_uso where mes = p_mes), 0);
$$;

-- Uma instrução só: dois pedidos juntos não passam do limite. Sem linha de volta (null) = acabou.
create function public.imagem_tirar(p_mes text, p_limite integer) returns integer
language sql set search_path = '' as $$
  insert into public.imagens_uso as u (mes, usadas)
  select p_mes, 1 where p_limite > 0
  on conflict (mes) do update set usadas = u.usadas + 1 where u.usadas < p_limite
  returning usadas;
$$;

create function public.imagem_devolver(p_mes text) returns void
language sql set search_path = '' as $$
  update public.imagens_uso set usadas = usadas - 1 where mes = p_mes and usadas > 0;
$$;

revoke execute on function public.imagens_usadas(text), public.imagem_tirar(text, integer), public.imagem_devolver(text) from public, anon, authenticated;
grant execute on function public.imagens_usadas(text), public.imagem_tirar(text, integer), public.imagem_devolver(text) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ilustracoes', 'ilustracoes', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);
