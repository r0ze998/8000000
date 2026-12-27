-- できごとの台帳と、来歴。ブロックチェーンにはつながない。あとから結べる形にしておくだけ

-- 書き足すだけの表を守る引き金。退会（erase_my_account）のときだけ、その人の行を消せる。
-- 引数に never があれば、それも許さない
create function public.block_rewrite() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' and tg_nargs = 0
    and current_setting('app.erasing_account', true) = old.account_id::text
    and current_user = (select pg_catalog.pg_get_userbyid(relowner) from pg_catalog.pg_class where oid = tg_relid)
  then
    return old;
  end if;
  raise exception '% は書き足すだけの表です', tg_table_name using errcode = '42501';
end
$$;

-- src/constants/memorialShrines.ts と同じ規則
create function public.is_memorial_shrine(name text) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select coalesce(name ~ '靖[国國]神社|護[国國]神社|招魂神?社|忠魂社|忠霊社', false)
$$;

-- =============================================================================
-- できごと
-- =============================================================================

create table public.shrine_events (
  -- 番号は端末で作る。送り直しても増えない
  id uuid primary key check (public.is_uuid_v7(id)),
  account_id uuid not null references public.accounts (id) on delete restrict,
  event_type text not null check (event_type in (
    'visit_recorded', 'prayer_offered', 'tree_planted', 'tree_grown', 'yashiro_received', 'goen_promoted', 'ujigami_chosen'
  )),
  occurred_at timestamptz not null,
  payload_json jsonb not null check (
    jsonb_typeof(payload_json) = 'object' and pg_column_size(payload_json) < 4096 and not public.has_private_key(payload_json)
  ),
  -- id、種類、時刻、中身、版をならべた正規化 JSON（RFC 8785）の SHA-256。src/utils/canonical.ts
  canonical_hash text not null unique check (canonical_hash ~ '^[0-9a-f]{64}$'),
  schema_version integer not null check (schema_version > 0),
  -- 端末の時計は当てにならないので、受け取った時刻を別に残す
  received_at timestamptz not null default now(),
  unique (id, account_id)
);
create index shrine_events_timeline on public.shrine_events (account_id, occurred_at desc);

-- =============================================================================
-- 参拝の証拠。緯度と経度は、列そのものを作らない
-- =============================================================================

create table public.visit_evidences (
  id uuid primary key check (public.is_uuid_v7(id)),
  account_id uuid not null,
  visit_event_id uuid not null,
  shrine_id text not null,
  verification_method text not null check (verification_method in ('gps', 'qr', 'manual')),
  distance_m integer check (distance_m >= 0),
  accuracy_m integer check (accuracy_m >= 0),
  evidence_grade text not null check (evidence_grade in ('verified_gps', 'verified_qr', 'self_reported')),
  server_received_at timestamptz not null default now(),
  commitment_hash text not null unique check (commitment_hash ~ '^[0-9a-f]{64}$'),
  -- 将来の署名（EAS のオフチェーン署名など）。サーバーが一度だけ書ける
  server_attestation_sig text,
  foreign key (visit_event_id, account_id) references public.shrine_events (id, account_id) on delete restrict,
  unique (visit_event_id, verification_method),
  unique (id, account_id),
  -- 着いたとみなす範囲は src/utils/geoUtils.ts と同じ。距離は丸めてあるので1m広く取る
  constraint verified_gps_is_near check (
    evidence_grade <> 'verified_gps' or (
      verification_method = 'gps' and distance_m is not null and accuracy_m is not null
      and accuracy_m <= 500 and distance_m <= 301 + least(accuracy_m, 200)
    )
  ),
  constraint verified_qr_is_qr check (evidence_grade <> 'verified_qr' or verification_method = 'qr')
);
create index visit_evidences_account on public.visit_evidences (account_id);

create function public.check_evidence() returns trigger
language plpgsql set search_path = '' as $$
declare
  visit public.shrine_events;
begin
  select * into visit from public.shrine_events where id = new.visit_event_id and account_id = new.account_id;
  if visit.event_type is distinct from 'visit_recorded' or visit.payload_json ->> 'shrineId' is distinct from new.shrine_id then
    raise exception '参拝の記録と合いません' using errcode = '23514';
  end if;
  -- 自分で加えた神社は、比べる場所も自分で決めている
  if (visit.payload_json ->> 'isCustom')::boolean and new.evidence_grade <> 'self_reported' then
    raise exception '自分で加えた神社は、確かめたことにできません' using errcode = '23514';
  end if;
  -- QR は、読み取った値をサーバーで確かめてから書く
  if new.evidence_grade = 'verified_qr' and current_user in ('anon', 'authenticated') then
    raise exception 'QR の証拠は端末から書けません' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger check_evidence before insert on public.visit_evidences for each row execute function public.check_evidence();

-- 空の署名を埋めることだけを許す
create function public.allow_signing_once() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.server_attestation_sig is null and new.server_attestation_sig is not null
    and to_jsonb(old) - 'server_attestation_sig' = to_jsonb(new) - 'server_attestation_sig'
  then
    return new;
  end if;
  raise exception '% は書き足すだけの表です', tg_table_name using errcode = '42501';
