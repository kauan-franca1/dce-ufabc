-- DCE UFABC · caixa de sugestões. Rodar uma vez no SQL Editor do Supabase de um projeto só do DCE.

-- ===== schema.sql =====
-- Caixa de sugestões · DCE UFABC
-- Rode este arquivo uma vez no SQL Editor do Supabase.
-- Tudo fica fechado ao público (RLS sem políticas); só a API da Vercel, com a chave de serviço, acessa.

create table if not exists public.dce_ideias (
  id      text primary key,
  texto   text not null check (char_length(texto) between 10 and 280),
  campus  text not null default 'ambos' check (campus in ('ambos','sa','sbc')),
  criada  timestamptz not null default now(),
  status  text not null default 'pendente' check (status in ('pendente','aprovada'))
);

create table if not exists public.dce_curtidas (
  ideia_id text not null references public.dce_ideias(id) on delete cascade,
  cliente  text not null,
  criada   timestamptz not null default now(),
  primary key (ideia_id, cliente)
);

create table if not exists public.dce_limites (
  chave  text primary key,
  n      integer not null,
  expira timestamptz not null
);

alter table public.dce_ideias   enable row level security;
alter table public.dce_curtidas enable row level security;
alter table public.dce_limites  enable row level security;

-- lista ideias de um status com o total de curtidas
create or replace function public.dce_listar(p_status text)
returns table (id text, texto text, campus text, criada timestamptz, curtidas bigint)
language sql stable set search_path = public as $$
  select i.id, i.texto, i.campus, i.criada, count(c.cliente)
  from dce_ideias i left join dce_curtidas c on c.ideia_id = i.id
  where i.status = p_status
  group by i.id;
$$;

-- curte/descurte (1 por cliente); devolve o total, ou -1 se a ideia não está publicada
create or replace function public.dce_curtir(p_id text, p_cliente text, p_curtir boolean)
returns integer language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from dce_ideias where id = p_id and status = 'aprovada') then return -1; end if;
  if p_curtir then
    insert into dce_curtidas (ideia_id, cliente) values (p_id, p_cliente) on conflict do nothing;
  else
    delete from dce_curtidas where ideia_id = p_id and cliente = p_cliente;
  end if;
  return (select count(*) from dce_curtidas where ideia_id = p_id);
end $$;

-- conta tentativas numa janela; devolve true se passou do limite
create or replace function public.dce_limite(p_chave text, p_max integer, p_segundos integer)
returns boolean language plpgsql set search_path = public as $$
declare v integer;
begin
  delete from dce_limites where expira < now() - interval '1 day';
  insert into dce_limites (chave, n, expira) values (p_chave, 1, now() + make_interval(secs => p_segundos))
  on conflict (chave) do update set
    n      = case when dce_limites.expira < now() then 1 else dce_limites.n + 1 end,
    expira = case when dce_limites.expira < now() then now() + make_interval(secs => p_segundos) else dce_limites.expira end
  returning n into v;
  return v > p_max;
end $$;

-- moderação: 'aprovar' | 'recusar' | 'remover'; devolve true se fez algo
create or replace function public.dce_moderar(p_id text, p_acao text)
returns boolean language plpgsql set search_path = public as $$
begin
  if p_acao = 'aprovar' then update dce_ideias set status = 'aprovada' where id = p_id and status = 'pendente';
  elsif p_acao = 'recusar' then delete from dce_ideias where id = p_id and status = 'pendente';
  elsif p_acao = 'remover' then delete from dce_ideias where id = p_id and status = 'aprovada';
  else return false; end if;
  return found;
end $$;

-- só a chave de serviço (usada pela API) pode chamar as funções
revoke all on function public.dce_listar(text)                  from public, anon, authenticated;
revoke all on function public.dce_curtir(text, text, boolean)   from public, anon, authenticated;
revoke all on function public.dce_limite(text, integer, integer) from public, anon, authenticated;
revoke all on function public.dce_moderar(text, text)           from public, anon, authenticated;
grant execute on function public.dce_listar(text)                  to service_role;
grant execute on function public.dce_curtir(text, text, boolean)   to service_role;
grant execute on function public.dce_limite(text, integer, integer) to service_role;
grant execute on function public.dce_moderar(text, text)           to service_role;


