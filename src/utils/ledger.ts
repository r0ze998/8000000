// 台帳。遊びの記録（GameState）から、できごとと来歴を書き足していく。画面にも保存にも触れない。
//
// 「記録にあって台帳に無いもの」を足す形にしてあるので、何度呼んでも増えず、書きそびれてもあとで追いつく。
// 台帳ができる前の記録も、同じ関数で補える。
//
// 木の番号の中の種は、祈りの時刻と言葉から決まる。時刻と一緒に外へ出すと、言葉を総当たりで当てられるので、
// 種も木の番号も、できごとと来歴には書かない

import { getGoen, getGoenLevel, getGoenPartName, GOEN_LEVELS, toGoenPart } from '../constants/goen';
import { getGreatShrine } from '../constants/greatShrines';
import { isMemorialShrine } from '../constants/memorialShrines';
import { toPublicPrayerType } from '../constants/prayerTypes';
import { getTreeStage, getVariety, isTreeId, parseTree, TreeLook } from '../constants/trees';
import { GameState, PartId, TreeId } from '../types';
import {
  ArrivalReading,
  AssetKind,
  AssetSpec,
  EventPayloads,
  JsonValue,
  Ledger,
  ProvenanceAsset,
  ShrineEvent,
  ShrineEventType,
  ShrineRef,
  VisitEvidence
} from '../types/ledger';
import { createSecret, createUuidV7, hashJson, sha256 } from './canonical';
import { countGoen, findTreePrayers, findYashiroVisit, listGoenVisits } from './shrineGame';

export const LEDGER_SCHEMA_VERSION = 1;
const SPEC_VERSION = 1;

export const createLedger = (secret: string = createSecret()): Ledger => ({
  version: 1,
  secret,
  events: [],
  evidences: [],
  assets: [],
  refs: {},
  growths: {}
});

// =============================================================================
// 外へ出してはいけないもの
// =============================================================================

/** DB の has_private_key と同じ並び */
export const PRIVATE_KEYS = [
  'word', 'question', 'lat', 'lng', 'latitude', 'longitude', 'coords', 'address', 'birth', 'treeid', 'treenames', 'seed', 'secret', 'salt', 'vows', 'mourning'
];

/** 決めごとの見張り。書き方を間違えても、言葉や場所が台帳に入る前に止める */
export const assertPublic = (value: unknown): void => {
  if (typeof value === 'string' && isTreeId(value)) throw new Error('木の番号は台帳に書けません');
  if (typeof value !== 'object' || value === null) return;
  Object.entries(value).forEach(([key, item]) => {
    if (PRIVATE_KEYS.includes(key.toLowerCase())) throw new Error(`${key} は台帳に書けません`);
    assertPublic(item);
  });
};

const toIso = (time: number) => new Date(time).toISOString();

/** 自分で地図に加えた神社 */
export const isCustomShrine = (state: GameState, shrineId: string): boolean =>
  shrineId.startsWith('custom_') || state.customShrines.some(shrine => shrine.id === shrineId);

const describeShrine = (state: GameState, shrineId: string, shrineName: string): ShrineRef => ({
  shrineId,
  ...(isCustomShrine(state, shrineId) ? { isCustom: true as const } : { shrineName }),
  ...(isMemorialShrine(shrineName) && { isMemorial: true as const })
});

/** 種は木の一生を通して変わらないので、育って番号が変わっても同じ鍵になる */
const toTreeKey = ({ species, seed }: TreeLook) => `tree:${species}/${seed.toString(36)}`;

const listOwned = (state: GameState): PartId[] =>
  Array.from(new Set([...state.placed.map(item => item.partId), ...(Object.keys(state.inventory) as PartId[])]));

/** 塩は証拠ごとに違うので、1つを明かしても、ほかの中身は分からない */
const commitEvidence = async (secret: string, measured: Omit<VisitEvidence, 'commitmentHash'>, occurredAt: string) =>
  hashJson({ ...measured, occurredAt, salt: await sha256(`${secret}/${measured.id}`) });

