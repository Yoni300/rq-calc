-- Update 14: «Популярне» in the Base — how many people opened each page of the Base, day by day.
-- Run once in Supabase → SQL Editor (safe to run again: nothing is lost).
--
-- Rules the server keeps:
--   * one person counts once per page per day: the server keeps a sha256 of their address mixed with the day,
--     never the address itself, and forgets even that after two days;
--   * days are Moscow days (the game's own clock); the numbers are kept for 70 days;
--   * players can only add a view and read the totals, nothing else.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.base_views (
  day date not null,
  kind text not null,
  key text not null,
  n int not null default 0,
  primary key (day, kind, key)
);
create table if not exists public.base_view_seen (
  day date not null,
  who text not null,
  kind text not null,
  key text not null,
  primary key (day, who, kind, key)
);
alter table public.base_views enable row level security;
alter table public.base_view_seen enable row level security;
revoke all on public.base_views, public.base_view_seen from anon, authenticated;

create or replace function public.base_today()
returns date language sql stable set search_path = public as $$
  select (now() at time zone 'Europe/Moscow')::date;
$$;

-- a page of the Base was opened
create or replace function public.base_view(p_kind text, p_key text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  v_day date := public.base_today();
  v_h json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  v_ip text := coalesce(v_h ->> 'cf-connecting-ip', v_h ->> 'x-real-ip', split_part(coalesce(v_h ->> 'x-forwarded-for', ''), ',', 1), '');
  v_who text := encode(digest(v_ip || '|' || v_day::text || '|rq-base', 'sha256'), 'hex');
begin
  if p_kind is null or p_kind not in ('monster', 'loc', 'npc', 'quest', 'event', 'recipe', 'res', 'item', 'good', 'card', 'stamp', 'ref', 'loot', 'thing')
     or p_key is null or char_length(p_key) not between 1 and 120 then return; end if;
  insert into public.base_view_seen (day, who, kind, key) values (v_day, v_who, p_kind, p_key) on conflict do nothing;
  if not found then return; end if;
  insert into public.base_views (day, kind, key, n) values (v_day, p_kind, p_key, 1)
    on conflict (day, kind, key) do update set n = public.base_views.n + 1;
  -- now and then: forget the old fingerprints and the old days
  if random() < 0.02 then
    delete from public.base_view_seen where day < v_day - 1;
    delete from public.base_views where day < v_day - 70;
  end if;
end;
$$;

-- the most opened pages from p_from days ago to p_to days ago (0 = today), the most opened first
create or replace function public.base_popular(p_from int, p_to int, p_lim int default 100)
returns table (kind text, key text, n bigint)
language sql stable security definer set search_path = public as $$
  select v.kind, v.key, sum(v.n)::bigint
  from public.base_views v
  where v.day between public.base_today() - least(greatest(p_from, 0), 70) and public.base_today() - least(greatest(p_to, 0), 70)
  group by v.kind, v.key
  order by 3 desc, v.kind, v.key
  limit least(greatest(coalesce(p_lim, 100), 1), 200);
$$;

revoke execute on function public.base_today(), public.base_view(text, text), public.base_popular(int, int, int) from public, anon, authenticated;
grant execute on function public.base_view(text, text), public.base_popular(int, int, int) to anon, authenticated;
