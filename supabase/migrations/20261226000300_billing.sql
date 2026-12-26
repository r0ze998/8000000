-- 課金と、使える権利。画面は entitlements から作った EntitlementSnapshot だけを見る（src/types/billing.ts）

-- 売りもの。くじ引きの品は置かない。値段は店の設定が正で、ここには持たない
create table public.products (
  product_key text primary key check (product_key ~ '^[a-z0-9_]{3,64}$'),
  kind text not null check (kind in ('subscription', 'one_time')),
  period text check (period in ('month', 'year')),
  name text not null,
  -- 受け取るもの。買う前にすべて見せる
  description text not null check (description <> ''),
  entitlement_keys text[] not null check (cardinality(entitlement_keys) > 0 and array_position(entitlement_keys, null) is null),
  apple_product_id text unique,
  google_product_id text unique,
  stripe_price_id text unique,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  check ((kind = 'subscription') = (period is not null))
);

-- 取引。書き足すだけで、返金や更新も新しい行にする
create table public.billing_transactions (
  id uuid primary key default public.uuid_v7() check (public.is_uuid_v7(id)),
  account_id uuid not null references public.accounts (id) on delete restrict,
  provider text not null check (provider in ('apple', 'google', 'stripe', 'revenuecat')),
  -- 知らせ1通ごとの番号（RevenueCat なら event.id）。同じ知らせが2度届いても、行は増えない。
  -- 店の取引番号は、購入と返金で同じになるので使わない
  provider_tx_id text not null unique,
  -- 店の取引番号。購入、更新、返金をたどるときに使う
  store_tx_id text,
  product_key text references public.products (product_key) on delete restrict,
  event_type text not null check (event_type in (
    'purchase', 'renewal', 'cancellation', 'uncancellation', 'expiration', 'billing_issue', 'refund', 'product_change', 'transfer', 'other'
  )),
  -- 通貨のいちばん小さい単位。円はそのまま、ドルはセント。返金は負の数。金額のない知らせは null
  amount_minor bigint,
  currency text check (currency ~ '^[A-Z]{3}$'),
  occurred_at timestamptz not null,
  -- 届いたままの知らせ。メールアドレスなどの subscriber_attributes は、入れる前に取り除く
  raw_payload_json jsonb not null check (not jsonb_path_exists(raw_payload_json, '$.**.subscriber_attributes')),
  received_at timestamptz not null default now(),
  check ((amount_minor is null) = (currency is null))
);
create index billing_transactions_account on public.billing_transactions (account_id, occurred_at desc);
create index billing_transactions_store on public.billing_transactions (provider, store_tx_id);

create trigger append_only before update or delete on public.billing_transactions for each row execute function public.block_rewrite('never');
create trigger append_only_all before truncate on public.billing_transactions execute function public.block_rewrite('never');

-- いま使える権利。取引から組み立て直せるので、書きかえてよい
create table public.entitlements (
  account_id uuid not null references public.accounts (id) on delete restrict,
  entitlement_key text not null check (entitlement_key in ('cloud_sync', 'sanctuary_plus') or entitlement_key ~ '^pack:[a-z0-9_-]+$'),
  product_key text references public.products (product_key) on delete restrict,
  -- もとになった最後の取引。運営が贈ったときは空
  last_transaction_id uuid references public.billing_transactions (id) on delete restrict,
  starts_at timestamptz not null default now(),
  -- 買い切りは null
  expires_at timestamptz,
  -- 支払いの失敗などで、期限を過ぎても使える時刻
  grace_until timestamptz,
  will_renew boolean not null default false,
  -- 返金などで取り消した時刻
  revoked_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (account_id, entitlement_key)
);

-- サーバーで確かめるときは、この関数を通す。端末の控えは作り変えられる
create function public.has_entitlement(key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select from public.entitlements
    where account_id = public.current_account_id() and entitlement_key = key and revoked_at is null and starts_at <= now()
      and (expires_at is null or now() < greatest(expires_at, grace_until))
  )
$$;

