-- Update 11: two more kinds of market listings that are not one item or card, written in free text:
--   * 'service' — «Услуги»: sell = «предлагаю» (upgrading, crafting, help with a boss…), buy = «ищу»;
--   * 'bulk'    — «Скупщики»: buy = «скупаю» (Королевские реалы, cards for scrap, resources…), sell = «продаю оптом».
-- Such a listing has a title (3–60 characters) instead of item_id, a description in note (up to 300 characters
-- instead of 120) and an optional price (null = «договорная»). Limits, renewing, reports stay as in 009.
-- Older app versions skip these listings (they only show items and cards they know).
-- Run once in Supabase → SQL Editor after 010-market-note.sql (safe to run again).

alter table public.market_lots add column if not exists title text;

alter table public.market_lots drop constraint if exists market_lots_kind_check;
alter table public.market_lots add constraint market_lots_kind_check check (kind in ('item', 'card', 'service', 'bulk'));
alter table public.market_lots drop constraint if exists market_lots_item_id_check;
alter table public.market_lots alter column item_id drop not null;
alter table public.market_lots alter column price drop not null;
alter table public.market_lots drop constraint if exists market_lots_what_check;
alter table public.market_lots add constraint market_lots_what_check check (
  (kind in ('item', 'card') and item_id > 0 and price is not null and title is null)
  or (kind in ('service', 'bulk') and item_id is null and char_length(title) between 3 and 60));
alter table public.market_lots drop constraint if exists market_lots_note_check;
alter table public.market_lots add constraint market_lots_note_check check (char_length(note) <= 300);

-- one line, no control characters, trimmed, at most n characters; '' → null
create or replace function public.market_clean_text(p text, n int)
returns text language sql immutable as $$
  select nullif(left(trim(regexp_replace(coalesce(p, ''), '[[:cntrl:]]+', ' ', 'g')), n), '');
$$;

drop function if exists public.market_board(text);
drop function if exists public.market_mine(bigint[], text[]);
drop function if exists public.market_add(text, text, text, int, int, int, int[], boolean, int, bigint, text, text, text, text);
drop function if exists public.market_add(text, text, text, int, int, int, int[], boolean, int, bigint, text, text, text, text, text);
drop function if exists public.market_edit(bigint, text, bigint, int, boolean, boolean, text);
drop function if exists public.market_edit(bigint, text, bigint, int, boolean, boolean, text, boolean);

create function public.market_board(p_server text)
returns table (id bigint, created_at timestamptz, expires_at timestamptz, side text, kind text, item_id int, upgrade smallint,
               stamp int, cards int[], personal boolean, qty int, price bigint, nick text, discord text, note text, title text)
language sql stable security definer set search_path = public as $$
  select l.id, l.created_at, l.expires_at, l.side, l.kind, l.item_id, l.upgrade, l.stamp, l.cards, l.personal, l.qty, l.price, l.nick, l.discord, l.note, l.title
  from public.market_lots l
  where l.server = p_server and not l.hidden and l.expires_at > now()
  order by l.created_at desc
  limit 5000;
$$;

create function public.market_mine(p_ids bigint[], p_secrets text[])
returns table (id bigint, created_at timestamptz, expires_at timestamptz, server text, side text, kind text, item_id int, upgrade smallint,
               stamp int, cards int[], personal boolean, qty int, price bigint, nick text, discord text, note text, title text, hidden boolean)
language sql stable security definer set search_path = public, extensions as $$
  select l.id, l.created_at, l.expires_at, l.server, l.side, l.kind, l.item_id, l.upgrade, l.stamp, l.cards, l.personal, l.qty, l.price, l.nick, l.discord, l.note, l.title, l.hidden
  from unnest(p_ids[1:60], p_secrets[1:60]) as k(id, secret)
  join public.market_lots l on l.id = k.id and l.token = encode(digest(k.secret, 'sha256'), 'hex');
$$;

