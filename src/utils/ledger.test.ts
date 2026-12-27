import { webcrypto } from 'crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import { STORAGE_KEYS } from '../constants';
import { GameState, Ritual, Shrine } from '../types';
import { JsonValue, Ledger, ShrineEventType } from '../types/ledger';
import { hashJson, sha256 } from './canonical';
import { parseGameState } from './gameStorage';
import { readArrival } from './geoUtils';
import { hash } from './hash';
import { assertPublic, createLedger, PRIVATE_KEYS, recordState, toUploadRows } from './ledger';
import { exportBackup, readBackup } from './backup';
import { clearLedger, loadLedger, noteInLedger, restoreLedger } from './ledgerStore';
import { completeRitual, createInitialState, recordVisit } from './shrineGame';
import { sanitizeGameState } from './snapshot';
import { chooseUjigami, writeVisitWord } from './ujigami';

const DAY = 86400000;
const START = new Date(2027, 0, 5, 8).getTime();
const WORD = '母の手術がうまくいきますように';
const HOME = { lat: 35.123456, lng: 139.654321 };

const shrine = (id: string, name: string, isCustom = false): Shrine => ({
  id, name, location: { ...HOME, address: isCustom ? '秘密の町1-2-3' : '東京都' }, ...(isCustom && { isCustom })
});
const MEIJI = shrine('Q287165', '明治神宮');
const YASUKUNI = shrine('Q219810', '靖国神社');
const YARD = shrine('custom_1', '山田家の屋敷神', true);
const inari = (n: number) => shrine(`inari${n}`, `${n}丁目稲荷神社`);

const ritual = (startedAt: number, over: Partial<Ritual> = {}): Ritual => ({
  prayerType: 'gratitude', startedAt, duration: 90, breaths: 6, question: '次の誕生日の自分に、何と言いますか', word: WORD, ...over
});
const pray = (state: GameState, at: number, over: Partial<Ritual> = {}) =>
  (completeRitual(state, ritual(at, over)) as { state: GameState }).state;
const visit = (state: GameState, place: Shrine, at: number) =>
  (recordVisit(state, place, at, () => 0) as { state: GameState }).state;

/** 参拝して、着いたときの距離と一緒に台帳へ書く */
const visitAndRecord = async (state: GameState, ledger: Ledger, place: Shrine, at: number) => {
  const next = visit(state, place, at);
  const reading = readArrival({ lat: HOME.lat + 0.001, lng: HOME.lng, accuracy: 12.4 }, place.location);
  const arrival = { visitId: (next.visits[next.visits.length - 1] as { id: string }).id, reading };
  return { state: next, ledger: await recordState(ledger, next, { now: at, arrival }) };
};

const typesOf = (ledger: Ledger): ShrineEventType[] => ledger.events.map(event => event.eventType);
const findAsset = (ledger: Ledger, localRefId: string) => ledger.assets.find(asset => asset.localRefId === localRefId);

/** 言葉、場所、自分で加えた神社、氏神さまの入った記録 */
const play = async () => {
  let state: GameState = { ...createInitialState(), customShrines: [YARD], birth: { year: 1990, month: 2, date: 15, seenYear: 2027 } };
  let ledger = createLedger('ab'.repeat(32));
  const go = async (place: Shrine, at: number) => {
    ({ state, ledger } = await visitAndRecord(state, ledger, place, at));
  };
  state = pray(state, START);
  ledger = await recordState(ledger, state, { now: START });
  const treeId = state.prayers[0]?.treeId;
  for (let day = 1; day <= 4; day += 1) {
    state = pray(state, START + day * DAY, { treeId: state.prayers[0]?.treeId });
    ledger = await recordState(ledger, state, { now: START + day * DAY });
  }
  await go(MEIJI, START + 5 * DAY);
  await go(YASUKUNI, START + 6 * DAY);
  await go(YARD, START + 7 * DAY);
  for (let n = 1; n <= 3; n += 1) await go(inari(n), START + (7 + n) * DAY);
  state = chooseUjigami(state, { shrineId: YARD.id, shrineName: YARD.name }, START + 11 * DAY, { kamiId: 'ubusuna', kamiName: '山田の神' });
  state = writeVisitWord(state, state.visits[0]?.id as string, '玉砂利の音がした', '何が聞こえましたか');
  ledger = await recordState(ledger, state, { now: START + 11 * DAY });
  return { state, ledger, treeId };
};

