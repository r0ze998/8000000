-- 表の決まりの確認。1つでも違えば止まる。最後に巻き戻す
\set ON_ERROR_STOP on
\set QUIET on
\set ledger `cat "$LEDGER"`
begin;

-- 許されないはずの操作。通ってしまったら失敗
create function pg_temp.refuse(label text, statement text) returns void language plpgsql as $$
begin
  begin
    execute statement;
  exception when insufficient_privilege or check_violation or unique_violation or foreign_key_violation or not_null_violation or sqlstate 'PT409' then
    raise notice 'OK   %（%）', label, sqlerrm;
    return;
  end;
  raise exception 'NG   % が通ってしまった', label;
end $$;
create function pg_temp.expect(label text, ok boolean) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'NG   %', label; end if;
  raise notice 'OK   %', label;
end $$;
create function pg_temp.sign_in(who uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', who::text, true) $$;
do $$ begin execute format('grant usage on schema %I to public', (select nspname from pg_namespace where oid = pg_my_temp_schema())); end $$;

insert into auth.users values ('aaaaaaaa-0000-4000-8000-000000000000'), ('bbbbbbbb-0000-4000-8000-000000000000');
create temp table sent (body jsonb);
insert into sent values (:'ledger');
grant select on sent to public;

select pg_temp.expect('UUIDv7 が時刻の順に並ぶ', bool_and(public.is_uuid_v7(id)) and max(ms) between extract(epoch from now()) * 1000 - 60000 and extract(epoch from now()) * 1000 + 60000)
  from (select id, ('x' || translate(left(id::text, 13), '-', ''))::bit(48)::bigint ms from (select public.uuid_v7() id from generate_series(1, 100)) made) ids;
select pg_temp.expect('RLS の無い表が無い', count(*) = 0) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity;
select pg_temp.expect('台帳の表に、位置と言葉の列が無い', count(*) = 0) from information_schema.columns
  where table_schema = 'public' and column_name ~ '^(lat|lng|latitude|longitude|word|address)$';

-- --- A さんが匿名で始めて、アプリの作った台帳を送る ---
set local role authenticated;
select pg_temp.sign_in('aaaaaaaa-0000-4000-8000-000000000000');
select public.start_account() as me \gset
select pg_temp.expect('何度つないでも、同じ番号', public.start_account() = :'me');
select pg_temp.expect('匿名の端末として結びつく', count(*) = 1 and min(provider) = 'device_anon') from public.account_identities;

insert into public.shrine_events (id, account_id, event_type, occurred_at, payload_json, canonical_hash, schema_version)
  select id, :'me', event_type, occurred_at, payload_json, canonical_hash, schema_version
  from sent, jsonb_populate_recordset(null::public.shrine_events, body -> 'shrine_events');
insert into public.visit_evidences (id, account_id, visit_event_id, shrine_id, verification_method, distance_m, accuracy_m, evidence_grade, commitment_hash)
  select id, :'me', visit_event_id, shrine_id, verification_method, distance_m, accuracy_m, evidence_grade, commitment_hash
  from sent, jsonb_populate_recordset(null::public.visit_evidences, body -> 'visit_evidences');
insert into public.provenance_assets (id, account_id, asset_kind, local_ref_id, source_event_id, evidence_id, canonical_spec_json, spec_hash, transferable, mint_eligible)
  select id, :'me', asset_kind, local_ref_id, source_event_id, evidence_id, canonical_spec_json, spec_hash, transferable, mint_eligible
  from sent, jsonb_populate_recordset(null::public.provenance_assets, body -> 'provenance_assets');
select pg_temp.expect('アプリの台帳がそのまま入り、発行できるかの判断も同じ', count(*) > 0 and bool_and(asset.mint_eligible = (item ->> 'mint_eligible')::boolean))
  from sent, jsonb_array_elements(body -> 'provenance_assets') item join public.provenance_assets asset on asset.id = (item ->> 'id')::uuid;

select id as event, shrine_id as shrine from (select e.id, v.shrine_id from public.shrine_events e join public.visit_evidences v on v.visit_event_id = e.id
  where e.payload_json ->> 'shrineName' = '明治神宮') found \gset
select id as memorial from public.shrine_events where payload_json ->> 'isMemorial' = 'true' limit 1 \gset
select id as memorial_evidence from public.visit_evidences where visit_event_id = :'memorial' \gset
select id as custom, payload_json ->> 'shrineId' as custom_shrine from public.shrine_events where payload_json ->> 'isCustom' = 'true' and event_type = 'visit_recorded' limit 1 \gset

select pg_temp.refuse('できごとの書きかえ', 'update public.shrine_events set occurred_at = now()');
select pg_temp.refuse('できごとの削除', 'delete from public.shrine_events');
select pg_temp.refuse('受け取った時刻を自分で書く', format('insert into public.shrine_events (id, account_id, event_type, occurred_at, payload_json, canonical_hash, schema_version, received_at) values (public.uuid_v7(), %L, ''prayer_offered'', now(), ''{}'', repeat(''a'', 64), 1, now())', :'me'));
select pg_temp.refuse('署名を自分で書く', 'update public.visit_evidences set server_attestation_sig = ''x''');
select pg_temp.refuse('中身に ' || key || ' を入れる', format('insert into public.shrine_events (id, account_id, event_type, occurred_at, payload_json, canonical_hash, schema_version) values (public.uuid_v7(), %L, ''prayer_offered'', now(), %L, md5(random()::text) || md5(random()::text), 1)', :'me', jsonb_build_object('a', jsonb_build_array(jsonb_build_object(key, 'x')))))
  from unnest(array['word', 'lat', 'LNG', 'birth', 'treeId']) key;
select pg_temp.refuse('遠い場所を、確かめたことにする', format('insert into public.visit_evidences (id, account_id, visit_event_id, shrine_id, verification_method, distance_m, accuracy_m, evidence_grade, commitment_hash) values (public.uuid_v7(), %L, %L, %L, ''gps'', 900, 10, ''verified_gps'', repeat(''b'', 64))', :'me', :'event', :'shrine'));
select pg_temp.refuse('QR の証拠を端末から書く', format('insert into public.visit_evidences (id, account_id, visit_event_id, shrine_id, verification_method, evidence_grade, commitment_hash) values (public.uuid_v7(), %L, %L, %L, ''qr'', ''verified_qr'', repeat(''c'', 64))', :'me', :'event', :'shrine'));
select pg_temp.refuse('自分で加えた神社を、確かめたことにする', format('insert into public.visit_evidences (id, account_id, visit_event_id, shrine_id, verification_method, distance_m, accuracy_m, evidence_grade, commitment_hash) values (public.uuid_v7(), %L, %L, %L, ''gps'', 1, 1, ''verified_gps'', repeat(''d'', 64))', :'me', :'custom', :'custom_shrine'));
select pg_temp.refuse('木の番号をそのまま入れる', format('insert into public.provenance_assets (id, account_id, asset_kind, local_ref_id, source_event_id, canonical_spec_json, spec_hash) select public.uuid_v7(), account_id, asset_kind, ''tree-sakura1-34-abc'', source_event_id, canonical_spec_json, spec_hash from public.provenance_assets where asset_kind = ''tree'' limit 1'));

insert into public.provenance_assets (id, account_id, asset_kind, local_ref_id, source_event_id, evidence_id, canonical_spec_json, spec_hash, transferable, mint_eligible)
  select public.uuid_v7(), :'me', 'visit', 'lie', :'memorial', :'memorial_evidence', canonical_spec_json, spec_hash, true, true from public.provenance_assets limit 1;
select pg_temp.expect('慰霊の神社は、端末が true と言っても false', not mint_eligible and not transferable) from public.provenance_assets where local_ref_id = 'lie';

select public.save_snapshot('{"version":1,"birth":null,"treeNames":{},"customShrines":[]}', 1, 'マイ神社', null) as first \gset
select pg_temp.refuse('控えを、関数を通さずに書く', format('insert into public.game_snapshots (account_id, kind, game_version, content_json) values (%L, ''sanitized'', 1, ''{}'')', :'me'));
select pg_temp.refuse('控えを直に消す', 'delete from public.game_snapshots');
select pg_temp.refuse('古い端末が、新しい控えの上に預ける', 'select public.save_snapshot(''{}'', 1, ''a'', null)');
select public.save_snapshot('{"version":1}', 1, 'マイ神社', :'first') as second \gset
select pg_temp.expect('同じ日の控えは、1つにまとまる', count(*) = 1 and bool_and(id = :'second')) from public.game_snapshots;
select public.save_snapshot('{"version":1}', 1, 'マイ神社', null, true) as chosen \gset
select pg_temp.expect('選んで置きかえても、前の控えは残る', count(*) = 2) from public.game_snapshots;
select public.save_snapshot('{"version":1}', 1, 'マイ神社', null, true) from generate_series(1, 9);
select pg_temp.expect('残す控えは、7つまで', count(*) = 7) from public.game_snapshots;
select pg_temp.refuse('控えに言葉を入れる', 'select public.save_snapshot(''{"prayers":[{"word":"x"}]}'', 1, ''a'', null, true)');
select pg_temp.refuse('控えに生まれた日を入れる', 'select public.save_snapshot(''{"birth":{"year":1990}}'', 1, ''a'', null, true)');
select pg_temp.refuse('記録だけを消して、ログインを残す', 'select public.erase_my_records()');
select pg_temp.refuse('権利を自分で足す', format('insert into public.entitlements (account_id, entitlement_key) values (%L, ''cloud_sync'')', :'me'));
select pg_temp.refuse('他人のウォレットを名乗る', format('insert into public.account_identities (account_id, provider, subject) values (%L, ''caip10'', ''eip155:1:0xab'')', :'me'));

-- --- サーバー ---
set local role service_role;
insert into public.billing_transactions (account_id, provider, provider_tx_id, store_tx_id, product_key, event_type, amount_minor, currency, occurred_at, raw_payload_json)
  values (:'me', 'revenuecat', 'evt_1', 'store_1', 'sanctuary_plus_yearly', 'purchase', 4800, 'JPY', now(), '{}'),
         (:'me', 'revenuecat', 'evt_2', 'store_1', 'sanctuary_plus_yearly', 'refund', -4800, 'JPY', now(), '{}');
insert into public.entitlements (account_id, entitlement_key, expires_at) values (:'me', 'cloud_sync', now() + interval '1 day'), (:'me', 'sanctuary_plus', now() - interval '1 day');
select pg_temp.refuse('同じ知らせの2通目', format('insert into public.billing_transactions (account_id, provider, provider_tx_id, event_type, occurred_at, raw_payload_json) values (%L, ''revenuecat'', ''evt_1'', ''purchase'', now(), ''{}'')', :'me'));
select pg_temp.refuse('サーバーが取引を書きかえる', 'update public.billing_transactions set amount_minor = 0');
select pg_temp.refuse('サーバーが取引を消す', 'delete from public.billing_transactions');
select pg_temp.refuse('サーバーができごとを空にする', 'truncate public.shrine_events cascade');
update public.visit_evidences set server_attestation_sig = 'signed' where visit_event_id = :'event';
select pg_temp.refuse('署名の書き直し', format('update public.visit_evidences set server_attestation_sig = ''again'' where visit_event_id = %L', :'event'));
insert into public.chain_anchors (asset_id, chain_caip2, anchor_kind) select id, 'eip155:8453', kind from public.provenance_assets, unnest(array['eas_offchain', 'erc5192']) kind
  where source_event_id = :'event' and mint_eligible;
select pg_temp.expect('1つの来歴に、いくつも結べる', count(*) = 2) from public.chain_anchors;
select pg_temp.refuse('対象でない来歴を結ぶ', 'insert into public.chain_anchors (asset_id, chain_caip2, anchor_kind) select id, ''solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'', ''merkle_leaf'' from public.provenance_assets where local_ref_id = ''lie''');
insert into public.account_identities (account_id, provider, subject)
  values (:'me', 'caip10', 'starknet:SN_MAIN:0x02dd1b492765c064eac4039e3841aa5f382773b598097a40073bd8b48170ab57'), (:'me', 'caip10', 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp:7S3P4HxJpyyigGzodYwHtCxZyUQe9JiBMHyRWXArAaKv');
select pg_temp.refuse('形の違う CAIP-10', format('insert into public.account_identities (account_id, provider, subject) values (%L, ''caip10'', ''0xab'')', :'me'));
insert into public.partner_campaigns (partner_name, partner_kind, title, body, disclosure, starts_at, ends_at, is_published)
  values ('a', 'craft', 'a', 'a', '提供', now() - interval '1 day', now() + interval '1 day', true), ('b', 'craft', 'b', 'b', '提供', now() - interval '1 day', now() + interval '1 day', false);

-- --- A さんの見え方 ---
set local role authenticated;
select pg_temp.expect('権利は、期限のうちだけ', public.has_entitlement('cloud_sync') and not public.has_entitlement('sanctuary_plus'));
select pg_temp.expect('自分の取引が見える', count(id) = 2) from public.billing_transactions;
select pg_temp.refuse('届いたままの知らせを読む', 'select raw_payload_json from public.billing_transactions');

-- --- B さんと、ログインしていない人 ---
select pg_temp.sign_in('bbbbbbbb-0000-4000-8000-000000000000');
select public.start_account() as other \gset
select pg_temp.expect('他人の行は1つも見えない', (select count(*) from public.shrine_events) + (select count(*) from public.visit_evidences) + (select count(*) from public.provenance_assets)
  + (select count(*) from public.chain_anchors) + (select count(*) from public.game_snapshots) + (select count(*) from public.entitlements) + (select count(id) from public.billing_transactions) = 0
  and (select count(*) from public.accounts) = 1);
select pg_temp.refuse('他人のふりをして書く', format('insert into public.shrine_events (id, account_id, event_type, occurred_at, payload_json, canonical_hash, schema_version) values (public.uuid_v7(), %L, ''prayer_offered'', now(), ''{}'', repeat(''e'', 64), 1)', :'me'));
select pg_temp.refuse('他人の参拝を証拠に使う', format('insert into public.visit_evidences (id, account_id, visit_event_id, shrine_id, verification_method, evidence_grade, commitment_hash) values (public.uuid_v7(), %L, %L, %L, ''manual'', ''self_reported'', repeat(''f'', 64))', :'other', :'event', :'shrine'));
set local role anon;
select pg_temp.expect('ログインしていない人に見えるのは、載せている紹介だけ', (select count(*) from public.partner_campaigns) = 1 and (select count(*) from public.products) = 0);
select pg_temp.refuse('ログインせずに台帳を読む', 'select * from public.shrine_events');

-- --- 退会 ---
set local role authenticated;
select pg_temp.sign_in('aaaaaaaa-0000-4000-8000-000000000000');
select public.erase_my_account();
select pg_temp.expect('退会すると、自分の番号も無くなる', public.current_account_id() is null);
reset role;
select pg_temp.expect('退会で、ログインそのものも消える', not exists (select from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000000') and exists (select from auth.users where id = 'bbbbbbbb-0000-4000-8000-000000000000'));
select pg_temp.expect('退会で記録が消え、取引だけが残る', (select count(*) from public.shrine_events) + (select count(*) from public.provenance_assets) + (select count(*) from public.visit_evidences)
  + (select count(*) from public.game_snapshots) = 0 and (select count(*) from public.billing_transactions) = 2
  and (select erased_at is not null and auth_user_id is null from public.accounts where id = :'me') and (select count(*) from public.account_identities where account_id = :'me') = 0);
insert into public.shrine_events (id, account_id, event_type, occurred_at, payload_json, canonical_hash, schema_version) values (public.uuid_v7(), :'other', 'prayer_offered', now(), '{}', repeat('9', 64), 1);
select pg_temp.refuse('管理する人が、退会のほかで消す', 'delete from public.shrine_events');
rollback;
