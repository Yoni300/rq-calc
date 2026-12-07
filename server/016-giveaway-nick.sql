-- Update 16: giveaway nicks with the server tag. Characters from merged servers have it in the nick: «Лысая-Торпеда(Pyros)»,
-- «Ник(Ignis)» — the brackets were refused («Ник: 2–24 …») and a long nick with the tag did not fit in 24.
-- Now: letters, digits, space, _ - ( ), 2–32 characters. Run once in Supabase → SQL Editor (safe to run again).

-- the length check of the table
do $$
declare c text;
begin
  for c in select conname from pg_constraint
    where conrelid = 'public.giveaway_entries'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%char_length(nick)%'
  loop
    execute format('alter table public.giveaway_entries drop constraint %I', c);
  end loop;
  alter table public.giveaway_entries add constraint giveaway_entries_nick_len check (char_length(nick) between 2 and 32);
end $$;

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
  if v_nick !~ '^[0-9A-Za-zА-Яа-яЁёІіЇїЄєҐґ ()_-]{2,32}$' then raise exception 'gw: nick'; end if;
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