beforeEach(() => {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
  localStorage.clear();
});

test('祈り、木、参拝、写し、ご縁、氏神さまを、1度ずつ書きとめる', async () => {
  const { state, ledger } = await play();
  const count = (type: ShrineEventType) => typesOf(ledger).filter(item => item === type).length;
  expect(count('prayer_offered')).toBe(5);
  expect(count('tree_planted')).toBe(1);
  expect(count('tree_grown')).toBe(4);
  expect(count('visit_recorded')).toBe(6);
  expect(count('yashiro_received')).toBe(1);
  // 土地の神さまの祠、稲荷の祠と社
  expect(count('goen_promoted')).toBeGreaterThanOrEqual(3);
  expect(count('ujigami_chosen')).toBe(1);
  expect(ledger.events.find(event => event.eventType === 'tree_grown' && event.payloadJson.growth === 5)?.payloadJson).toMatchObject({ stage: '成木' });
  // 同じ記録から何度呼んでも増えない
  expect(await recordState(ledger, state, { now: START + 20 * DAY })).toBe(ledger);
});

test('書いた言葉も、生の位置も、その人だけが分かることも、外へ出る行に入らない', async () => {
  const { state, ledger } = await play();
  const rows = toUploadRows(ledger, '01900000-0000-7000-8000-000000000001');
  const text = JSON.stringify(rows);
  const seed = hash(`${START}/${WORD}`).toString(36);
  expect(state.prayers[0]?.treeId).toContain(seed);
  [WORD, '玉砂利', '誕生日', '35.12', '139.65', '秘密の町', '山田', ledger.secret, seed, String(hash(`${START}/${WORD}`))].forEach(secret =>
    expect(text).not.toContain(secret)
  );
  // 番号とハッシュは乱数なので、たまたま同じ数字が並ぶことがある
  expect(text.replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}|[0-9a-f]{64}/g, '')).not.toContain('1990');
  Object.values(rows).flat().forEach(row => expect(() => assertPublic(row)).not.toThrow());
});

test('言葉や位置が違っても、ハッシュのもとになる中身は変わらない', async () => {
  const run = async (word: string, place: Shrine) => {
    const state = visit(pray(createInitialState(), START, { word }), place, START + DAY);
    const ledger = await recordState(createLedger('cd'.repeat(32)), state, { now: START });
    // 番号ごとに違うものを除くと、残りは同じ
    return JSON.stringify([ledger.events.map(event => event.payloadJson), ledger.assets.map(asset => asset.canonicalSpecJson)])
      .replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, 'id').replace(/"[0-9a-f]{64}"/g, 'hash');
  };
  const far = { ...MEIJI, location: { lat: 1.5, lng: 2.5, address: '別の町' } };
  expect(await run(WORD, MEIJI)).toBe(await run('別の言葉', far));
});

test('まちがえて書こうとしても、見張りが止める', () => {
  PRIVATE_KEYS.forEach(key => expect(() => assertPublic({ a: [{ [key.toUpperCase()]: 1 }] })).toThrow());
  expect(() => assertPublic({ id: 'tree-sakura1-34-abc' })).toThrow();
});

test('確かめた参拝だけが、証を持つ。慰霊の神社と自分で加えた神社は、発行の対象にしない', async () => {
  const { state, ledger } = await play();
  const look = (place: Shrine) => {
    const id = state.visits.find(item => item.shrineId === place.id)?.id as string;
    return { evidence: ledger.evidences.find(item => item.shrineId === place.id), asset: findAsset(ledger, id) };
  };
  expect(look(MEIJI).evidence).toMatchObject({ verificationMethod: 'gps', distanceM: 111, accuracyM: 12, evidenceGrade: 'verified_gps' });
  expect(look(MEIJI).asset).toMatchObject({ mintEligible: true, transferable: false });
  expect(look(YASUKUNI).evidence?.evidenceGrade).toBe('verified_gps');
  expect(look(YASUKUNI).asset?.mintEligible).toBe(false);
  expect(look(YARD).evidence?.evidenceGrade).toBe('self_reported');
  expect(look(YARD).asset?.mintEligible).toBe(false);
  expect(findAsset(ledger, 'yashiro-Q287165')?.mintEligible).toBe(true);
  expect(findAsset(ledger, 'goen-inari-2')?.mintEligible).toBe(true);
  expect(ledger.assets.every(asset => !asset.transferable)).toBe(true);
});

