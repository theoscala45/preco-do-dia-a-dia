-- Preço Aberto: contagem anônima de uso e mensagens do Contato (página de estatísticas, pedido do Theo em 10/12/2026).
--
-- Como usar: no Supabase, abra SQL Editor, cole este arquivo inteiro e clique em Run. Pode rodar de novo sem estragar nada.
--
-- Quem pode o quê:
--  * Qualquer visitante (chave pública "anon") só ACRESCENTA: um evento de uso ou uma mensagem. Não lê, não muda, não apaga.
--  * Só o dono (a conta do Theo, listada na tabela "dono") lê os números e as mensagens, marca como respondida e apaga.
-- Os eventos não têm nome, e-mail nem endereço IP: só um código aleatório por navegador, guardado no próprio navegador.
-- Tudo com mais de 12 meses é apagado por limpar_antigos(), que a página de estatísticas chama quando o Theo entra.

create extension if not exists pgcrypto;

-- ---------- quem é o dono
create table if not exists public.dono (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.dono enable row level security;
revoke all on public.dono from anon, authenticated;

create or replace function public.sou_dono() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.dono where user_id = auth.uid());
$$;
revoke all on function public.sou_dono() from public;
grant execute on function public.sou_dono() to anon, authenticated;

-- ---------- eventos de uso
create table if not exists public.eventos (
  id          bigint      generated always as identity primary key,
  criado      timestamptz not null default now(),
  visitante   uuid        not null,
  evento      text        not null check (evento ~ '^[a-z_]{2,30}$'),
  pagina      text        check (char_length(pagina) <= 40),
  aparelho    text        check (aparelho in ('celular', 'computador')),
  origem      text        check (char_length(origem) <= 60),
  props       jsonb       not null default '{}'::jsonb check (pg_column_size(props) <= 600)
);
create index if not exists eventos_criado on public.eventos (criado);
create index if not exists eventos_visitante on public.eventos (visitante, criado);

alter table public.eventos enable row level security;
revoke all on public.eventos from anon, authenticated;
grant insert (visitante, evento, pagina, aparelho, origem, props) on public.eventos to anon, authenticated;
grant select, delete on public.eventos to authenticated;

drop policy if exists "visitante acrescenta" on public.eventos;
create policy "visitante acrescenta" on public.eventos for insert to anon, authenticated with check (true);
drop policy if exists "dono le" on public.eventos;
create policy "dono le" on public.eventos for select to authenticated using (public.sou_dono());
drop policy if exists "dono apaga" on public.eventos;
create policy "dono apaga" on public.eventos for delete to authenticated using (public.sou_dono());

-- ---------- mensagens do Contato
create table if not exists public.mensagens (
  id            uuid        primary key default gen_random_uuid(),
  criado        timestamptz not null default now(),
  email         text        not null check (char_length(email) between 3 and 254),
  mensagem      text        not null check (char_length(mensagem) between 1 and 4000),
  status        text        not null default 'nova' check (status in ('nova', 'respondida')),
  respondida_em timestamptz
);
create index if not exists mensagens_criado on public.mensagens (criado desc);

alter table public.mensagens enable row level security;
revoke all on public.mensagens from anon, authenticated;
grant insert (email, mensagem) on public.mensagens to anon, authenticated;
grant select, delete on public.mensagens to authenticated;
grant update (status, respondida_em) on public.mensagens to authenticated;

drop policy if exists "visitante escreve" on public.mensagens;
create policy "visitante escreve" on public.mensagens for insert to anon, authenticated with check (status = 'nova' and respondida_em is null);
drop policy if exists "dono le" on public.mensagens;
create policy "dono le" on public.mensagens for select to authenticated using (public.sou_dono());
drop policy if exists "dono muda" on public.mensagens;
create policy "dono muda" on public.mensagens for update to authenticated using (public.sou_dono()) with check (public.sou_dono());
drop policy if exists "dono apaga" on public.mensagens;
create policy "dono apaga" on public.mensagens for delete to authenticated using (public.sou_dono());

