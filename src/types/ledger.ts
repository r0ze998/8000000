// 台帳と来歴の型。supabase/migrations の表と、列の名前をそろえる（表では snake_case）

import { GoenId, GoenLevel, KamiId, TreeSpecies } from './index';

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue | undefined };

/** ISO 8601 (UTC) */
export type IsoTime = string;
/** 小文字16進の SHA-256 */
export type Sha256 = string;

// =============================================================================
// だれの記録か
// =============================================================================

/** caip10 は `eip155:1:0x…` のような、チェーンをまたぐアカウントの書き方。いまは使わない */
export type IdentityProvider = 'device_anon' | 'apple' | 'google' | 'email' | 'caip10';

export interface Account {
  id: string;
  authUserId: string | null;
  createdAt: IsoTime;
  erasedAt: IsoTime | null;
}

export interface AccountIdentity {
  id: string;
  accountId: string;
  provider: IdentityProvider;
  subject: string;
  verifiedAt: IsoTime | null;
  createdAt: IsoTime;
}

// =============================================================================
// できごと。書き足すだけで、直さない
// =============================================================================

interface Backfillable {
  /** 台帳ができる前の記録から、あとで補った */
  isBackfilled?: true;
}

/** 前の版で、地図に自分で加えた神社は、名前を書かない。場所と同じく、その人だけのもののため */
export interface ShrineRef {
  shrineId: string;
  shrineName?: string;
  isCustom?: true;
  isMemorial?: true;
}

export interface EventPayloads {
  visit_recorded: ShrineRef & Backfillable;
  prayer_offered: { prayerType: string; durationSec: number; treeAssetId?: string } & Backfillable;
  tree_planted: { assetId: string; species: TreeSpecies; variety: number; height: number; growth: number } & Backfillable;
  tree_grown: { assetId: string; height: number; growth: number; stage: string } & Backfillable;
  yashiro_received: { assetId: string; visitEventId?: string; shrineId: string; shrineName: string } & Backfillable;
  goen_promoted: { assetId: string; visitEventId?: string; goenId: GoenId; level: GoenLevel; shrines: number } & Backfillable;
  ujigami_chosen: ShrineRef & { kamiId: KamiId } & Backfillable;
}
export type ShrineEventType = keyof EventPayloads;

export type ShrineEvent = {
  [T in ShrineEventType]: {
    id: string;
    eventType: T;
    occurredAt: IsoTime;
    payloadJson: EventPayloads[T];
    /** id、種類、時刻、中身、版をならべた正規化 JSON の SHA-256 */
    canonicalHash: Sha256;
    schemaVersion: number;
  };
}[ShrineEventType];

// =============================================================================
// 参拝の証拠。緯度と経度は持たない
// =============================================================================

export type VerificationMethod = 'gps' | 'qr' | 'manual';
export type EvidenceGrade = 'verified_gps' | 'verified_qr' | 'self_reported';

/** 着いたかを確かめたときの、距離と誤差。測った場所そのものは、ここに来る前に捨てる */
export interface ArrivalReading {
  distanceM: number;
  accuracyM: number;
}

export interface VisitEvidence {
  id: string;
  visitEventId: string;
  shrineId: string;
  verificationMethod: VerificationMethod;
  distanceM: number | null;
  accuracyM: number | null;
  evidenceGrade: EvidenceGrade;
  /** 塩つきのハッシュ。中身を見せずに公開でき、あとで塩を示せば確かめられる */
  commitmentHash: Sha256;
}

/** サーバーだけが書く列 */
export interface ServerEvidence extends VisitEvidence {
  accountId: string;
  serverReceivedAt: IsoTime;
  /** 将来の署名（EAS など）。いまは空 */
  serverAttestationSig: string | null;
}

// =============================================================================
// 来歴
// =============================================================================

export type AssetKind = 'visit' | 'tree' | 'yashiro' | 'goen';

/** そのままトークンのメタデータに移せる形。絵の場所だけは、発行するときに足す */
export interface AssetSpec {
  specVersion: number;
  kind: AssetKind;
  name: string;
  description: string;
  attributes: Array<{ trait_type: string; value: string | number }>;
}

export interface ProvenanceAsset {
  id: string;
  assetKind: AssetKind;
  /** 端末の中の記録と結ぶ番号。木は、端末だけが対応を知る番号に置きかえる */
  localRefId: string;
  /** もとになったできごと */
  sourceEventId: string;
  /** もとになった参拝の証拠。木には無い */
  evidenceId: string | null;
  canonicalSpecJson: AssetSpec;
  specHash: Sha256;
  /** false は、人に渡せない（Soulbound） */
  transferable: boolean;
  mintEligible: boolean;
}

export type AnchorKind = 'eas_offchain' | 'merkle_leaf' | 'erc5192' | 'erc721' | 'starknet_nft';

/** 将来の置き場所。アプリからは書かない */
export interface ChainAnchor {
  id: string;
  assetId: string;
  chainCaip2: string;
  anchorKind: AnchorKind;
  contractOrSchema: string | null;
  tokenOrUid: string | null;
  merkleRoot: string | null;
  txHash: string | null;
  status: 'pending' | 'anchored' | 'failed' | 'revoked';
  anchoredAt: IsoTime | null;
}

// =============================================================================
// 端末の中の台帳
// =============================================================================

export interface Ledger {
  version: 1;
  /** 塩のもと。端末の外へ出さない */
  secret: string;
  events: ShrineEvent[];
  evidences: VisitEvidence[];
  assets: ProvenanceAsset[];
  /** 端末の記録の番号から、できごとか来歴の番号へ。木の種を含むので、外へ出さない */
  refs: Record<string, string>;
  /** 来歴の番号ごとの、書きとめた育ち具合 */
  growths: Record<string, number>;
}
