/** 柄の顔つきと、客の好み。絵の上手下手は、どこでも点にしない */
import { CELLS, INKS, NEAR, blobs, even, flat, share, six, type Design } from './kumi';
import { clamp } from './vec';

export const TRAITS = ['warm', 'cool', 'sweet', 'pale', 'vivid', 'calm', 'round', 'face', 'fine'] as const;
export type Trait = (typeof TRAITS)[number];
export const TRAIT_NAME: Record<Trait, string> = { warm: '赤や黄の、明るい色', cool: '青や緑の、涼しい色', sweet: '桃色', pale: '白を残した、淡い柄', vivid: '色の多い、にぎやかな柄', calm: 'すっきりした柄', round: 'ぐるりとそろった、丸い柄', face: '顔の柄', fine: '中に小さな柄のある、細かい細工' };
export type Traits = Record<Trait, number>;
const memo = new WeakMap<Design, Traits>();
export function traitsOf(d: Design): Traits {
  const had = memo.get(d); if (had) return had; const cells = flat(d); let edge = 0, all = 0, rot = 0, drawn = 0; /* 地の色は数えず、描いた所だけで、ぐるりとそろっているかを見る */ const base = INKS.reduce((a, b) => (share(d, b) > share(d, a) ? b : a)); CELLS.forEach((_, i) => { for (const j of NEAR[i]!) { all++; if (cells[i] !== cells[j]) edge++; } if (cells[i] === base) return; const s = six(i); drawn++; rot += s.filter((j) => cells[j] === cells[i]).length / s.length; });
  const busy = edge / all, kinds = INKS.filter((k) => k !== 'white' && share(d, k) > 0.025).length, eyes = blobs(d, 'black') === 2 && even(d) > 0.9, plain = kinds === 0;
  const t: Traits = { warm: clamp(share(d, 'red', 'yellow') / 0.4), cool: clamp(share(d, 'blue', 'green') / 0.36), sweet: clamp(share(d, 'pink') / 0.24), pale: plain ? 0 : clamp((share(d, 'white') - 0.3) / 0.35), vivid: clamp((kinds - 1) / 3), calm: plain ? 0 : clamp((0.52 - busy) / 0.3), round: plain ? 0 : clamp((rot / Math.max(1, drawn) - 0.4) / 0.5), face: eyes ? (share(d, 'red', 'pink') > 0.02 ? 1 : 0.6) : d.inlays?.some((g) => traitsOf(g.d).face > 0.5) ? 0.8 : 0, fine: d.inlays?.length ? clamp(0.55 + 0.12 * d.inlays.length) : 0 };
  memo.set(d, t); return t;
}

export const KINDS = ['child', 'girl', 'worker', 'elder', 'student', 'traveler'] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_NAME: Record<Kind, string> = { child: '近所の子', girl: '娘さん', worker: '職人さん', elder: 'ご隠居', student: '学生さん', traveler: '旅の人' };
/** want 好み、purse 値への鷹揚さ（大きいほど高くても買う）、many 二袋買うことの多さ */
export const FOLK: Record<Kind, { want: Partial<Traits>; purse: number; many: number }> = {
  child: { want: { vivid: 0.35, face: 0.5, warm: 0.25, fine: 0.15 }, purse: -0.1, many: 0.05 },
  girl: { want: { sweet: 0.5, round: 0.25, pale: 0.2, fine: 0.25 }, purse: 0, many: 0.2 },
  worker: { want: { warm: 0.45, calm: 0.35 }, purse: 0, many: 0.3 },
  elder: { want: { calm: 0.4, pale: 0.4, fine: 0.2 }, purse: 0.05, many: 0.25 },
  student: { want: { cool: 0.6, calm: 0.2, fine: 0.15 }, purse: -0.05, many: 0.1 },
  traveler: { want: { round: 0.5, sweet: 0.2, vivid: 0.15, fine: 0.3 }, purse: 0.15, many: 0.4 },
};
/** 0〜1。好みにどれだけ合うか */
export const liking = (k: Kind, d: Design) => { const t = traitsOf(d), w = FOLK[k].want; let s = 0.12; for (const a of TRAITS) s += (w[a] ?? 0) * t[a]; return clamp(s); };
/** いちばん足りない好み */
export const lacking = (k: Kind, d: Design): Trait => { const t = traitsOf(d), w = FOLK[k].want; return TRAITS.filter((a) => a !== 'fine').reduce((b, a) => ((w[a] ?? 0) * (1 - t[a]) > (w[b] ?? 0) * (1 - t[b]) ? a : b), 'warm' as Trait); };
export const loved = (k: Kind, d: Design): Trait => { const t = traitsOf(d), w = FOLK[k].want; return TRAITS.reduce((b, a) => ((w[a] ?? 0) * t[a] > (w[b] ?? 0) * t[b] ? a : b), 'warm' as Trait); };