export interface RecordOptions {
  now: number;
  /** 台帳ができる前の記録や、読み込んだ控えから補う */
  isBackfill?: boolean;
  /** 着いたことを確かめた参拝の番号と、そのときの距離と誤差 */
  arrival?: { visitId: string; reading: ArrivalReading };
}

/** 台帳に無いものを書き足す。足すものが無ければ、同じ台帳を返す */
export const recordState = async (ledger: Ledger, state: GameState, { now, isBackfill, arrival }: RecordOptions): Promise<Ledger> => {
  const next: Ledger = {
    ...ledger,
    events: [...ledger.events],
    evidences: [...ledger.evidences],
    assets: [...ledger.assets],
    refs: { ...ledger.refs },
    growths: { ...ledger.growths }
  };
  const { refs } = next;
  const evidenceOf = new Map(next.evidences.map(evidence => [evidence.visitEventId, evidence]));

  const addEvent = async <T extends ShrineEventType>(eventType: T, time: number, payload: EventPayloads[T]): Promise<string> => {
    const payloadJson = { ...payload, ...(isBackfill && { isBackfilled: true as const }) };
    assertPublic(payloadJson);
    const body = { id: createUuidV7(now), eventType, occurredAt: toIso(time), payloadJson, schemaVersion: LEDGER_SCHEMA_VERSION };
    // 番号には乱数が入るので、公開したハッシュから中身を当てられない
    const canonicalHash = await hashJson(body as unknown as JsonValue);
    next.events.push({ ...body, canonicalHash } as unknown as ShrineEvent);
    return body.id;
  };

  const addAsset = async (
    id: string,
    kind: AssetKind,
    localRefId: string,
    sourceEventId: string,
    { evidence, isEligible }: { evidence: VisitEvidence | null; isEligible: boolean },
    spec: Pick<AssetSpec, 'name' | 'description'>,
    traits: Record<string, string | number>
  ) => {
    const canonicalSpecJson: AssetSpec = {
      specVersion: SPEC_VERSION,
      kind,
      ...spec,
      attributes: Object.entries(traits).map(([trait_type, value]) => ({ trait_type, value }))
    };
    assertPublic(canonicalSpecJson);
    const asset: ProvenanceAsset = {
      id,
      assetKind: kind,
      localRefId,
      sourceEventId,
      evidenceId: evidence?.id ?? null,
      canonicalSpecJson,
      specHash: await hashJson(canonicalSpecJson as unknown as JsonValue),
      transferable: false,
      mintEligible: isEligible
    };
    next.assets.push(asset);
  };

  // --- 参拝 ---
  for (const visit of state.visits) {
    const key = `visit:${visit.id}`;
    if (refs[key]) continue;
    const shrine = describeShrine(state, visit.shrineId, visit.shrineName);
    const eventId = await addEvent('visit_recorded', visit.timestamp, shrine);
    refs[key] = eventId;

    const reading = arrival?.visitId === visit.id ? arrival.reading : null;
    const measured = {
      id: createUuidV7(now),
      visitEventId: eventId,
      shrineId: visit.shrineId,
      verificationMethod: reading ? ('gps' as const) : ('manual' as const),
      distanceM: reading?.distanceM ?? null,
      accuracyM: reading?.accuracyM ?? null,
      // 自分で加えた神社は、比べる場所も自分で決めている。確かめたことにはならない
      evidenceGrade: reading && !shrine.isCustom ? ('verified_gps' as const) : ('self_reported' as const)
    };
    const evidence: VisitEvidence = { ...measured, commitmentHash: await commitEvidence(ledger.secret, measured, toIso(visit.timestamp)) };
    next.evidences.push(evidence);
    evidenceOf.set(eventId, evidence);

    await addAsset(
      createUuidV7(now),
      'visit',
      visit.id,
      eventId,
      { evidence, isEligible: evidence.evidenceGrade !== 'self_reported' && !shrine.isMemorial },
      { name: `${shrine.shrineName ?? '地図にない神社'}への参拝`, description: 'この神社に参拝した記録' },
      { shrine_id: visit.shrineId, visited_at: toIso(visit.timestamp) }
    );
  }
  const getEvidence = (visitId: string) => evidenceOf.get(refs[`visit:${visitId}`] ?? '') ?? null;
  const isVerified = (evidence: VisitEvidence | null) => evidence !== null && evidence.evidenceGrade !== 'self_reported';

  // --- 写し ---
  for (const partId of listOwned(state)) {
    const shrine = getGreatShrine(partId);
    if (!shrine || refs[partId]) continue;
    const visit = findYashiroVisit(state, shrine);
    const evidence = visit ? getEvidence(visit.id) : null;
    const time = visit?.timestamp ?? now;
    const assetId = createUuidV7(now);
    const visitEventId = evidence?.visitEventId;
    const eventId = await addEvent('yashiro_received', time, {
      assetId,
      shrineId: shrine.id,
      shrineName: shrine.name,
      ...(visitEventId && { visitEventId })
    });
    await addAsset(
      assetId,
      'yashiro',
      partId,
      eventId,
      { evidence, isEligible: isVerified(evidence) && !isMemorialShrine(shrine.name) },
      { name: `${shrine.name}の写し`, description: '参拝して授かった、社の写し' },
      { shrine_id: shrine.id, received_at: toIso(time) }
    );
    refs[partId] = assetId;
  }

  // --- ご縁。段ごとに、届いたときの参拝へ結ぶ ---
  for (const [goenId, shrines] of Array.from(countGoen(state.visits))) {
    const reached = GOEN_LEVELS.filter(({ level }) => level <= getGoenLevel(shrines) && !refs[toGoenPart(goenId, level)]);
    if (!reached.length) continue;
    const visits = listGoenVisits(state.visits, goenId);
    for (const { level, shrines: needed } of reached) {
      const partId = toGoenPart(goenId, level);
      const counted = visits.slice(0, needed);
      const visit = counted[needed - 1];
      if (!visit) continue;
      const evidence = getEvidence(visit.id);
      const assetId = createUuidV7(now);
      const eventId = await addEvent('goen_promoted', visit.timestamp, {
        assetId,
        goenId,
        level,
        shrines: needed,
        ...(evidence && { visitEventId: evidence.visitEventId })
      });
      await addAsset(
        assetId,
        'goen',
        partId,
        eventId,
        // 数えた参拝がすべて確かめられているときだけ
        { evidence, isEligible: counted.every(({ id }) => isVerified(getEvidence(id))) },
        { name: getGoenPartName(getGoen(goenId), level), description: '同じ神さまの社をめぐって育った、ご縁の社' },
        { goen_id: goenId, level, reached_at: toIso(visit.timestamp) }
      );
      refs[partId] = assetId;
    }
  }

  // --- 木 ---
  for (const treeId of listOwned(state).filter((id): id is TreeId => isTreeId(id))) {
    const look = parseTree(treeId) as TreeLook;
    const key = toTreeKey(look);
    if (refs[key]) continue;
    const planted = findTreePrayers(state, treeId)[0]?.timestamp;
    const time = planted ?? now;
    const assetId = createUuidV7(now);
    const { species, variety, height, growth, seed } = look;
    const eventId = await addEvent('tree_planted', time, { assetId, species, variety, height, growth });
    await addAsset(
      assetId,
      'tree',
      `tree-ref-${(await sha256(`${ledger.secret}/${key}`)).slice(0, 32)}`,
      eventId,
      // もとの祈りが残っていない木は、いつ植えたかを示せない
      { evidence: null, isEligible: planted !== undefined },
      { name: getVariety(look).name, description: '祈りから育った、1本ずつ違う木' },
      {
        species,
        variety,
        planted_at: toIso(time),
        // 枝ぶりの約束。姿を公開すると決めたときに、種と塩を示せば確かめられる
        look_commitment: await hashJson({ seed, salt: await sha256(`${ledger.secret}/${assetId}`) })
      }
    );
    refs[key] = assetId;
    next.growths[assetId] = growth;
  }

  // --- 祈り ---
  for (const prayer of state.prayers) {
    const key = `prayer:${prayer.id}`;
    if (refs[key]) continue;
    const look = prayer.treeId && parseTree(prayer.treeId);
    const treeAssetId = look ? refs[toTreeKey(look)] : undefined;
    refs[key] = await addEvent('prayer_offered', prayer.timestamp, {
      prayerType: toPublicPrayerType(prayer.prayerType),
      durationSec: Math.round(prayer.duration),
      ...(treeAssetId && { treeAssetId })
    });
  }

  // --- 木が育った ---
  for (const treeId of listOwned(state).filter((id): id is TreeId => isTreeId(id))) {
    const look = parseTree(treeId) as TreeLook;
    const assetId = refs[toTreeKey(look)] as string;
    if (look.growth <= (next.growths[assetId] ?? 0)) continue;
    const prayers = findTreePrayers(state, treeId);
    await addEvent('tree_grown', prayers[prayers.length - 1]?.timestamp ?? now, {
      assetId,
      height: look.height,
      growth: look.growth,
      stage: getTreeStage(look.growth).label
    });
    next.growths[assetId] = look.growth;
  }

  // --- 氏神さま ---
  if (state.ujigami) {
    const { shrineId, shrineName, kamiId, since } = state.ujigami;
    const key = `ujigami:${shrineId}/${kamiId}/${since}`;
    if (!refs[key]) {
      // 神さまだけを替えたときも、決めた時刻は変わらない
      const isChanged = Object.keys(refs).some(other => other.startsWith(`ujigami:${shrineId}/`) && other.endsWith(`/${since}`));
      refs[key] = await addEvent('ujigami_chosen', isChanged ? now : since, { ...describeShrine(state, shrineId, shrineName), kamiId });
    }
  }

  return next.events.length > ledger.events.length ? next : ledger;
};