-- 将来の、神社や地域や和のものの紹介枠。いまは画面が無い。
-- 広告の配信網は使わず、1件ずつ直に決めたものだけを載せる。利用者を追う欄は持たない
create table public.partner_campaigns (
  id uuid primary key default public.uuid_v7() check (public.is_uuid_v7(id)),
  partner_name text not null,
  partner_kind text not null check (partner_kind in ('shrine', 'region', 'craft')),
  title text not null,
  body text not null,
  link_url text check (link_url ~ '^https://'),
  -- 「提供」「PR」など、広告だと分かる言葉。必ず画面に添える
  disclosure text not null check (disclosure <> ''),
  prefecture text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  check (starts_at < ends_at)
);

-- =============================================================================
-- だれが読み書きできるか
-- =============================================================================

alter table public.products enable row level security;
alter table public.billing_transactions enable row level security;
alter table public.entitlements enable row level security;
alter table public.partner_campaigns enable row level security;

create policy "売っているものは誰でも読める" on public.products for select to anon, authenticated using (is_active);
create policy "自分だけ読める" on public.billing_transactions for select to authenticated using (account_id = (select public.current_account_id()));
create policy "自分だけ読める" on public.entitlements for select to authenticated using (account_id = (select public.current_account_id()));
create policy "載せている間は誰でも読める" on public.partner_campaigns for select to anon, authenticated
  using (is_published and now() >= starts_at and now() < ends_at);

revoke all on public.products, public.billing_transactions, public.entitlements, public.partner_campaigns from anon, authenticated, service_role;
grant select on public.products, public.partner_campaigns to anon, authenticated;
grant select on public.entitlements to authenticated;
-- 届いたままの知らせは、本人にも見せない
grant select (id, account_id, provider, product_key, event_type, amount_minor, currency, occurred_at) on public.billing_transactions to authenticated;
grant select, insert, update, delete on public.products, public.entitlements, public.partner_campaigns to service_role;
grant select, insert on public.billing_transactions to service_role;

revoke execute on function public.has_entitlement(text) from public, anon, authenticated, service_role;
grant execute on function public.has_entitlement(text) to authenticated;

-- 番号は src/constants/products.ts と同じ。店に登録したら、店の番号を入れて is_active にする
insert into public.products (product_key, kind, period, name, description, entitlement_keys) values
  ('sanctuary_plus_monthly', 'subscription', 'month', '杜の会 月ごと', '記録の自動の控えと、すべての組の装い', array['cloud_sync', 'sanctuary_plus', 'pack:matsuri', 'pack:machi', 'pack:shiki']),
  ('sanctuary_plus_yearly', 'subscription', 'year', '杜の会 年ごと', '記録の自動の控えと、すべての組の装い', array['cloud_sync', 'sanctuary_plus', 'pack:matsuri', 'pack:machi', 'pack:shiki']),
  ('pack_matsuri', 'one_time', null, '装いの組 祭りの日', '豆絞りの鉢巻き、ひょっとこの面、おかめの面、りんごあめ', array['pack:matsuri']),
  ('pack_machi', 'one_time', null, '装いの組 街歩き', 'ベレー帽、丸めがね、重ね着のパーカー、肩かけ鞄', array['pack:machi']),
  ('pack_shiki', 'one_time', null, '装いの組 四季の装い', '花かんむり、蛇の目傘、紅葉の羽織、毛糸の襟巻き', array['pack:shiki']);

-- =============================================================================
-- 退会
-- =============================================================================

-- 本人の記録をすべて消す。取引だけは帳簿として残し、だれのものかをたどる手がかり（ログインと結びつけ）を外す。
-- ログインそのもの（auth.users）は、このあとサーバーから消す。
-- すでにブロックチェーンに書いたものは消せないので、結ぶ機能を作るときは、先にそう伝えること
create function public.erase_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.current_account_id();
begin
  if me is null then
    raise exception 'ログインしていません' using errcode = '42501';
  end if;
  perform set_config('app.erasing_account', me::text, true);
  delete from public.chain_anchors where asset_id in (select id from public.provenance_assets where account_id = me);
  delete from public.provenance_assets where account_id = me;
  delete from public.visit_evidences where account_id = me;
  delete from public.shrine_events where account_id = me;
  delete from public.game_snapshots where account_id = me;
  delete from public.entitlements where account_id = me;
  delete from public.account_identities where account_id = me;
  update public.accounts set auth_user_id = null, erased_at = now() where id = me;
  perform set_config('app.erasing_account', '', true);
end
$$;
revoke execute on function public.erase_my_account() from public, anon, authenticated, service_role;
grant execute on function public.erase_my_account() to authenticated;