test('ハッシュは中身から計算し直せて、証拠の約束は塩を示すと確かめられる', async () => {
  const { ledger, state } = await play();
  for (const { canonicalHash, ...body } of ledger.events) expect(await hashJson(body as unknown as JsonValue)).toBe(canonicalHash);
  for (const asset of ledger.assets) expect(await hashJson(asset.canonicalSpecJson as unknown as JsonValue)).toBe(asset.specHash);
  const { commitmentHash, ...measured } = ledger.evidences[0] as Ledger['evidences'][number];
  const occurredAt = new Date(state.visits[0]?.timestamp as number).toISOString();
  const salt = await sha256(`${ledger.secret}/${measured.id}`);
  expect(await hashJson({ ...measured, occurredAt, salt })).toBe(commitmentHash);
  expect(await hashJson({ ...measured, occurredAt })).not.toBe(commitmentHash);
});

test('台帳の無かった記録から補える。記録は変えず、確かめていない参拝は自己申告にする', async () => {
  const { state } = await play();
  const old = JSON.parse(JSON.stringify(state));
  delete old.birth;
  delete old.ujigami;
  // 木が1本ずつ分かれていなかった頃の記録
  old.inventory['pine-1'] = 2;
  const loaded = parseGameState(old) as GameState;
  const before = JSON.stringify(loaded);
  const ledger = await recordState(createLedger(), loaded, { now: START + 100 * DAY, isBackfill: true });
  expect(JSON.stringify(loaded)).toBe(before);
  expect(ledger.events.every(event => event.payloadJson.isBackfilled)).toBe(true);
  expect(ledger.events.filter(event => event.eventType === 'visit_recorded')).toHaveLength(6);
  expect(ledger.events.find(event => event.eventType === 'visit_recorded')?.occurredAt).toBe(new Date(START + 5 * DAY).toISOString());
  expect(ledger.evidences.every(item => item.evidenceGrade === 'self_reported' && item.distanceM === null)).toBe(true);
  expect(ledger.assets.filter(asset => asset.assetKind !== 'tree').some(asset => asset.mintEligible)).toBe(false);
  // もとの祈りが残っている木だけが対象
  const trees = ledger.assets.filter(asset => asset.assetKind === 'tree');
  expect(trees.map(tree => tree.mintEligible).sort()).toEqual([false, false, true]);
  expect(await recordState(createLedger(), createInitialState(), { now: START })).toMatchObject({ events: [], assets: [] });
});

test('端末に保存し、続きから書き足し、消したあとは残らない', async () => {
  const first = pray(createInitialState(), START);
  // 続けて呼んでも、前の分を失わない
  await Promise.all([noteInLedger(first), noteInLedger(pray(first, START + DAY))]);
  const ledger = loadLedger() as Ledger;
  expect(typesOf(ledger).filter(type => type === 'prayer_offered')).toHaveLength(2);
  expect(localStorage.getItem(STORAGE_KEYS.LEDGER)).not.toContain(WORD);
  await clearLedger();
  expect(loadLedger()).toBeNull();
  // 壊れていたら、記録から作り直す
  localStorage.setItem(STORAGE_KEYS.LEDGER, '{"version":1}');
  await noteInLedger(first, { isBackfill: true });
  expect(loadLedger()?.events.length).toBeGreaterThan(0);
});

test('控えのファイルで新しい端末に移っても、参拝の証拠と来歴が残る', async () => {
  const { state, ledger } = await play();
  localStorage.setItem(STORAGE_KEYS.LEDGER, JSON.stringify(ledger));
  const texts: string[] = [];
  const RealFile = globalThis.File;
  globalThis.File = class { constructor(parts: string[]) { texts.push(parts.join('')); } } as unknown as typeof File;
  URL.createObjectURL = jest.fn(() => 'blob:x');
  URL.revokeObjectURL = jest.fn();
  const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  await exportBackup(state, '杜');
  globalThis.File = RealFile;
  click.mockRestore();
  localStorage.clear();

  // 新しい端末で、先に少し遊んでいた
  await noteInLedger(pray(createInitialState(), START + 50 * DAY));
  const backup = await readBackup({ text: async () => texts[0] } as unknown as File);
  await restoreLedger(backup.ledger);
  await noteInLedger(parseGameState(backup.game) as GameState, { isBackfill: true });
  expect(loadLedger()).toEqual(ledger);
});

