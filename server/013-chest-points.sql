-- Update 13: chest points on the Base's maps, placed by trusted players («редактори карт»).
-- Everybody sees the points and who placed them; only somebody with a personal code can add or remove them.
-- Run once in Supabase → SQL Editor (safe to run again: nothing is lost).
--
-- What you run in the SQL Editor to manage the editors (players cannot call these):
--   select map_editor_new('Nick');      gives access and shows the code ONCE (send it to that player privately);
--                                       for a nick that already has access: a new code, the old one stops working
--   select map_editor_off('Nick');      takes the access away (the points stay)
--   select map_editor_undo('Nick');     removes every point this editor placed and brings back every point they removed
--   select map_editor_undo('Nick', now() - interval '1 day');   the same, only for the last day
--   select * from map_editor_list();    who has access, how many points they placed and removed, when they were last here
--
-- Rules the server keeps:
--   * the server stores only the sha256 of a code (80 random bits), so it cannot show a code again;
--   * at most 120 points in 10 minutes from one editor, no second point of the same kind within 8 px;
--   * a removed point is only marked as removed, so it can always be brought back.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.map_editors (
  id bigint generated always as identity primary key,
  nick text not null check (char_length(nick) between 2 and 24),
  code_hash text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  seen_at timestamptz
);
create unique index if not exists map_editors_nick on public.map_editors (lower(nick));

create table if not exists public.map_points (
  id bigint generated always as identity primary key,
  loc text not null check (char_length(loc) between 2 and 60),
  kind text not null check (kind in ('any', 'iron', 'gold', 'crystal')), -- any = every chest the location has
  x smallint not null check (x between 0 and 800),
  y smallint not null check (y between 0 and 640),
  editor_id bigint not null references public.map_editors (id),
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  removed_by bigint references public.map_editors (id)
);
create index if not exists map_points_live on public.map_points (loc) where removed_at is null;
create index if not exists map_points_editor on public.map_points (editor_id, created_at);

alter table public.map_editors enable row level security;
alter table public.map_points enable row level security;
revoke all on public.map_editors, public.map_points from anon, authenticated;

