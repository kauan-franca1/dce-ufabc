-- DCE UFABC · agenda do site. Rodar no SQL Editor do Supabase depois do schema.sql.
-- Eventos públicos (assembleias, cultura, acolhimento, prazos). Só o servidor (service_role) lê e escreve;
-- a gestão cria, edita, duplica e apaga pelo painel (no endereço secreto), com a mesma senha.
create table if not exists public.dce_eventos (
  id          text primary key,
  titulo      text not null check (char_length(titulo) between 3 and 90),
  data        date not null,
  inicio      time,
  fim         time,
  campus      text not null default 'ambos' check (campus in ('sa','sbc','ambos','online')),
  local       text check (local is null or char_length(local) <= 120),
  tipo        text not null default 'outro' check (tipo in ('assembleia','cultura','acolhimento','prazo','outro')),
  descricao   text check (descricao is null or char_length(descricao) <= 300),
  link        text check (link is null or (char_length(link) <= 300 and link ~ '^https?://')),
  criada      timestamptz not null default now(),
  atualizada  timestamptz not null default now()
);
create index if not exists dce_eventos_data on public.dce_eventos (data);
alter table public.dce_eventos enable row level security;   -- sem políticas: o público não lê nem escreve direto

create or replace function public.dce_ev_listar(p_desde date)
returns table (id text, titulo text, data date, inicio time, fim time, campus text, local text, tipo text, descricao text, link text)
language sql stable set search_path = public as $$
  select e.id, e.titulo, e.data, e.inicio, e.fim, e.campus, e.local, e.tipo, e.descricao, e.link
  from dce_eventos e
  where p_desde is null or e.data >= p_desde
  order by e.data, e.inicio nulls first, e.titulo
  limit 2000;
$$;

create or replace function public.dce_ev_salvar(p_id text, p_titulo text, p_data date, p_inicio time, p_fim time,
  p_campus text, p_local text, p_tipo text, p_descricao text, p_link text)
returns boolean language plpgsql set search_path = public as $$
begin
  insert into dce_eventos (id, titulo, data, inicio, fim, campus, local, tipo, descricao, link)
  values (p_id, p_titulo, p_data, p_inicio, p_fim, p_campus, nullif(p_local, ''), p_tipo, nullif(p_descricao, ''), nullif(p_link, ''))
  on conflict (id) do update set titulo = excluded.titulo, data = excluded.data, inicio = excluded.inicio, fim = excluded.fim,
    campus = excluded.campus, local = excluded.local, tipo = excluded.tipo, descricao = excluded.descricao, link = excluded.link,
    atualizada = now();
  return true;
end $$;

create or replace function public.dce_ev_apagar(p_id text)
returns boolean language plpgsql set search_path = public as $$
begin
  delete from dce_eventos where id = p_id;
  return found;
end $$;

revoke all on table public.dce_eventos from anon, authenticated;
revoke all on function public.dce_ev_listar(date) from public, anon, authenticated;
revoke all on function public.dce_ev_salvar(text, text, date, time, time, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.dce_ev_apagar(text) from public, anon, authenticated;
grant execute on function public.dce_ev_listar(date) to service_role;
grant execute on function public.dce_ev_salvar(text, text, date, time, time, text, text, text, text, text) to service_role;
grant execute on function public.dce_ev_apagar(text) to service_role;