end
$$;

-- =============================================================================
-- 来歴
-- =============================================================================

create table public.provenance_assets (
  id uuid primary key check (public.is_uuid_v7(id)),
  account_id uuid not null,
  asset_kind text not null check (asset_kind in ('visit', 'tree', 'yashiro', 'goen')),
  -- 木は、端末だけが対応を知る番号。アプリの木の番号には、言葉から決まる種が入っているため
  local_ref_id text not null check (length(local_ref_id) <= 128 and local_ref_id !~ '^tree-(sakura|maple|pine|cedar|bamboo)[12]-'),
  source_event_id uuid not null,
  evidence_id uuid,
  canonical_spec_json jsonb not null check (
    canonical_spec_json ?& array['specVersion', 'kind', 'name', 'description', 'attributes']
    and pg_column_size(canonical_spec_json) < 8192 and not public.has_private_key(canonical_spec_json)
  ),
  spec_hash text not null check (spec_hash ~ '^[0-9a-f]{64}$'),
  transferable boolean not null default false,
  mint_eligible boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (source_event_id, account_id) references public.shrine_events (id, account_id) on delete restrict,
  foreign key (evidence_id, account_id) references public.visit_evidences (id, account_id) on delete restrict,
  unique (account_id, asset_kind, local_ref_id)
);

-- 端末が true と言っても、条件に合わなければ false にする。
-- 端末で測った距離は作り変えられるので、ここが true でも、発行する前にはサーバーの署名を求めること
create function public.limit_minting() returns trigger
language plpgsql set search_path = '' as $$
declare
  source public.shrine_events;
  visit public.shrine_events;
  grade text;
begin
  select * into source from public.shrine_events where id = new.source_event_id and account_id = new.account_id;
  if source.event_type is distinct from (case new.asset_kind
    when 'visit' then 'visit_recorded' when 'tree' then 'tree_planted' when 'yashiro' then 'yashiro_received' else 'goen_promoted' end)
  then
    raise exception 'もとのできごとと合いません' using errcode = '23514';
  end if;
  if current_user in ('anon', 'authenticated') then
    new.transferable := false;
  end if;
  if new.asset_kind <> 'tree' then
    select evidence_grade into grade from public.visit_evidences where id = new.evidence_id and account_id = new.account_id;
    select event.* into visit from public.shrine_events event
      join public.visit_evidences evidence on evidence.visit_event_id = event.id
      where evidence.id = new.evidence_id and evidence.account_id = new.account_id;
    new.mint_eligible := new.mint_eligible
      and coalesce(grade in ('verified_gps', 'verified_qr'), false)
      and visit.payload_json ->> 'isMemorial' is null
      and not public.is_memorial_shrine(visit.payload_json ->> 'shrineName');
  end if;
  return new;
end
$$;
create trigger limit_minting before insert on public.provenance_assets for each row execute function public.limit_minting();

-- =============================================================================
-- 将来の置き場所。1つの来歴に、いくつでも結べる。いまは空のまま
-- =============================================================================

create table public.chain_anchors (
  id uuid primary key default public.uuid_v7() check (public.is_uuid_v7(id)),
  asset_id uuid not null references public.provenance_assets (id) on delete restrict,
  chain_caip2 text not null check (chain_caip2 ~ '^[-a-z0-9]{3,8}:[-_a-zA-Z0-9]{1,32}$'),
  anchor_kind text not null check (anchor_kind in ('eas_offchain', 'merkle_leaf', 'erc5192', 'erc721', 'starknet_nft')),
  contract_or_schema text,
  token_or_uid text,
  merkle_root text,
  tx_hash text,
  status text not null default 'pending' check (status in ('pending', 'anchored', 'failed', 'revoked')),
  anchored_at timestamptz,
  created_at timestamptz not null default now(),
  check (status <> 'anchored' or anchored_at is not null)
);
create index chain_anchors_asset on public.chain_anchors (asset_id);
create unique index chain_anchors_token on public.chain_anchors (chain_caip2, contract_or_schema, token_or_uid) where token_or_uid is not null;

create function public.check_anchor() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select from public.provenance_assets where id = new.asset_id and mint_eligible) then
    raise exception 'この来歴は、ブロックチェーンに結べません' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger check_anchor before insert or update of asset_id on public.chain_anchors for each row execute function public.check_anchor();

-- =============================================================================
-- クラウドの控え
-- =============================================================================

