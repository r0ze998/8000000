-- ログインして記録を預ける。預かるのは言葉などを除いた形（sanitized）だけ

-- 名前は境内の札に出るので、戻したときのために持つ
alter table public.game_snapshots add column shrine_name text check (length(shrine_name) between 1 and 40);

-- どのログインで入ったかを残す。書いた人の言い分ではなく、署名されたログインの証から読む
create or replace function public.start_account() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  found_id uuid;
  how text := nullif(current_setting('request.jwt.claims', true), '')::jsonb #>> '{app_metadata,provider}';
begin
  if me is null then
    raise exception 'ログインしていません' using errcode = '42501';
  end if;
  insert into public.accounts (auth_user_id) values (me) on conflict (auth_user_id) do nothing;
  select id into found_id from public.accounts where auth_user_id = me;
  insert into public.account_identities (account_id, provider, subject, verified_at)
  values (found_id, case when how in ('apple', 'google', 'email') then how else 'device_anon' end, me::text, now())
  on conflict (provider, subject) do nothing;
  return found_id;
end
$$;

-- 控えを1つ書き足す。base は、この端末が最後に見た控え。
-- ほかの端末が先に進めていたら断るので、古い端末が新しい記録を消さない。is_forced は、本人が選んだときだけ。
-- 日本の日付で1日1つにまとめ、新しい7つだけを残す。選んで置きかえたときは、置きかえられた控えも残す
create function public.save_snapshot(content jsonb, version integer, name text, base uuid, is_forced boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.start_account();
  latest uuid;
  saved uuid;
begin
  perform from public.accounts where id = me for update;
  select id into latest from public.game_snapshots where account_id = me and kind = 'sanitized' order by created_at desc, id desc limit 1;
  if latest is distinct from base and not is_forced then
    raise exception 'ほかの端末の記録のほうが新しい' using errcode = 'PT409';
  end if;
  if not is_forced then
    delete from public.game_snapshots
    where account_id = me and kind = 'sanitized'
      and (created_at at time zone 'Asia/Tokyo')::date = (now() at time zone 'Asia/Tokyo')::date;
  end if;
  insert into public.game_snapshots (account_id, kind, game_version, content_json, shrine_name, created_at)
  values (me, 'sanitized', version, content, name, clock_timestamp()) returning id into saved;
  delete from public.game_snapshots where account_id = me and kind = 'sanitized' and id not in (
    select id from public.game_snapshots where account_id = me and kind = 'sanitized' order by created_at desc, id desc limit 7
  );
  return saved;
end
$$;

-- 退会。前の版は、ログインそのものを残していた。同じ取引の中で消し、メールアドレスも残さない
alter function public.erase_my_account() rename to erase_my_records;
create function public.erase_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  -- 何も預けていない人も退会できる
  if public.current_account_id() is not null then
    perform public.erase_my_records();
  elsif me is null then
    raise exception 'ログインしていません' using errcode = '42501';
  end if;
  delete from auth.users where id = me;
end
$$;

-- 書き足すのは、上の関数だけにする
revoke insert, delete on public.game_snapshots from authenticated;
drop policy "自分の分を書き足せる" on public.game_snapshots;
drop policy "自分の分を消せる" on public.game_snapshots;
revoke insert (id, account_id, kind, game_version, content_json, ciphertext, cipher_params) on public.game_snapshots from authenticated;

revoke execute on function public.save_snapshot(jsonb, integer, text, uuid, boolean), public.erase_my_records(), public.erase_my_account()
  from public, anon, authenticated, service_role;
grant execute on function public.save_snapshot(jsonb, integer, text, uuid, boolean), public.erase_my_account() to authenticated;