-- codes are typed by people: case, spaces and dashes don't matter
create or replace function public.map_code_hash(p_code text)
returns text language sql immutable set search_path = public, extensions as $$
  select encode(digest(upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g')), 'sha256'), 'hex');
$$;

-- the editor a code belongs to; a wrong or switched-off code stops the call
create or replace function public.map_editor_id(p_code text)
returns bigint language plpgsql security definer set search_path = public, extensions as $$
declare v bigint;
begin
  update public.map_editors set seen_at = now() where code_hash = public.map_code_hash(p_code) and active returning id into v;
  if v is null then raise exception 'map: bad code'; end if;
  return v;
end;
$$;

-- ---------- what the app calls ----------
create or replace function public.map_points_all()
returns table (id bigint, loc text, kind text, x smallint, y smallint, nick text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.loc, p.kind, p.x, p.y, e.nick, p.created_at
  from public.map_points p join public.map_editors e on e.id = p.editor_id
  where p.removed_at is null
  order by p.id
  limit 10000;
$$;

-- whose code is it? (the app asks once, when the code is entered)
create or replace function public.map_me(p_code text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare v bigint := public.map_editor_id(p_code);
begin
  return (select nick from public.map_editors where id = v);
end;
$$;

create or replace function public.map_add(p_code text, p_loc text, p_kind text, p_x int, p_y int)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare
  v_editor bigint := public.map_editor_id(p_code);
  v_loc text := trim(coalesce(p_loc, ''));
  r public.map_points;
begin
  if char_length(v_loc) not between 2 and 60 or p_kind is null or p_kind not in ('any', 'iron', 'gold', 'crystal')
     or p_x is null or p_y is null or p_x not between 0 and 800 or p_y not between 0 and 640 then raise exception 'map: bad point'; end if;
  -- two editors on the same map at the same moment: one after the other
  perform pg_advisory_xact_lock(hashtext('map:' || v_loc));
  if (select count(*) from public.map_points where editor_id = v_editor and created_at > now() - interval '10 minutes') >= 120 then raise exception 'map: limit'; end if;
  if exists (select 1 from public.map_points where loc = v_loc and kind = p_kind and removed_at is null and (x - p_x) * (x - p_x) + (y - p_y) * (y - p_y) < 64) then raise exception 'map: too close'; end if;
  insert into public.map_points (loc, kind, x, y, editor_id) values (v_loc, p_kind, p_x, p_y, v_editor) returning * into r;
  return json_build_object('id', r.id, 'loc', r.loc, 'kind', r.kind, 'x', r.x, 'y', r.y, 'created_at', r.created_at, 'nick', (select nick from public.map_editors where id = v_editor));
end;
$$;

create or replace function public.map_remove(p_code text, p_id bigint)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare v_editor bigint := public.map_editor_id(p_code);
begin
  update public.map_points set removed_at = now(), removed_by = v_editor where id = p_id and removed_at is null;
  return found;
end;
$$;

-- «Відмінити» after removing: only what this editor removed, within an hour
create or replace function public.map_restore(p_code text, p_id bigint)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare v_editor bigint := public.map_editor_id(p_code);
begin
  update public.map_points set removed_at = null, removed_by = null
    where id = p_id and removed_by = v_editor and removed_at > now() - interval '1 hour';
  return found;
end;
$$;

-- ---------- what you call in the SQL Editor ----------
create or replace function public.map_editor_new(p_nick text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32 signs, no I O 0 1
  b bytea := gen_random_bytes(16);
  v_code text := '';
  v_nick text := trim(coalesce(p_nick, ''));
begin
  if char_length(v_nick) not between 2 and 24 then raise exception 'the nick must have 2 to 24 characters'; end if;
  for i in 0..15 loop
    if i > 0 and i % 4 = 0 then v_code := v_code || '-'; end if;
    v_code := v_code || substr(abc, (get_byte(b, i) & 31) + 1, 1);
  end loop;
  update public.map_editors set code_hash = public.map_code_hash(v_code), active = true, nick = v_nick where lower(nick) = lower(v_nick);
  if not found then insert into public.map_editors (nick, code_hash) values (v_nick, public.map_code_hash(v_code)); end if;
  return v_nick || ': ' || v_code;
end;
$$;

create or replace function public.map_editor_off(p_nick text)
returns text language plpgsql security definer set search_path = public as $$
begin
  update public.map_editors set active = false where lower(nick) = lower(trim(p_nick));
  return case when found then 'access taken away' else 'no such editor' end;
end;
$$;

create or replace function public.map_editor_undo(p_nick text, p_since timestamptz default '-infinity')
returns text language plpgsql security definer set search_path = public as $$
declare v bigint; a int; b int;
begin
  select id into v from public.map_editors where lower(nick) = lower(trim(p_nick));
  if v is null then return 'no such editor'; end if;
  update public.map_points set removed_at = null, removed_by = null where removed_by = v and editor_id <> v and removed_at >= p_since;
  get diagnostics b = row_count;
  update public.map_points set removed_at = now(), removed_by = null where editor_id = v and removed_at is null and created_at >= p_since;
  get diagnostics a = row_count;
  return 'removed ' || a || ', brought back ' || b;
end;
$$;

create or replace function public.map_editor_list()
returns table (nick text, access boolean, points bigint, removed bigint, since timestamptz, last_seen timestamptz)
language sql stable security definer set search_path = public as $$
  select e.nick, e.active,
    (select count(*) from public.map_points p where p.editor_id = e.id and p.removed_at is null),
    (select count(*) from public.map_points p where p.removed_by = e.id),
    e.created_at, e.seen_at
  from public.map_editors e order by e.created_at;
$$;

-- Postgres lets everybody run a new function unless told otherwise, and Supabase adds its own grants: take them all
-- away, then give the app only the five functions it needs.
revoke execute on function public.map_code_hash(text), public.map_editor_id(text), public.map_points_all(), public.map_me(text),
  public.map_add(text, text, text, int, int), public.map_remove(text, bigint), public.map_restore(text, bigint),
  public.map_editor_new(text), public.map_editor_off(text), public.map_editor_undo(text, timestamptz), public.map_editor_list()
  from public, anon, authenticated;
grant execute on function public.map_points_all(), public.map_me(text), public.map_add(text, text, text, int, int),
  public.map_remove(text, bigint), public.map_restore(text, bigint) to anon, authenticated;
