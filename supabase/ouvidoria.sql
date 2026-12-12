-- DCE UFABC · ouvidoria interna anônima. Rodar no SQL Editor do Supabase depois do schema.sql.
-- Relatos de dificuldades e denúncias. Ninguém é identificado: não há nome, e-mail nem IP.
-- Só o servidor (service_role) lê e escreve; o público não acessa a tabela.
create table if not exists public.dce_ouvidoria (
  id          text primary key,
  protocolo   text not null unique,                       -- código aleatório que só quem relatou recebe
  tipo        text not null check (tipo in ('dificuldade','denuncia','outro')),
  texto       text not null check (char_length(texto) between 10 and 2000),
  campus      text not null default 'ambos' check (campus in ('ambos','sa','sbc')),
  contato     text check (contato is null or char_length(contato) <= 120),   -- opcional, só se a pessoa quiser retorno
  status      text not null default 'recebida' check (status in ('recebida','analise','resolvida')),
  resposta    text check (resposta is null or char_length(resposta) <= 1000),
  criada      timestamptz not null default now(),
  atualizada  timestamptz not null default now()
);
alter table public.dce_ouvidoria enable row level security;   -- sem políticas: o público não lê nem escreve direto

create or replace function public.dce_ouv_listar()
returns setof public.dce_ouvidoria language sql stable set search_path = public as $$
  select * from dce_ouvidoria order by (status = 'resolvida'), criada desc;
$$;

create or replace function public.dce_ouv_atualizar(p_id text, p_status text, p_resposta text)
returns boolean language plpgsql set search_path = public as $$
begin
  update dce_ouvidoria set status = p_status, resposta = nullif(p_resposta, ''), atualizada = now() where id = p_id;
  return found;
end $$;

create or replace function public.dce_ouv_apagar(p_id text)
returns boolean language plpgsql set search_path = public as $$
begin
  delete from dce_ouvidoria where id = p_id;
  return found;
end $$;

create or replace function public.dce_ouv_consultar(p_protocolo text)
returns table (tipo text, status text, resposta text, criada timestamptz, atualizada timestamptz)
language sql stable set search_path = public as $$
  select o.tipo, o.status, o.resposta, o.criada, o.atualizada from dce_ouvidoria o where o.protocolo = p_protocolo;
$$;

revoke all on table public.dce_ouvidoria from anon, authenticated;
revoke all on function public.dce_ouv_listar()                    from public, anon, authenticated;
revoke all on function public.dce_ouv_atualizar(text, text, text)  from public, anon, authenticated;
revoke all on function public.dce_ouv_apagar(text)                 from public, anon, authenticated;
revoke all on function public.dce_ouv_consultar(text)              from public, anon, authenticated;
grant execute on function public.dce_ouv_listar()                  to service_role;
grant execute on function public.dce_ouv_atualizar(text, text, text) to service_role;
grant execute on function public.dce_ouv_apagar(text)               to service_role;
grant execute on function public.dce_ouv_consultar(text)            to service_role;