test('古い控え、壊れた台帳、台帳の無い控えでは、いまの台帳を保つ', async () => {
  const { state, ledger } = await play();
  await restoreLedger(ledger);
  await noteInLedger(pray(state, START + 30 * DAY));
  const longer = localStorage.getItem(STORAGE_KEYS.LEDGER);
  expect(longer).not.toBe(JSON.stringify(ledger));
  await restoreLedger(ledger);
  await restoreLedger(undefined);
  const other = (await play()).ledger;
  const edit = (change: (copy: Ledger) => void) => {
    const copy = JSON.parse(JSON.stringify(other)) as Ledger;
    change(copy);
    return restoreLedger(copy);
  };
  await edit(copy => { (copy.events[0] as { occurredAt: string }).occurredAt = new Date(0).toISOString(); });
  await edit(copy => { (copy.evidences[0] as { distanceM: number }).distanceM = 1; });
  await edit(copy => { (copy.assets[0] as Ledger['assets'][number]).canonicalSpecJson.name = '別の名'; });
  await edit(copy => { (copy.events[0] as unknown as { payloadJson: object }).payloadJson = { word: WORD }; });
  await edit(copy => { copy.events = [null] as unknown as Ledger['events']; });
  expect(localStorage.getItem(STORAGE_KEYS.LEDGER)).toBe(longer);
  await restoreLedger(other);
  expect(loadLedger()).toEqual(other);
});

test('台帳に書けなくても、投げずに終わる', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
  await expect(noteInLedger(pray(createInitialState(), START))).resolves.toBeUndefined();
  expect(warn).toHaveBeenCalled();
  warn.mockRestore();
});

test('クラウドの控えは、言葉などを除いても読み戻せる。言葉から決まる木の種は替える', async () => {
  const { state, ledger } = await play();
  const safe = await sanitizeGameState({ ...state, treeNames: { [state.prayers[0]?.treeId as string]: '母の桜' } }, ledger.secret);
  const text = JSON.stringify(safe);
  [WORD, '玉砂利', '誕生日', '35.12', '秘密の町', '山田', '母の桜', '1990', hash(`${START}/${WORD}`).toString(36)].forEach(secret => expect(text).not.toContain(secret));
  const loaded = parseGameState(JSON.parse(text)) as GameState;
  expect(loaded).toEqual(safe);
  expect(loaded.culturalCapital).toBe(state.culturalCapital);
  expect(loaded.visits).toHaveLength(state.visits.length);
  expect(new Set(loaded.prayers.map(prayer => prayer.treeId)).size).toBe(1);
  expect(Object.keys(loaded.inventory)).toHaveLength(Object.keys(state.inventory).length);
});

describe('表とそろっている', () => {
  const FIXTURE = 'scripts/db-test/ledger.json';
  const folder = 'supabase/migrations';
  const sql = readdirSync(folder).sort().map(file => readFileSync(`${folder}/${file}`, 'utf8')).join('\n');
  const columnsOf = (table: string) => (new RegExp(`grant insert \\(([^)]+)\\)[^;]*? on public\\.${table} `).exec(sql)?.[1] ?? '').split(/,\s*/).sort();

  test('送る行の列は、利用者が書ける列と同じ', async () => {
    const rows = toUploadRows((await play()).ledger, '01900000-0000-7000-8000-000000000001');
    Object.entries(rows).forEach(([table, items]) => items.forEach(row => expect(Object.keys(row).sort()).toEqual(columnsOf(table))));
    // scripts/db-test が表に流しこむ見本。作り直すときは、消してからこのテストを走らせる
    if (!existsSync(FIXTURE)) writeFileSync(FIXTURE, `${JSON.stringify(rows, null, 1)}\n`);
    const fixture = JSON.parse(readFileSync(FIXTURE, 'utf8')) as typeof rows;
    Object.entries(rows).forEach(([table, items]) =>
      expect(Object.keys(fixture[table as keyof typeof rows][0] as object).sort()).toEqual(Object.keys(items[0] as object).sort())
    );
  });

  test('書いてはいけない鍵と、慰霊の神社の見分け方が同じ', () => {
    expect(sql).toContain(`"^(${PRIVATE_KEYS.join('|')})$"`);
    const rule = /return \/(.+)\/\.test/.exec(readFileSync('src/constants/memorialShrines.ts', 'utf8').replace(/=>\s*/, '=> return '))?.[1];
    expect(rule).toBeTruthy();
    expect(sql).toContain(`'${rule}'`);
  });
});