/** 控えから読んだ台帳が、書いたときのままか。1つでも合わなければ使わない */
export const isIntact = async ({ secret, events, evidences, assets }: Ledger): Promise<boolean> => {
  try {
    [...events, ...evidences, ...assets].forEach(assertPublic);
    const times = new Map(events.map(event => [event.id, event.occurredAt]));
    const checks = [
      ...events.map(async ({ canonicalHash, ...body }) => (await hashJson(body as unknown as JsonValue)) === canonicalHash),
      ...evidences.map(
        async ({ commitmentHash, ...measured }) =>
          (await commitEvidence(secret, measured, times.get(measured.visitEventId) as string)) === commitmentHash
      ),
      ...assets.map(async asset => times.has(asset.sourceEventId) && (await hashJson(asset.canonicalSpecJson as unknown as JsonValue)) === asset.specHash)
    ];
    return (await Promise.all(checks)).every(Boolean);
  } catch {
    return false;
  }
};

// =============================================================================
// 送る形
// =============================================================================

type Row = Record<string, unknown>;

const toRow = (value: object): Row =>
  Object.fromEntries(Object.entries(value).map(([key, item]) => [key.replace(/[A-Z]/g, char => `_${char.toLowerCase()}`), item]));

/** 表に入れる行。塩のもとと、端末の記録との対応は含めない。いまはどこにも送っていない */
export const toUploadRows = (
  { events, evidences, assets }: Ledger,
  accountId: string
): { shrine_events: Row[]; visit_evidences: Row[]; provenance_assets: Row[] } => {
  const pack = (items: object[]) => {
    items.forEach(assertPublic);
    return items.map(item => ({ ...toRow(item), account_id: accountId }));
  };
  return { shrine_events: pack(events), visit_evidences: pack(evidences), provenance_assets: pack(assets) };
};
