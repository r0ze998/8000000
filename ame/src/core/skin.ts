/** 骨のまわりに肉を張る。骨ごとの遠さを指数で足し合わせて継ぎ目を丸め、零の面を網にする（surface nets） */
import { KNOTS, TINTS, bodyOf, girth, lengthOf, type Candy, type Limb } from './candy';
import { len, sub, unit, cross, type V3 } from './vec';

export interface Skin { pos: Float32Array; nor: Float32Array; col: Float32Array; /** 透け具合。細い所ほど 1 */ thin: Float32Array; idx: Uint32Array; bone: Uint16Array; weight: Float32Array }
const K = 8.5, PAD = 0.34;
export const COLORS: Record<(typeof TINTS)[number], V3> = { none: [0.93, 0.8, 0.6], red: [0.86, 0.07, 0.035], black: [0.055, 0.045, 0.05], gold: [0.96, 0.55, 0.06], blue: [0.09, 0.3, 0.72], green: [0.2, 0.55, 0.16] };

/** 一本の骨までの遠さ。at には骨の上の場所、wide には太さが入る */
const hit = { at: 0, wide: 0 };
function far(l: Limb, rad: readonly number[], L: number, side: V3, x: number, y: number, z: number): number {
  let best = 1e9; const a = 1 + l.flat * 2.9, f = l.face;
  for (let i = 0; i < KNOTS - 1; i++) {
    const A = l.pts[i]!, B = l.pts[i + 1]!, bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2], px = x - A[0], py = y - A[1], pz = z - A[2], t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / Math.max(1e-9, bx * bx + by * by + bz * bz)));
    const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t, r = rad[i]! + (rad[i + 1]! - rad[i]!) * t, sq = dx * dx + dy * dy + dz * dz; let d: number;
    if (l.flat > 0.01) { const h = dx * f[0] + dy * f[1] + dz * f[2], e = Math.max(0, sq - h * h), k0 = Math.sqrt(e + a * a * h * h), k1 = Math.sqrt(e + a ** 4 * h * h); d = k1 < 1e-6 ? -r / a : ((k0 - r) * k0) / k1; } else d = Math.sqrt(sq) - r;
    if (d < best) { best = d; hit.at = (i + t) / (KNOTS - 1); hit.wide = r / (l.flat > 0.01 ? a : 1); }
  }
  if (l.slit > 0) { const T = l.pts[KNOTS - 1]!, P = l.pts[KNOTS - 3]!, ux = T[0] - P[0], uy = T[1] - P[1], uz = T[2] - P[2], ul = Math.hypot(ux, uy, uz) || 1, reach = rad[KNOTS - 1]!, along = ((x - T[0]) * ux + (y - T[1]) * uy + (z - T[2]) * uz) / ul + Math.min(L, 1.3) * l.slit * 0.75 - reach * 0.1, lat = Math.abs((x - T[0]) * side[0] + (y - T[1]) * side[1] + (z - T[2]) * side[2]); best = Math.max(best, (along * 0.42 - lat) * 0.92); }
  return best;
}
/** 平たさを見ない、丸い棒としての遠さ。本当の遠さより大きくならないので、飛ばしてよい所の見分けに使う */
function axis(l: Limb, rad: readonly number[], x: number, y: number, z: number): number { let best = 1e9; for (let i = 0; i < KNOTS - 1; i++) { const A = l.pts[i]!, B = l.pts[i + 1]!, bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2], px = x - A[0], py = y - A[1], pz = z - A[2], t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / Math.max(1e-9, bx * bx + by * by + bz * bz))), dx = px - bx * t, dy = py - by * t, dz = pz - bz * t, d = Math.sqrt(dx * dx + dy * dy + dz * dz) - Math.max(rad[i]!, rad[i + 1]!); if (d < best) best = d; } return best; }
export interface Cage { /** 骨の節の総数。0 番は胴 */ bones: number; rad: number[][]; side: V3[]; L: number[]; R: number }
export const boneAt = (limb: number, knot: number) => 1 + limb * KNOTS + knot;
export const cageOf = (c: Candy): Cage => { const L = c.limbs.map((l) => lengthOf(l)); return { bones: 1 + c.limbs.length * KNOTS, L, R: bodyOf(c), rad: c.limbs.map((l, k) => l.pts.map((_, i) => girth(l, i / (KNOTS - 1), L[k]))), side: c.limbs.map((l) => unit(cross(l.face, sub(l.pts[KNOTS - 1]!, l.pts[KNOTS - 3]!)), [1, 0, 0])) }; };

