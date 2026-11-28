-- Update 12: «Слотовая» on market item listings (a player's idea): whether the item has card slots. The calculator gives
-- every weapon and piece of equipment its full count of slots; in the game an item may drop without them.
-- slotted: true = has slots, false = no slots, null = not said (listings posted before this update, cards, services).
-- Two listings that differ only in it are different listings. Run once in Supabase → SQL Editor after
-- 011-market-services.sql (safe to run again).

alter table public.market_lots add column if not exists slotted boolean;

drop function if exists public.market_board(text);
drop function if exists public.market_mine(bigint[], text[]);
drop function if exists public.market_add(text, text, text, int, int, int, int[], boolean, int, bigint, text, text, text, text, text);
drop function if exists public.market_add(text, text, text, int, int, int, int[], boolean, int, bigint, text, text, text, text, text, boolean);

create function public.market_board(p_server text)
returns table (id bigint, created_at timestamptz, expires_at timestamptz, side text, kind text, item_id int, upgrade smallint,
               stamp int, cards int[], personal boolean, qty int, price bigint, nick text, discord text, note text, title text, slotted boolean)
language sql stable security definer set search_path = public as $$
  select l.id, l.created_at, l.expires_at, l.side, l.kind, l.item_id, l.upgrade, l.stamp, l.cards, l.personal, l.qty, l.price, l.nick, l.discord, l.note, l.title, l.slotted
  from public.market_lots l
  where l.server = p_server and not l.hidden and l.expires_at > now()
  order by l.created_at desc
  limit 5000;
$$;

create function public.market_mine(p_ids bigint[], p_secrets text[])
returns table (id bigint, created_at timestamptz, expires_at timestamptz, server text, side text, kind text, item_id int, upgrade smallint,
               stamp int, cards int[], personal boolean, qty int, price bigint, nick text, discord text, note text, title text, slotted boolean, hidden boolean)
language sql stable security definer set search_path = public, extensions as $$
  select l.id, l.created_at, l.expires_at, l.server, l.side, l.kind, l.item_id, l.upgrade, l.stamp, l.cards, l.personal, l.qty, l.price, l.nick, l.discord, l.note, l.title, l.slotted, l.hidden
  from unnest(p_ids[1:60], p_secrets[1:60]) as k(id, secret)
  join public.market_lots l on l.id = k.id and l.token = encode(digest(k.secret, 'sha256'), 'hex');
$$;

-- p_title: for 'service' and 'bulk' (p_item, upgrade, stamp, cards, personal, slotted, count are ignored; p_price may be null)
-- p_slotted: only for 'item'
create function public.market_add(p_server text, p_side text, p_kind text, p_item int, p_upgrade int, p_stamp int,
  p_cards int[], p_personal boolean, p_qty int, p_price bigint, p_nick text, p_discord text, p_secret text,
  p_note text default null, p_title text default null, p_slotted boolean default null)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare
  who text := public.rqc_voter();
  free boolean := p_kind in ('service', 'bulk');
  v_title text := case when p_kind in ('service', 'bulk') then public.market_clean_text(p_title, 60) end;
  v_slotted boolean := case when p_kind = 'item' then p_slotted end;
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
      and stamp is not distinct from p_stamp and cards = coalesce(p_cards, '{}') and personal = coalesce(p_personal, false)
      and slotted is not distinct from v_slotted) then
    raise exception 'market: duplicate';
  end if;
  insert into public.market_lots (expires_at, server, side, kind, item_id, upgrade, stamp, cards, personal, qty, price, nick, discord, note, title, slotted, owner, token)
  values (v_exp, p_server, p_side, p_kind,
          case when free then null else p_item end,
          case when free then 0 else coalesce(p_upgrade, 0) end,
          case when free then null else p_stamp end,
          case when free then '{}' else coalesce(p_cards, '{}') end,
          case when free then false else coalesce(p_personal, false) end,
          case when free then 1 else coalesce(p_qty, 1) end,
          p_price, trim(p_nick), nullif(trim(coalesce(p_discord, '')), ''),
          public.market_clean_text(p_note, case when free then 300 else 120 end), v_title, v_slotted,
          who, encode(digest(p_secret, 'sha256'), 'hex'))
  returning market_lots.id into v_id;
  delete from public.market_lots where expires_at < now() - interval '30 days';
  return json_build_object('id', v_id, 'expires_at', v_exp);
end;
$$;

grant execute on function public.market_board(text) to anon, authenticated;
grant execute on function public.market_mine(bigint[], text[]) to anon, authenticated;
grant execute on function public.market_add(text, text, text, int, int, int, int[], boolean, int, bigint, text, text, text, text, text, boolean) to anon, authenticated;
