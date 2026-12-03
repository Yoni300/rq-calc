-- Update 15: «🎁 Розыгрыш» — giveaways on the site for the Royal Quest creator programme.
-- Run once in Supabase → SQL Editor (safe to run again: nothing is lost).
-- Before that: Authentication → Sign In / Providers → Discord on (client ID + secret of a Discord app whose OAuth2 redirect is
-- https://<project>.supabase.co/auth/v1/callback), and Authentication → URL Configuration: Site URL https://rqcalc.com,
-- Redirect URLs https://rqcalc.com/** (see server/README-uk.md).
--
-- What you run in the SQL Editor (players cannot call these):
--   select * from giveaway_new('3 × 500 реалов', 500, 3, '2026-12-07 00:00+03', '2026-12-13 20:00+03');
--        a new giveaway; it shows the drand round that will pick the winners (fixed now, published 2 minutes after the end)
--   select * from giveaway_admin_list(1);     every entry with the Discord account behind it (to reach the winners)
--   select giveaway_kick(1, 'Ник', 'fenix');  takes an entry out (only while the giveaway is open)
--   select giveaway_edit(1, p_title => '…', p_ends => '…');   fix a typo or a date before the end
--
-- Rules the server keeps:
--   * one Discord account — one entry; a Discord account younger than min_days (30 by default) cannot take part;
--   * a nick can be in a giveaway once per server; nick and server can be changed until the end;
--   * +1 chance for every Moscow day (the game's clock) the player presses «Получить шанс» while it runs; joining is day one;
--   * at the end the list is frozen: nobody can join, change or be removed, and its sha256 is kept with the time it was taken;
--   * the winners are not picked here: every browser picks them from the frozen list and the drand round fixed at the start
--     (app/giveaway.js, «Как проверить»), so anyone gets the same winners and nobody — not even the owner — could know them before.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.giveaways (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 2 and 80),
  prize_each int not null check (prize_each > 0),
  winners int not null check (winners between 1 and 50),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  drand_round bigint not null,
  min_days int not null default 30,
  list_hash text,
  frozen_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create table if not exists public.giveaway_entries (
  id bigint generated always as identity primary key,
  giveaway_id bigint not null references public.giveaways (id) on delete cascade,
  user_id uuid not null,
  discord_id text not null,
  discord_name text,
  nick text not null check (char_length(nick) between 2 and 24),
  server text not null check (server in ('fenix', 'helios')),
  created_at timestamptz not null default now(),
  unique (giveaway_id, user_id),
  unique (giveaway_id, discord_id)
);
create unique index if not exists giveaway_entries_nick on public.giveaway_entries (giveaway_id, server, lower(nick));
create table if not exists public.giveaway_days (
  entry_id bigint not null references public.giveaway_entries (id) on delete cascade,
  day date not null,
  primary key (entry_id, day)
);
alter table public.giveaways enable row level security;
alter table public.giveaway_entries enable row level security;
alter table public.giveaway_days enable row level security;
revoke all on public.giveaways, public.giveaway_entries, public.giveaway_days from anon, authenticated;

-- drand quicknet (https://drand.love): a public random number every 3 seconds since its genesis; nobody knows one before its time
create or replace function public.gw_round_at(p_at timestamptz)
returns bigint language sql immutable as $$
  select (ceil((extract(epoch from p_at) - 1692803367) / 3))::bigint + 1;
$$;
create or replace function public.gw_day()
returns date language sql stable as $$ select (now() at time zone 'Europe/Moscow')::date; $$;

-- the frozen list, the way app/giveaway.js hashes it: «no;nick;server;chances» lines in the order people joined
create or replace function public.gw_list(p_id bigint)
returns table (no int, nick text, server text, chances int) language sql stable security definer set search_path = public as $$
  select (row_number() over (order by e.id))::int, e.nick, e.server, greatest(1, (select count(*) from public.giveaway_days d where d.entry_id = e.id))::int
  from public.giveaway_entries e where e.giveaway_id = p_id order by e.id;
$$;
create or replace function public.gw_freeze(p_id bigint)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v text;
begin
  if exists (select 1 from public.giveaways where id = p_id and list_hash is null and now() >= ends_at) then
    select coalesce(string_agg(l.no || ';' || l.nick || ';' || l.server || ';' || l.chances, E'\n' order by l.no), '') into v from public.gw_list(p_id) l;
    update public.giveaways set list_hash = encode(digest(v, 'sha256'), 'hex'), frozen_at = now() where id = p_id and list_hash is null;
  end if;
end $$;

-- the signed-in player's Discord account (Supabase Auth, provider discord)
create or replace function public.gw_discord(out o_id text, out o_name text)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'gw: login'; end if;
  select coalesce(i.provider_id, i.identity_data ->> 'provider_id', i.identity_data ->> 'sub'),
         coalesce(i.identity_data -> 'custom_claims' ->> 'global_name', i.identity_data ->> 'full_name', i.identity_data ->> 'name')
    into o_id, o_name
  from auth.identities i where i.user_id = auth.uid() and i.provider = 'discord' limit 1;
  if o_id is null or o_id !~ '^\d{5,25}$' then raise exception 'gw: nodiscord'; end if;
end $$;

-- ---------- what the page reads ----------
-- the giveaway to show: the given one, or the newest that has started (or starts within a week)
create or replace function public.giveaway_current(p_id bigint default null)
returns json language plpgsql security definer set search_path = public as $$
declare g public.giveaways; v_n int; v_c int;
begin
  select * into g from public.giveaways
  where (p_id is null and starts_at <= now() + interval '7 days') or id = p_id
  -- the one that is open now, else the next one, else the last one that ended
  order by case when now() >= starts_at and now() < ends_at then 0 when starts_at > now() then 1 else 2 end, starts_at desc limit 1;
  if g.id is null then return null; end if;
  perform public.gw_freeze(g.id);
  select * into g from public.giveaways where id = g.id;
  select count(*), coalesce(sum(chances), 0) into v_n, v_c from public.gw_list(g.id);
  return json_build_object(
    'id', g.id, 'title', g.title, 'prize_each', g.prize_each, 'winners', g.winners,
    'starts_at', g.starts_at, 'ends_at', g.ends_at, 'round', g.drand_round, 'min_days', g.min_days,
    'list_hash', g.list_hash, 'frozen_at', g.frozen_at, 'now', now(), 'entries', v_n, 'chances', v_c,
    'recent', (select coalesce(json_agg(r order by r.at desc), '[]') from (
        select e.nick, e.server, e.created_at as at from public.giveaway_entries e
        where e.giveaway_id = g.id and now() < g.ends_at order by e.id desc limit 6) r),
    'past', (select coalesce(json_agg(p order by p.ends_at desc), '[]') from (
        select x.id, x.title, x.starts_at, x.ends_at, (select count(*) from public.giveaway_entries e where e.giveaway_id = x.id) as entries
        from public.giveaways x where x.id <> g.id and x.ends_at <= now() order by x.ends_at desc limit 10) p));
end $$;

-- the frozen list itself (only after the end): what the winners are picked from and anyone can check
create or replace function public.giveaway_list(p_id bigint)
returns table (no int, nick text, server text, chances int) language plpgsql security definer set search_path = public as $$
begin
  perform public.gw_freeze(p_id);
  if not exists (select 1 from public.giveaways where id = p_id and list_hash is not null) then raise exception 'gw: open'; end if;
  return query select * from public.gw_list(p_id);
end $$;

-- the signed-in player's own entry
create or replace function public.giveaway_me(p_id bigint)
returns json language plpgsql security definer set search_path = public as $$
declare d record; e public.giveaway_entries; g public.giveaways; v_age int;
begin
  select * into d from public.gw_discord();
  select * into g from public.giveaways where id = p_id;
  if g.id is null then raise exception 'gw: none'; end if;
  v_age := floor((extract(epoch from now()) * 1000 - (floor(d.o_id::numeric / 4194304) + 1420070400000)) / 86400000);
  select * into e from public.giveaway_entries where giveaway_id = p_id and user_id = auth.uid();
  return json_build_object('discord', d.o_name, 'age_days', v_age, 'age_ok', v_age >= g.min_days, 'entered', e.id is not null,
    'no', (select count(*) from public.giveaway_entries x where x.giveaway_id = p_id and x.id <= e.id and e.id is not null),
    'nick', e.nick, 'server', e.server,
    'days', (select coalesce(json_agg(day order by day), '[]') from public.giveaway_days where entry_id = e.id),
    'today', public.gw_day());
end $$;

-- take part, or change one's nick and server
create or replace function public.giveaway_join(p_id bigint, p_nick text, p_server text)
returns json language plpgsql security definer set search_path = public as $$
declare d record; g public.giveaways; v_nick text := btrim(regexp_replace(coalesce(p_nick, ''), '\s+', ' ', 'g')); v_age int; v_entry bigint;
begin
  select * into d from public.gw_discord();
  select * into g from public.giveaways where id = p_id;
  if g.id is null then raise exception 'gw: none'; end if;
  if now() < g.starts_at or now() >= g.ends_at then raise exception 'gw: closed'; end if;
  v_age := floor((extract(epoch from now()) * 1000 - (floor(d.o_id::numeric / 4194304) + 1420070400000)) / 86400000);
  if v_age < g.min_days then raise exception 'gw: young'; end if;
  if v_nick !~ '^[0-9A-Za-zА-Яа-яЁёІіЇїЄєҐґ _-]{2,24}$' then raise exception 'gw: nick'; end if;
  if p_server not in ('fenix', 'helios') then raise exception 'gw: server'; end if;
  if exists (select 1 from public.giveaway_entries where giveaway_id = p_id and server = p_server and lower(nick) = lower(v_nick) and user_id <> auth.uid()) then
    raise exception 'gw: taken';
  end if;
  insert into public.giveaway_entries (giveaway_id, user_id, discord_id, discord_name, nick, server)
  values (p_id, auth.uid(), d.o_id, d.o_name, v_nick, p_server)
  on conflict (giveaway_id, user_id) do update set nick = excluded.nick, server = excluded.server, discord_name = excluded.discord_name
  returning id into v_entry;
  insert into public.giveaway_days (entry_id, day) values (v_entry, public.gw_day()) on conflict do nothing;
  return public.giveaway_me(p_id);
end $$;

-- +1 chance for today (Moscow day)
create or replace function public.giveaway_daily(p_id bigint)
returns json language plpgsql security definer set search_path = public as $$
declare g public.giveaways; v_entry bigint;
begin
  perform public.gw_discord();
  select * into g from public.giveaways where id = p_id;
  if g.id is null then raise exception 'gw: none'; end if;
  if now() < g.starts_at or now() >= g.ends_at then raise exception 'gw: closed'; end if;
  select id into v_entry from public.giveaway_entries where giveaway_id = p_id and user_id = auth.uid();
  if v_entry is null then raise exception 'gw: notin'; end if;
  insert into public.giveaway_days (entry_id, day) values (v_entry, public.gw_day()) on conflict do nothing;
  return public.giveaway_me(p_id);
end $$;

-- ---------- for the owner, in the SQL Editor ----------
create or replace function public.giveaway_new(p_title text, p_prize_each int, p_winners int, p_starts timestamptz, p_ends timestamptz, p_min_days int default 30)
returns table (id bigint, drand_round bigint, picked_after timestamptz) language plpgsql security definer set search_path = public as $$
declare v bigint; r bigint;
begin
  r := public.gw_round_at(p_ends + interval '2 minutes');
  insert into public.giveaways (title, prize_each, winners, starts_at, ends_at, drand_round, min_days)
  values (p_title, p_prize_each, p_winners, p_starts, p_ends, r, p_min_days) returning giveaways.id into v;
  return query select v, r, to_timestamp(1692803367 + (r - 1) * 3);
end $$;
create or replace function public.giveaway_edit(p_id bigint, p_title text default null, p_prize_each int default null, p_winners int default null, p_starts timestamptz default null, p_ends timestamptz default null)
returns table (id bigint, drand_round bigint, picked_after timestamptz) language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.giveaways g where g.id = p_id and (g.list_hash is not null or now() >= g.ends_at)) then raise exception 'gw: already over'; end if;
  update public.giveaways g set title = coalesce(p_title, g.title), prize_each = coalesce(p_prize_each, g.prize_each), winners = coalesce(p_winners, g.winners),
    starts_at = coalesce(p_starts, g.starts_at), ends_at = coalesce(p_ends, g.ends_at),
    drand_round = public.gw_round_at(coalesce(p_ends, g.ends_at) + interval '2 minutes') where g.id = p_id;
  return query select g.id, g.drand_round, to_timestamp(1692803367 + (g.drand_round - 1) * 3) from public.giveaways g where g.id = p_id;
end $$;
create or replace function public.giveaway_admin_list(p_id bigint)
returns table (no int, nick text, server text, chances int, discord_id text, discord_name text, joined timestamptz)
language sql stable security definer set search_path = public as $$
  select (row_number() over (order by e.id))::int, e.nick, e.server, greatest(1, (select count(*) from public.giveaway_days d where d.entry_id = e.id))::int,
         e.discord_id, e.discord_name, e.created_at
  from public.giveaway_entries e where e.giveaway_id = p_id order by e.id;
$$;
create or replace function public.giveaway_kick(p_id bigint, p_nick text, p_server text)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if exists (select 1 from public.giveaways where id = p_id and (list_hash is not null or now() >= ends_at)) then raise exception 'gw: already over'; end if;
  delete from public.giveaway_entries where giveaway_id = p_id and server = p_server and lower(nick) = lower(btrim(p_nick));
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.gw_round_at(timestamptz), public.gw_day(), public.gw_list(bigint), public.gw_freeze(bigint), public.gw_discord(),
  public.giveaway_new(text, int, int, timestamptz, timestamptz, int), public.giveaway_edit(bigint, text, int, int, timestamptz, timestamptz),
  public.giveaway_admin_list(bigint), public.giveaway_kick(bigint, text, text) from public, anon, authenticated;
revoke all on function public.giveaway_current(bigint), public.giveaway_list(bigint), public.giveaway_me(bigint),
  public.giveaway_join(bigint, text, text), public.giveaway_daily(bigint) from public;
grant execute on function public.giveaway_current(bigint), public.giveaway_list(bigint) to anon, authenticated;
grant execute on function public.giveaway_me(bigint), public.giveaway_join(bigint, text, text), public.giveaway_daily(bigint) to authenticated;
