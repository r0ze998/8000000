/**
 * 描く間合い。手や目が動いている間は滑らかに、店が静かな間は半分ほどの枚数で描く。
 * 追いつかない機械では、実際に出た枚数を見て、画素と仕上げを少しずつ減らす。
 * 時刻はすべて呼ぶ側から渡す。ここでは時計も画面も見ない
 */
/** 滑らかに描く間の枚数の目安と、静かな間の枚数の目安。画面の刻みを割り切れる数に合わせるため、少し低く取る */
const FULL = 55, CALM = 28;
export type Mode = /** 滑らかに */ 'full' | /** 静か */ 'calm' | /** 絵が隠れている */ 'rest';

export class Pace {
  private gaps: number[] = []; private seen = -1; private drawn = -1; private until = 0;
  /** 画面の一秒あたりの刻み。60より遅い画面はないものとして扱う */
  rate = 60;
  /** この先しばらく、滑らかに描く */
  stir(now: number, ms: number) { this.until = Math.max(this.until, now + ms); }
  mode(now: number, rest: boolean): Mode { return rest ? 'rest' : now < this.until ? 'full' : 'calm'; }
  /** 画面の刻みが来るたびに呼ぶ。描く番なら true */
  due(now: number, mode: Mode): boolean {
    if (this.seen >= 0) { const g = now - this.seen; if (g > 2 && g < 100) this.gaps.push(g); if (this.gaps.length >= 45) { const mid = this.gaps.sort((a, b) => a - b)[this.gaps.length >> 2]!; this.rate = Math.max(60, 1000 / mid); this.gaps.length = 0; } } this.seen = now;
    const tick = 1000 / this.rate, wait = mode === 'rest' ? 400 : tick * Math.max(1, Math.floor(this.rate / (mode === 'full' ? FULL : CALM)));
    // 刻みは少し揺れる。半刻みの早さまでは、来たものとみなす
    if (this.drawn >= 0 && now - this.drawn < wait - tick / 2) return false;
    this.drawn = now; return true;
  }
}

/** 画素をここまで減らしたら、次は仕上げの重い処理を外す */
const STEPS = [0.78, 0.6] as const;
/** 遅い機械での加減。k は一辺の画素の倍率、trim は外した仕上げの段（0 そのまま・1 陰りとぼけを外す・2 にじみも外し、縁の処理を軽い物へ替える） */
export class Governor {
  k = 1; trim: 0 | 1 | 2 = 0; private times: number[] = []; private last = -1; private was: Mode = 'calm'; private quiet = 0; private rises = 0;
  /** 場所が替わった直後は、組み立てで遅れる。その間は数えない */
  hush(now: number, ms: number) { this.quiet = Math.max(this.quiet, now + ms); this.times.length = 0; this.last = -1; }
  /** 一枚描くたびに呼ぶ。加減が変わったら true */
  drew(now: number, mode: Mode): boolean {
    if (mode !== this.was) { this.was = mode; this.times.length = 0; this.last = -1; }
    if (mode === 'rest' || now < this.quiet) { this.last = -1; return false; }
    const gap = this.last < 0 ? 0 : now - this.last; this.last = now; if (gap > 0 && gap < 2000) this.times.push(gap);
    // 三十枚か、一秒半ぶん溜まったら見る。ひとつふたつの引っかかりに惑わされないよう、まん中の値を採る
    if (this.times.length < 6 || (this.times.length < 30 && this.times.reduce((a, b) => a + b, 0) < 1500)) return false;
    const fps = 1000 / [...this.times].sort((a, b) => a - b)[this.times.length >> 1]!; this.times.length = 0;
    if (fps < (mode === 'full' ? 44 : 23)) return this.ease(fps / FULL);
    if (mode === 'full' && fps > 54 && this.k < 1 && this.trim === 0 && this.rises < 2) { this.rises++; this.k = Math.min(1, this.k * 1.1); return true; }
    return false;
  }
  private ease(short: number): boolean {
    const floor = STEPS[Math.min(this.trim, 1)]!; if (this.k > floor + 0.001) { this.k = Math.max(floor, this.k * Math.max(0.7, Math.sqrt(short))); return true; }
    if (this.trim < 2) { this.trim = (this.trim + 1) as 1 | 2; return true; } return false;
  }
}

/** 画質ごとの、一辺の画素の倍率の上限と、画面全体の画素の上限（百万）。大きな画面で、画素だけが際限なく増えるのを防ぐ */
const CAP = { high: [1.75, 3.2], medium: [1.35, 2.1], low: [1, 1.3] } as const;
export function dprOf(quality: keyof typeof CAP, device: number, w: number, h: number, k: number): number {
  const [side, area] = CAP[quality]; return Math.max(0.5, Math.min(device, side, Math.sqrt((area * 1e6) / Math.max(1, w * h))) * k);
}