-- ===== 002-seguranca.sql =====
-- Migração 002 · ajustes de segurança (rodar uma vez no SQL Editor, depois do schema.sql)

-- 1) curtidas guardam o código (irreversível) da conexão, para limitar por rede e por ideia
alter table public.dce_curtidas add column if not exists conexao text not null default '';
create index if not exists dce_curtidas_conexao on public.dce_curtidas (ideia_id, conexao);

-- (a versão antiga de dce_curtir com 3 parâmetros é removida no 003, depois que o site novo estiver no ar)

-- devolve o total; -1 = ideia não publicada; -2 = esta rede já curtiu o máximo desta ideia
create or replace function public.dce_curtir(p_id text, p_cliente text, p_conexao text, p_curtir boolean, p_max_rede integer)
returns integer language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from dce_ideias where id = p_id and status = 'aprovada') then return -1; end if;
  if p_curtir then
    if not exists (select 1 from dce_curtidas where ideia_id = p_id and cliente = p_cliente)
       and (select count(*) from dce_curtidas where ideia_id = p_id and conexao = p_conexao) >= p_max_rede then
      return -2;
    end if;
    insert into dce_curtidas (ideia_id, cliente, conexao) values (p_id, p_cliente, p_conexao) on conflict do nothing;
  else
    delete from dce_curtidas where ideia_id = p_id and cliente = p_cliente;
  end if;
  return (select count(*) from dce_curtidas where ideia_id = p_id);
end $$;

-- 2) painel: espera progressiva por conexão depois de 5 senhas erradas (15 s, 30 s, 60 s… até 5 min)
-- devolve quantos segundos a conexão ainda precisa esperar (0 = pode tentar)
create or replace function public.dce_admin_espera(p_conexao text)
returns integer language sql stable set search_path = public as $$
  select coalesce((select greatest(0, ceil(extract(epoch from (expira - now()))))::integer
                   from dce_limites where chave = 'admin-espera:' || p_conexao and expira > now()), 0);
$$;

-- registra uma tentativa; se errou, devolve a espera aplicada a partir de agora
create or replace function public.dce_admin_tentativa(p_conexao text, p_ok boolean)
returns integer language plpgsql set search_path = public as $$
declare v_n integer; espera integer := 0;
begin
  if p_ok then
    delete from dce_limites where chave in ('admin-falhas:' || p_conexao, 'admin-espera:' || p_conexao);
    return 0;
  end if;
  insert into dce_limites (chave, n, expira) values ('admin-falhas:' || p_conexao, 1, now() + interval '1 day')
  on conflict (chave) do update set
    n = case when dce_limites.expira < now() then 1 else dce_limites.n + 1 end,
    expira = case when dce_limites.expira < now() then now() + interval '1 day' else dce_limites.expira end
  returning dce_limites.n into v_n;
  if v_n > 5 then
    espera := least(15 * power(2, v_n - 6), 300)::integer;
    insert into dce_limites (chave, n, expira) values ('admin-espera:' || p_conexao, 1, now() + make_interval(secs => espera))
    on conflict (chave) do update set expira = excluded.expira;
  end if;
  return espera;
end $$;

revoke all on function public.dce_curtir(text, text, text, boolean, integer) from public, anon, authenticated;
revoke all on function public.dce_admin_espera(text)                         from public, anon, authenticated;
revoke all on function public.dce_admin_tentativa(text, boolean)             from public, anon, authenticated;
grant execute on function public.dce_curtir(text, text, text, boolean, integer) to service_role;
grant execute on function public.dce_admin_espera(text)                         to service_role;
grant execute on function public.dce_admin_tentativa(text, boolean)             to service_role;


-- ===== 003-limpeza.sql =====
-- Migração 003 · rodar DEPOIS de publicar o site com a API nova
-- remove a versão antiga de dce_curtir (sem limite por rede)
drop function if exists public.dce_curtir(text, text, boolean);


-- ===== 004-reforco.sql =====
-- O público não tem nenhuma permissão nas tabelas (além do RLS sem políticas), e a limpeza dos limites usa índice
revoke all on table public.dce_ideias, public.dce_curtidas, public.dce_limites from anon, authenticated;
create index if not exists dce_limites_expira on public.dce_limites (expira);
