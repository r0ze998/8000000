-- だれの記録か。と、ほかの表でも使う共通の道具
--
-- 権限の考え方
--   anon           何も読めない（売りものの一覧だけ）
--   authenticated  自分の行だけ。匿名の利用者（Supabase の anonymous sign-in）もここに入る
--   service_role   サーバーの処理。RLS は通り抜けるので、書き足すだけの表は権限と引き金で守る

create extension if not exists pgcrypto with schema extensions;

-- 新しい表を、はじめは誰にも見せない。使う権限だけを、表ごとに開ける
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated, service_role;

-- UUIDv7。乱数の番号の先頭48ビットを時刻に、版を7に替える（PostgreSQL 18 からは uuidv7() がある）
create function public.uuid_v7() returns uuid
language sql volatile parallel safe set search_path = '' as $$
  select encode(
    set_bit(
      set_bit(
        overlay(
          uuid_send(gen_random_uuid())
          placing substring(int8send((extract(epoch from clock_timestamp()) * 1000)::bigint) from 3)
          from 1 for 6
        ),
        52, 1
      ),
      53, 1
    ),
    'hex'
  )::uuid
$$;

create function public.is_uuid_v7(id uuid) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select substr(id::text, 15, 1) = '7'
$$;

-- 言葉、場所、生まれた日、木の種などの鍵が、どの深さにも無いこと。src/utils/ledger.ts の PRIVATE_KEYS と同じ並び
create function public.has_private_key(payload jsonb) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select jsonb_path_exists(
    payload,
    '$.** ? (@.type() == "object").keyvalue() ? (@.key like_regex "^(word|question|lat|lng|latitude|longitude|coords|address|birth|treeid|treenames|seed|secret|salt|vows|mourning)$" flag "i")'
  )
$$;

-- =============================================================================
-- 利用者
-- =============================================================================

create table public.accounts (
  id uuid primary key default public.uuid_v7() check (public.is_uuid_v7(id)),
  -- いま使っているログイン。匿名で始めて Apple などを足しても、Supabase では同じ番号のまま
  auth_user_id uuid unique references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  -- 退会した時刻。取引の記録（帳簿）を残すため、行そのものは消さない
  erased_at timestamptz
);

create table public.account_identities (
  id uuid primary key default public.uuid_v7() check (public.is_uuid_v7(id)),
  account_id uuid not null references public.accounts (id) on delete restrict,
  provider text not null check (provider in ('device_anon', 'apple', 'google', 'email', 'caip10')),
  subject text not null check (length(subject) between 1 and 320),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (provider, subject),
  -- 例 eip155:1:0xab… / solana:5eykt…:7S3P… / starknet:SN_MAIN:0x02…
  check (provider <> 'caip10' or subject ~ '^[-a-z0-9]{3,8}:[-_a-zA-Z0-9]{1,32}:[-.%a-zA-Z0-9]{1,128}$')
);
create index account_identities_account on public.account_identities (account_id);

-- ログインしている人の番号。RLS の中で使う
create function public.current_account_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.accounts where auth_user_id = auth.uid() and erased_at is null
$$;

-- はじめてつないだときに呼ぶ。何度呼んでも同じ番号を返す
create function public.start_account() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  found_id uuid;
begin
  if me is null then
    raise exception 'ログインしていません' using errcode = '42501';
  end if;
  insert into public.accounts (auth_user_id) values (me) on conflict (auth_user_id) do nothing;
  select id into found_id from public.accounts where auth_user_id = me;
  insert into public.account_identities (account_id, provider, subject, verified_at)
  values (found_id, 'device_anon', me::text, now())
  on conflict (provider, subject) do nothing;
  return found_id;
end
$$;

alter table public.accounts enable row level security;
alter table public.account_identities enable row level security;

create policy "自分だけ読める" on public.accounts for select to authenticated
  using (id = (select public.current_account_id()));
create policy "自分だけ読める" on public.account_identities for select to authenticated
  using (account_id = (select public.current_account_id()));

revoke all on public.accounts, public.account_identities from anon, authenticated, service_role;
grant select on public.accounts, public.account_identities to authenticated;
-- 結びつけは、持ち主だと確かめたあとにサーバーだけが書く。利用者が自分で他人の番号を名乗れないように
grant select on public.accounts to service_role;
grant select, insert, update, delete on public.account_identities to service_role;

revoke execute on function public.uuid_v7(), public.is_uuid_v7(uuid), public.has_private_key(jsonb),
  public.current_account_id(), public.start_account() from public, anon, authenticated, service_role;
grant execute on function public.uuid_v7(), public.is_uuid_v7(uuid), public.has_private_key(jsonb) to authenticated, service_role;
grant execute on function public.current_account_id(), public.start_account() to authenticated;
