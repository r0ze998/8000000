/** 芯C「土地を読む」。日なた、木陰、水の流れを読み、根づく所へ植える。木が育つと影が伸び、次の居場所が変わる */
import { BANK, N, W, cell, gap, land, lay, near, xOf, yOf, type Hand, type Land, type Put, type Trial } from './land';
import { dice } from './rng';
/** moss 苔：半日陰で湿り、水は溜まらず、人に踏まれない　maple 楓：日なたで湿り　iris あやめ：水ぎわで日なた　stone 石：水を分ける。育たない */
export type Plant = 'moss' | 'maple' | 'iris' | 'stone';
export const PLANTS: readonly Plant[] = ['moss', 'maple', 'iris', 'stone'];
export type Wet = 0 | 1 | 2;
export interface Tsuchi { land: Land; /** 土地の高さ */ high: readonly number[]; /** 湧き水の出る升 */ springs: readonly number[]; /** 人の通り道 */ trod: readonly boolean[]; puts: readonly Put<Plant>[]; /** 頼まれた場所と、そこに欲しい物 */ asks: readonly { at: number; kind: Plant }[]; /** 置いた物の育ち。0〜3 */ size: readonly number[]; round: number }
/** 水は一番低い隣へ流れ、石と木と土手の手前で向きを変える。湧き水ごとの流れを順に返す */
export function streams(s: Pick<Tsuchi, 'land' | 'high' | 'springs' | 'puts'>): number[][] {
  const wall: boolean[] = s.land.ground.map((g) => g === 'tree' || g === 'bank'), run = new Set<number>(); wall[s.land.shrine] = true; for (const p of s.puts) if (p.kind === 'stone' || p.kind === 'maple') wall[p.at] = true;
  return s.springs.map((q) => { const o: number[] = []; let i: number = q; for (let k = 0; k < 40; k++) { o.push(i); if (run.has(i)) break; run.add(i); let b = -1, m = Infinity; for (const [dx, dy] of [[0, 1], [-1, 1], [1, 1], [-1, 0], [1, 0]] as const) { const x = xOf(i) + dx, y = yOf(i) + dy; if (x < 0 || x >= W || y > 10) continue; const j = cell(x, y); if (!wall[j] && !run.has(j) && s.high[j]! < m) { m = s.high[j]!; b = j; } } if (b < 0) break; i = b; } return o; });
}
/** 2 は水、1 はその隣の湿り */
export function water(s: Pick<Tsuchi, 'land' | 'high' | 'springs' | 'puts'>): Wet[] {
  const run = new Set(streams(s).flat()); return Array.from({ length: N }, (_, i): Wet => (run.has(i) ? 2 : [...run].some((j) => gap(i, j) <= 1.01) ? 1 : 0));
}
/** 一日のうち、日の当たる刻の数（朝・昼・夕の三つ）。影は朝は西、昼は北、夕は東へ伸びる */
export function sun(s: Pick<Tsuchi, 'land' | 'puts' | 'size'>): number[] { const t: [number, number][] = s.land.ground.flatMap((g, i): [number, number][] => (g === 'tree' ? [[i, 2]] : [])); s.puts.forEach((p, i) => { if (p.kind === 'maple' && s.size[i]! > 0) t.push([p.at, s.size[i]!]); }); const d = Array(N).fill(0) as number[]; const dark = new Set<number>(); for (const [i, h] of t) { for (let k = 1; k <= h; k++) { if (xOf(i) - k >= 0) dark.add(cell(xOf(i) - k, yOf(i))); if (xOf(i) + k < W) dark.add(N * 2 + cell(xOf(i) + k, yOf(i))); } if (yOf(i) > 0) dark.add(N + cell(xOf(i), yOf(i) - 1)); } for (let i = 0; i < N; i++) d[i] = 3 - [0, 1, 2].filter((k) => dark.has(i + N * k)).length; return d; }
export const happy = (k: Plant, wet: Wet, day: number, trod: boolean) => (k === 'moss' ? wet === 1 && day <= 2 && !trod : k === 'maple' ? wet === 1 && day === 3 : k === 'iris' ? wet === 2 && day >= 2 : false);
export const thrive = (s: Tsuchi): boolean[] => { const w = water(s), d = sun(s); return s.puts.map((p) => happy(p.kind, w[p.at]!, d[p.at]!, s.trod[p.at]!)); };
const add = (a: readonly number[]) => a.reduce((x, y) => x + y, 0);
function sow(seed: number): Tsuchi { const l = land(seed), r = dice(seed * 41 + 3), a = r() * 6, b = r() * 6, high = Array.from({ length: N }, (_, i) => (10 - yOf(i)) * 0.5 + Math.sin(xOf(i) * 1.1 + a) * 0.7 + Math.sin(xOf(i) * 0.5 + yOf(i) * 0.9 + b) * 0.8), free = (i: number) => l.ground[i] === 'grass' && !near(i, l.shrine), top = Array.from({ length: W }, (_, x) => cell(x, 0)).filter(free), springs: number[] = [top[Math.floor(r() * top.length)] ?? cell(0, 0)], low = Array.from({ length: W }, (_, x) => cell(x, BANK + 1)).filter(free); springs.push(low[Math.floor(r() * low.length)]!); const trod = Array(N).fill(false) as boolean[]; for (let y = l.front; y < N; y += W) trod[y] = true; for (const d of l.doors) trod[d] = true; const s: Tsuchi = { land: l, high, springs, trod, asks: [], puts: [], size: [], round: 0 }, w = water(s), d = sun(s), asks: { at: number; kind: Plant }[] = [], spot = (i: number) => l.ground[i] === 'grass' && i !== l.front && !l.doors.includes(i) && !springs.includes(i) && !trod[i]; /* 楓は水の道を塞ぐので、植えた姿で確かめる */
    const live = (q: Tsuchi, qw: readonly Wet[], qd: readonly number[], k: Plant, i: number) => spot(i) && !q.puts.some((p) => p.at === i) && (k === 'maple' ? thrive(tsuchi.put(q, { kind: k, at: i })).at(-1)! : happy(k, qw[i]!, qd[i]!, trod[i]!)), was = (['moss', 'maple', 'iris'] as const).map((k) => Array.from({ length: N }, (_, i) => live(s, w, d, k, i))), any = <X,>(q: readonly X[]) => q[Math.floor(r() * q.length)]!;
    /* 先に一つの解き方を作り、そこで初めて根づく所だけを頼みにする。だから必ず道がある */
    for (let k = 0; k < 600 && asks.length < 3; k++) { let q: Tsuchi = s; asks.length = 0; const wets = w.flatMap((v, i) => (v === 2 && tsuchi.can(s, { kind: 'stone', at: i }) ? [i] : [])), suns = was[1]!.flatMap((v, i) => (v && tsuchi.can(s, { kind: 'maple', at: i }) ? [i] : [])); for (const [kind, from] of [['stone', wets], ['maple', suns], ['stone', wets]] as const) { if (!from.length) continue; const h = { kind, at: any(from) }; if (tsuchi.can(q, h)) q = tsuchi.put(q, h); } q = tsuchi.pass(tsuchi.pass(q)); const qw = water(q), qd = sun(q); for (const [n, kind] of (['moss', 'maple', 'iris'] as const).entries()) { const c = Array.from({ length: N }, (_, i) => i).filter((i) => live(q, qw, qd, kind, i) && !was[n]!.some((v, j) => v && near(i, j)) && !asks.some((z) => near(z.at, i, 2))); if (c.length) asks.push({ at: any(c), kind }); } if (asks.length === 2 && k > 200) break; } return { ...s, asks };
}
export const tsuchi: Trial<Tsuchi, Plant> = {
  kinds: PLANTS, stock: { moss: 3, maple: 3, iris: 2, stone: 3 }, rounds: 4, hands: 2, top: 9,
  /** 三つの頼みが揃う土地が出るまで、種をずらす */
  begin(seed) { for (let k = 0; ; k++) { const s = sow(seed + k * 1000); if (s.asks.length === 3 || k > 40) return s; } },
  can: (s, h) => s.land.ground[h.at] === 'grass' && h.at !== s.land.shrine && h.at !== s.land.front && !s.land.doors.includes(h.at) && !s.springs.includes(h.at) && !s.puts.some((p, i) => p.at === h.at && i !== h.from),
  put: (s, h: Hand<Plant>) => { const n = lay<Plant, Tsuchi>(s, h); return { ...n, size: h.from === undefined ? [...s.size, 0] : s.size.map((v, i) => (i === h.from ? 0 : v)) }; },
  pass: (s) => { const ok = thrive(s); return { ...s, size: s.size.map((v, i) => (ok[i] ? Math.min(3, v + 1) : Math.max(0, v - 1))), round: s.round + 1 }; },
  now: (s) => { const ok = thrive(s); return s.asks.filter((q) => s.puts.some((p, i) => ok[i] && p.kind === q.kind && near(p.at, q.at))).length; }, /** 頼まれた場所の一間以内で、いちばん育った物を数える */ score: (s) => add(s.asks.map((q) => Math.max(0, ...s.puts.map((p, i) => (p.kind === q.kind && near(p.at, q.at) ? s.size[i]! : 0))))) ,
};
/** 根づかないわけ。根づいていれば null */
export type Lack = 'dry' | 'soaked' | 'shade' | 'glare' | 'trod';
export function lack(s: Tsuchi, i: number): Lack | null { const p = s.puts[i]!, w = water(s)[p.at]!, d = sun(s)[p.at]!; if (p.kind === 'stone' || happy(p.kind, w, d, s.trod[p.at]!)) return null; if (p.kind === 'moss') return w === 0 ? 'dry' : w === 2 ? 'soaked' : s.trod[p.at] ? 'trod' : 'glare'; if (p.kind === 'maple') return w === 0 ? 'dry' : w === 2 ? 'soaked' : 'shade'; return w < 2 ? 'dry' : 'shade'; }