export function skinOf(c: Candy, cell = 0.07): Skin {
  const g = cageOf(c), lo: V3 = [-g.R, -g.R, -g.R], hi: V3 = [g.R, g.R, g.R];
  c.limbs.forEach((l, k) => l.pts.forEach((p, i) => { const r = g.rad[k]![i]!; for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a]!, p[a]! - r); hi[a] = Math.max(hi[a]!, p[a]! + r); } }));
  for (let a = 0; a < 3; a++) { lo[a]! -= PAD + cell; hi[a]! += PAD + cell; }
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1, F = new Float32Array(nx * ny * nz), sx = 1, sy = nx, sz = nx * ny;
  const B = 4, pour = (a: V3, b: V3, r: number, f: (x: number, y: number, z: number) => number, near: (x: number, y: number, z: number) => number) => {
    const i0 = a.map((v, k) => Math.max(0, Math.floor((Math.min(v, b[k]!) - r - PAD - lo[k]!) / cell))), i1 = a.map((v, k) => Math.min([nx, ny, nz][k]! - 1, Math.ceil((Math.max(v, b[k]!) + r + PAD - lo[k]!) / cell)));
    // 四升角の塊ごとに、肉が届かないと分かる所を飛ばす
    const half = (B - 1) * cell / 2, skip = PAD + half * 1.7321 + 1e-6; for (let Z = i0[2]!; Z <= i1[2]!; Z += B) for (let Y = i0[1]!; Y <= i1[1]!; Y += B) for (let X = i0[0]!; X <= i1[0]!; X += B) { if (near(lo[0] + X * cell + half, lo[1] + Y * cell + half, lo[2] + Z * cell + half) > skip) continue;
      const ez = Math.min(Z + B - 1, i1[2]!), ey = Math.min(Y + B - 1, i1[1]!), ex = Math.min(X + B - 1, i1[0]!); for (let z = Z; z <= ez; z++) for (let y = Y; y <= ey; y++) for (let x = X; x <= ex; x++) { const d = f(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell); if (d < PAD) F[x + y * sy + z * sz]! += Math.exp(-K * Math.max(-1.6, d)); } }
  };
  pour([0, 0, 0], [0, 0, 0], g.R, (x, y, z) => Math.sqrt(x * x + y * y + z * z) - g.R, (x, y, z) => Math.sqrt(x * x + y * y + z * z) - g.R);
  c.limbs.forEach((l, k) => { const a: V3 = [1e9, 1e9, 1e9], b: V3 = [-1e9, -1e9, -1e9]; for (const p of l.pts) for (let i = 0; i < 3; i++) { a[i] = Math.min(a[i]!, p[i]!); b[i] = Math.max(b[i]!, p[i]!); } pour(a, b, Math.max(...g.rad[k]!), (x, y, z) => far(l, g.rad[k]!, g.L[k]!, g.side[k]!, x, y, z), (x, y, z) => axis(l, g.rad[k]!, x, y, z)); });
  for (let i = 0; i < F.length; i++) F[i] = F[i]! > 1e-5 ? Math.log(F[i]!) / K : -PAD * 1.5;
  // 升ごとに、面が横切る辺の平均へ点を置く
  const at = new Int32Array(F.length).fill(-1), pos: number[] = [], nor: number[] = [], idx: number[] = [], live: number[] = [], C = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;
  const grad = (i: number, s: number) => F[i - s]! - F[i + s]!;
  for (let z = 1; z < nz - 2; z++) for (let y = 1; y < ny - 2; y++) for (let x = 1; x < nx - 2; x++) {
    const i = x + y * sy + z * sz; const m = +(F[i]! > 0) | +(F[i + sx]! > 0) << 1 | +(F[i + sy]! > 0) << 2 | +(F[i + sx + sy]! > 0) << 3 | +(F[i + sz]! > 0) << 4 | +(F[i + sx + sz]! > 0) << 5 | +(F[i + sy + sz]! > 0) << 6 | +(F[i + sx + sy + sz]! > 0) << 7; if (m === 0 || m === 255) continue; live.push(i); let px = 0, py = 0, pz = 0, n = 0;
    for (const [a, b] of E) { if (((m >> a) & 1) === ((m >> b) & 1)) continue; const u = F[i + C[a]!]!, v = F[i + C[b]!]!, t = u / (u - v); px += (a & 1) + ((b & 1) - (a & 1)) * t; py += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; pz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    px /= n; py /= n; pz /= n; at[i] = pos.length / 3; pos.push(lo[0] + (x + px) * cell, lo[1] + (y + py) * cell, lo[2] + (z + pz) * cell); let gx = 0, gy = 0, gz = 0;
    for (let k = 0; k < 8; k++) { const w = ((k & 1) ? px : 1 - px) * (((k >> 1) & 1) ? py : 1 - py) * ((k >> 2) ? pz : 1 - pz), j = i + C[k]!; gx += w * grad(j, sx); gy += w * grad(j, sy); gz += w * grad(j, sz); } const l = Math.hypot(gx, gy, gz) || 1; nor.push(gx / l, gy / l, gz / l);
  }
  const turn = [[sx, sy, sz], [sy, sz, sx], [sz, sx, sy]] as const; for (const i of live) { const u = F[i]! > 0; for (const [s, a, b] of turn) { if (u === F[i + s]! > 0) continue; const p = at[i]!, q = at[i - a]!, r = at[i - a - b]!, t = at[i - b]!; if (p < 0 || q < 0 || r < 0 || t < 0) continue; if (u) idx.push(p, q, r, p, r, t); else idx.push(p, r, q, p, t, r); } }
  return dress(c, g, soften(pos, nor, idx), new Float32Array(nor), new Uint32Array(idx));
}
/** 網の目の段を、なだらかにする。縮まないよう、均したあとに少し戻す。薄いひれの縁に効く */
function soften(pos: number[], nor: number[], idx: number[]): Float32Array {
  const n = pos.length / 3, a = new Float32Array(pos), sum = new Float32Array(n * 3), cnt = new Uint16Array(n);
  for (const k of [0.6, -0.62, 0.6, -0.62, 0.6, -0.62, 0.6, -0.62, 0.6, -0.62, 0.5, -0.5]) { sum.fill(0); cnt.fill(0); for (let i = 0; i < idx.length; i += 3) for (let e = 0; e < 3; e++) { const p = idx[i + e]!, q = idx[i + ((e + 1) % 3)]!; for (let c = 0; c < 3; c++) sum[p * 3 + c]! += a[q * 3 + c]!; cnt[p]!++; } for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { const j = i * 3 + c; a[j] = a[j]! + k * (sum[j]! / cnt[i]! - a[j]!); } }
  // 面の向きも、均した形から少し混ぜる
  sum.fill(0); for (let i = 0; i < idx.length; i += 3) { const p = idx[i]! * 3, q = idx[i + 1]! * 3, r = idx[i + 2]! * 3, ax = a[q]! - a[p]!, ay = a[q + 1]! - a[p + 1]!, az = a[q + 2]! - a[p + 2]!, bx = a[r]! - a[p]!, by = a[r + 1]! - a[p + 1]!, bz = a[r + 2]! - a[p + 2]!, x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; for (const j of [p, q, r]) { sum[j]! += x; sum[j + 1]! += y; sum[j + 2]! += z; } }
  for (let i = 0; i < n; i++) { const j = i * 3, l = Math.hypot(sum[j]!, sum[j + 1]!, sum[j + 2]!) || 1, x = nor[j]! * 0.5 + sum[j]! / l, y = nor[j + 1]! * 0.5 + sum[j + 1]! / l, z = nor[j + 2]! * 0.5 + sum[j + 2]! / l, m = Math.hypot(x, y, z) || 1; nor[j] = x / m; nor[j + 1] = y / m; nor[j + 2] = z / m; } return a;
}
/** 肉の一点ごとに、どの骨に付いていくか、何色か、どれだけ透けるかを決める */
function dress(c: Candy, g: Cage, pos: Float32Array, nor: Float32Array, idx: Uint32Array): Skin {
  const n = pos.length / 3, col = new Float32Array(n * 3), thin = new Float32Array(n), bone = new Uint16Array(n * 4), weight = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3]!, y = pos[i * 3 + 1]!, z = pos[i * 3 + 2]!, d0 = len([x, y, z]) - g.R, pull: [number, number][] = [[0, Math.exp(-7 * d0)]]; let r = 0, gg = 0, b = 0, w = 0, th = 0; const paint = (k: V3, e: number, t: number) => { r += k[0] * e; gg += k[1] * e; b += k[2] * e; th += t * e; w += e; }; paint(COLORS[c.tint], Math.exp(-14 * d0), 0.12);
    c.limbs.forEach((l, k) => { if (axis(l, g.rad[k]!, x, y, z) > 0.9) return; const d = far(l, g.rad[k]!, g.L[k]!, g.side[k]!, x, y, z); if (d > 0.9) return; const e = Math.exp(-7 * d), s = hit.at * (KNOTS - 1), j = Math.round(s), t = s - j; /* 三つの節へなめらかに配る。二つだと、広いひれが曲がるとき縁が波打つ */ pull.push([boneAt(k, Math.max(0, j - 1)), e * 0.5 * (0.5 - t) ** 2], [boneAt(k, j), e * (0.75 - t * t)], [boneAt(k, Math.min(KNOTS - 1, j + 1)), e * 0.5 * (0.5 + t) ** 2]); paint(COLORS[l.tint], Math.exp(-14 * d), Math.min(1, Math.max(0.12, 1.15 - hit.wide * 3.4))); });
    col.set([r / w, gg / w, b / w], i * 3); thin[i] = th / w; pull.sort((a, q) => q[1] - a[1]); let sum = 0; for (let k = 0; k < 4; k++) sum += pull[k]?.[1] ?? 0; for (let k = 0; k < 4; k++) { bone[i * 4 + k] = pull[k]?.[0] ?? 0; weight[i * 4 + k] = (pull[k]?.[1] ?? 0) / sum; }
  }
  return { pos, nor, col, thin, idx, bone, weight };
}