create table public.game_snapshots (
  id uuid primary key default public.uuid_v7() check (public.is_uuid_v7(id)),
  account_id uuid not null references public.accounts (id) on delete restrict,
  -- sanitized は言葉などを除いた形（src/utils/snapshot.ts）。encrypted は、本人が選んだときだけ、端末で暗号にした全体
  kind text not null check (kind in ('sanitized', 'encrypted')),
  game_version integer not null check (game_version > 0),
  content_json jsonb,
  ciphertext text,
  -- 暗号の方式と、鍵を作るときの塩、初期値。鍵そのものは決して置かない
  cipher_params jsonb,
  created_at timestamptz not null default now(),
  check (case kind
    when 'sanitized' then content_json is not null and ciphertext is null and cipher_params is null and pg_column_size(content_json) < 2097152
    else content_json is null and ciphertext is not null and cipher_params is not null and length(ciphertext) < 8388608
  end),
  -- 控えには birth や treeNames の欄そのものはあるので、空であることを確かめる
  constraint sanitized_has_no_words check (kind <> 'sanitized' or not (
    jsonb_path_exists(content_json, '$.**.word') or jsonb_path_exists(content_json, '$.**.question')
    or jsonb_path_exists(content_json, '$.**.lat') or jsonb_path_exists(content_json, '$.**.lng')
    or coalesce(content_json -> 'birth', 'null') <> 'null' or coalesce(content_json -> 'treeNames', '{}') <> '{}'
    or coalesce(content_json -> 'customShrines', '[]') <> '[]'
  ))
);
create index game_snapshots_latest on public.game_snapshots (account_id, created_at desc);

-- =============================================================================
-- 書き足すだけにする
-- =============================================================================

create trigger append_only before update or delete on public.shrine_events for each row execute function public.block_rewrite();
create trigger append_only_all before truncate on public.shrine_events execute function public.block_rewrite('never');
create trigger append_only before delete on public.visit_evidences for each row execute function public.block_rewrite();
create trigger sign_once before update on public.visit_evidences for each row execute function public.allow_signing_once();
create trigger append_only_all before truncate on public.visit_evidences execute function public.block_rewrite('never');
create trigger append_only before update or delete on public.provenance_assets for each row execute function public.block_rewrite();
create trigger append_only_all before truncate on public.provenance_assets execute function public.block_rewrite('never');

-- =============================================================================
-- だれが読み書きできるか
-- =============================================================================

alter table public.shrine_events enable row level security;
alter table public.visit_evidences enable row level security;
alter table public.provenance_assets enable row level security;
alter table public.chain_anchors enable row level security;
alter table public.game_snapshots enable row level security;

create policy "自分だけ読める" on public.shrine_events for select to authenticated using (account_id = (select public.current_account_id()));
create policy "自分の分を書き足せる" on public.shrine_events for insert to authenticated with check (account_id = (select public.current_account_id()));
create policy "自分だけ読める" on public.visit_evidences for select to authenticated using (account_id = (select public.current_account_id()));
create policy "自分の分を書き足せる" on public.visit_evidences for insert to authenticated with check (account_id = (select public.current_account_id()));
create policy "自分だけ読める" on public.provenance_assets for select to authenticated using (account_id = (select public.current_account_id()));
create policy "自分の分を書き足せる" on public.provenance_assets for insert to authenticated with check (account_id = (select public.current_account_id()));
create policy "自分だけ読める" on public.chain_anchors for select to authenticated using (
  exists (select from public.provenance_assets asset where asset.id = asset_id and asset.account_id = (select public.current_account_id()))
);
create policy "自分だけ読める" on public.game_snapshots for select to authenticated using (account_id = (select public.current_account_id()));
create policy "自分の分を書き足せる" on public.game_snapshots for insert to authenticated with check (account_id = (select public.current_account_id()));
create policy "自分の分を消せる" on public.game_snapshots for delete to authenticated using (account_id = (select public.current_account_id()));

revoke all on public.shrine_events, public.visit_evidences, public.provenance_assets, public.chain_anchors, public.game_snapshots
  from anon, authenticated, service_role;
grant select on public.shrine_events, public.visit_evidences, public.provenance_assets, public.chain_anchors, public.game_snapshots
  to authenticated, service_role;
-- サーバーが書く列（受け取った時刻と署名）は、利用者の書ける列に入れない
grant insert (id, account_id, event_type, occurred_at, payload_json, canonical_hash, schema_version) on public.shrine_events to authenticated;
grant insert (id, account_id, visit_event_id, shrine_id, verification_method, distance_m, accuracy_m, evidence_grade, commitment_hash)
  on public.visit_evidences to authenticated;
grant insert (id, account_id, asset_kind, local_ref_id, source_event_id, evidence_id, canonical_spec_json, spec_hash, transferable, mint_eligible)
  on public.provenance_assets to authenticated;
grant insert (id, account_id, kind, game_version, content_json, ciphertext, cipher_params), delete on public.game_snapshots to authenticated;
grant insert on public.shrine_events, public.visit_evidences, public.provenance_assets to service_role;
grant update (server_attestation_sig) on public.visit_evidences to service_role;
grant insert, update, delete on public.chain_anchors to service_role;
grant delete on public.game_snapshots to service_role;

revoke execute on function public.block_rewrite(), public.is_memorial_shrine(text), public.check_evidence(), public.allow_signing_once(),
  public.limit_minting(), public.check_anchor() from public, anon, authenticated, service_role;
grant execute on function public.is_memorial_shrine(text) to authenticated, service_role;