-- p_title: for 'service' and 'bulk' (p_item, upgrade, stamp, cards, personal, count are ignored; p_price may be null)
create function public.market_add(p_server text, p_side text, p_kind text, p_item int, p_upgrade int, p_stamp int,
  p_cards int[], p_personal boolean, p_qty int, p_price bigint, p_nick text, p_discord text, p_secret text,
  p_note text default null, p_title text default null)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare
  who text := public.rqc_voter();
  free boolean := p_kind in ('service', 'bulk');
  v_title text := case when p_kind in ('service', 'bulk') then public.market_clean_text(p_title, 60) end;
  v_id bigint;
  v_exp timestamptz := now() + interval '14 days';
begin
  if p_secret is null or char_length(p_secret) < 16 then raise exception 'bad secret'; end if;
  if free and char_length(coalesce(v_title, '')) < 3 then raise exception 'market: bad title'; end if;
  if (select count(*) from public.market_lots where owner = who and expires_at > now()) >= 30 then
    raise exception 'market: too many listings';
  end if;
  if (select count(*) from public.market_lots where owner = who and created_at > now() - interval '10 minutes') >= 15 then
    raise exception 'market: too fast';
  end if;
  if free and exists (select 1 from public.market_lots where owner = who and expires_at > now() and not hidden
      and server = p_server and side = p_side and kind = p_kind and lower(title) = lower(v_title)) then
    raise exception 'market: duplicate';
  end if;
  if not free and exists (select 1 from public.market_lots where owner = who and expires_at > now() and not hidden
      and server = p_server and side = p_side and kind = p_kind and item_id = p_item and upgrade = coalesce(p_upgrade, 0)
      and stamp is not distinct from p_stamp and cards = coalesce(p_cards, '{}') and personal = coalesce(p_personal, false)) then
    raise exception 'market: duplicate';
  end if;
  insert into public.market_lots (expires_at, server, side, kind, item_id, upgrade, stamp, cards, personal, qty, price, nick, discord, note, title, owner, token)
  values (v_exp, p_server, p_side, p_kind,
          case when free then null else p_item end,
          case when free then 0 else coalesce(p_upgrade, 0) end,
          case when free then null else p_stamp end,
          case when free then '{}' else coalesce(p_cards, '{}') end,
          case when free then false else coalesce(p_personal, false) end,
          case when free then 1 else coalesce(p_qty, 1) end,
          p_price, trim(p_nick), nullif(trim(coalesce(p_discord, '')), ''),
          public.market_clean_text(p_note, case when free then 300 else 120 end), v_title,
          who, encode(digest(p_secret, 'sha256'), 'hex'))
  returning market_lots.id into v_id;
  delete from public.market_lots where expires_at < now() - interval '30 days';
  return json_build_object('id', v_id, 'expires_at', v_exp);
end;
$$;

-- p_note: null = keep, '' = remove; p_clear_price: a service or bulk listing becomes «договорная»
create function public.market_edit(p_id bigint, p_secret text, p_price bigint, p_qty int, p_renew boolean, p_delete boolean,
  p_note text default null, p_clear_price boolean default false)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare
  h text := encode(digest(coalesce(p_secret, ''), 'sha256'), 'hex');
  v_exp timestamptz;
begin
  if not exists (select 1 from public.market_lots where id = p_id and token = h) then raise exception 'market: not yours'; end if;
  if p_delete then
    delete from public.market_lots where id = p_id and token = h;
    return json_build_object('deleted', true);
  end if;
  update public.market_lots set
    price = case when coalesce(p_clear_price, false) and kind in ('service', 'bulk') then null else coalesce(p_price, price) end,
    qty = case when kind in ('service', 'bulk') then 1 else coalesce(p_qty, qty) end,
    note = case when p_note is null then note
                else public.market_clean_text(p_note, case when kind in ('service', 'bulk') then 300 else 120 end) end,
    expires_at = case when p_renew then now() + interval '14 days' else expires_at end
  where id = p_id and token = h
  returning expires_at into v_exp;
  return json_build_object('expires_at', v_exp);
end;
$$;

grant execute on function public.market_board(text) to anon, authenticated;
grant execute on function public.market_mine(bigint[], text[]) to anon, authenticated;
grant execute on function public.market_add(text, text, text, int, int, int, int[], boolean, int, bigint, text, text, text, text, text) to anon, authenticated;
grant execute on function public.market_edit(bigint, text, bigint, int, boolean, boolean, text, boolean) to anon, authenticated;