-- ---------- tudo o que a página mostra para um período (dias contados no horário de São Paulo)
create or replace function public.resumo(p_desde timestamptz, p_ate timestamptz default now())
returns jsonb
language plpgsql stable security invoker set search_path = public as $$
declare r jsonb;
begin
  if not public.sou_dono() then raise exception 'só o dono vê os números'; end if;
  with ev as (
    select *, (criado at time zone 'America/Sao_Paulo')::date as dia
    from eventos where criado >= p_desde and criado < p_ate
  ),
  primeira as (select visitante, min(criado) as quando from eventos group by visitante),
  dias_por as (select visitante, count(distinct dia) as dias from ev group by visitante),
  semana as (   -- quem chegou há pelo menos 7 dias: voltou em até 7 dias depois da primeira visita?
    select p.visitante,
           exists (select 1 from eventos e where e.visitante = p.visitante
                   and (e.criado at time zone 'America/Sao_Paulo')::date > (p.quando at time zone 'America/Sao_Paulo')::date
                   and e.criado <= p.quando + interval '7 days') as voltou
    from primeira p where p.quando >= p_desde and p.quando < p_ate and p.quando <= now() - interval '7 days'
  )
  select jsonb_build_object(
    'visitantes',  (select count(distinct visitante) from ev),
    'novos',       (select count(*) from primeira where quando >= p_desde and quando < p_ate),
    'voltaram',    (select count(*) from dias_por where dias > 1),
    'semanaBase',  (select count(*) from semana),
    'semanaVoltou',(select count(*) from semana where voltou),
    'paginas',     (select count(*) from ev where evento = 'pagina'),
    'aparelhos',   (select coalesce(jsonb_object_agg(a, n), '{}') from (select coalesce(aparelho, '?') a, count(distinct visitante) n from ev group by 1) x),
    'porDia',      (select coalesce(jsonb_agg(jsonb_build_object('dia', dia, 'v', n) order by dia), '[]') from (select dia, count(distinct visitante) n from ev group by dia) x),
    'eventos',     (select coalesce(jsonb_object_agg(evento, jsonb_build_object('n', n, 'pessoas', p)), '{}') from (select evento, count(*) n, count(distinct visitante) p from ev group by evento) x),
    'porPagina',   (select coalesce(jsonb_agg(jsonb_build_object('k', pagina, 'n', n) order by n desc), '[]') from (select pagina, count(*) n from ev where evento = 'pagina' group by pagina order by 2 desc limit 15) x),
    'origens',     (select coalesce(jsonb_agg(jsonb_build_object('k', origem, 'n', n) order by n desc), '[]') from (select origem, count(distinct visitante) n from ev where origem is not null group by origem order by 2 desc limit 10) x),
    'bairros',     (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]') from (select props->>'ponto' k, count(*) n from ev where evento = 'cep' and props ? 'ponto' group by 1 order by 2 desc limit 25) x),
    'produtos',    (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]') from (select props->>'produto' k, count(*) n from ev where evento in ('item', 'produto') and props ? 'produto' group by 1 order by 2 desc limit 15) x),
    'redes',       (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]') from (select props->>'rede' k, count(distinct visitante) n from ev where evento = 'estrela' and props ? 'rede' group by 1 order by 2 desc limit 12) x)
  ) into r;
  return r;
end $$;
revoke all on function public.resumo(timestamptz, timestamptz) from public, anon;
grant execute on function public.resumo(timestamptz, timestamptz) to authenticated;

-- ---------- apaga o que tem mais de 12 meses (como diz a página de Privacidade)
create or replace function public.limpar_antigos() returns void
language plpgsql security invoker set search_path = public as $$
begin
  if not public.sou_dono() then return; end if;
  delete from eventos where criado < now() - interval '12 months';
  delete from mensagens where criado < now() - interval '12 months';
end $$;
revoke all on function public.limpar_antigos() from public, anon;
grant execute on function public.limpar_antigos() to authenticated;

-- ---------- depois de criar a sua conta em Authentication > Users, rode a linha abaixo trocando pelo seu e-mail:
-- insert into public.dono (user_id) select id from auth.users where email = 'SEU-EMAIL-AQUI' on conflict do nothing;
