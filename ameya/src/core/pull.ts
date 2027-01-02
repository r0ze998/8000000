/** 指の動きを、飴の伸びに直す。飴をつかんで引いた分だけ伸び、つかんだ所は指に付いてくる。割合で測るので、画面の大きさが違っても同じ手応えになる */
import { clamp } from './vec';
import { STIFF, work, type Rod } from './kumi';

/** これより速く引くと、柔らかい所だけが細る（一秒に伸びる割合） */
export const HASTE = 1.6;
/** 飴が付いてこられる、いちばん速い伸び */
const MOST = 4.2;
export interface Fingers { /** つかんでいるか */ on: boolean; /** つかんだ所。棒の端からの割合 */ at: number; /** まだ飴に伝わっていない伸び */ want: number; /** まだ伝わっていない転がり（rad） */ roll: number; /** ならした、伸びる速さと回る速さ */ h: number; v: number }
export const fingers = (): Fingers => ({ on: false, at: 0.5, want: 0, roll: 0, h: 0, v: 0 });
export const grab = (f: Fingers, at: number) => { f.on = true; f.at = clamp(at); };
export const loose = (f: Fingers) => { f.on = false; };
/** 指が x から dx 動いた時の伸び。反対側の手が hold だけ離れた所で支えている。内へ戻しても縮まない */
export const gain = (x: number, dx: number, hold: number) => Math.max(0, (dx * Math.sign(x || 1)) / (Math.abs(x) + hold));
/** 引いた伸びと、転がした角度を足す */
export const drag = (f: Fingers, more: number, turn: number) => { if (!f.on) return; f.want = Math.min(1.2, f.want + more); f.roll += turn; };
export const rushOf = (h: number) => clamp((h - HASTE) * 1.1, 0, 1.5);
/** 一こま進め、この間に伸びた割合を返す。画面が遅れて動きがまとまって届いても、かかった時間へ均して入れる。helped は、もう一つの手に支えてもらう設定。急いでも崩れにくい */
export function stroke(f: Fingers, c: Rod, sec: number, helped = false): number {
  const n = Math.max(1, Math.ceil(sec / 0.02)), dt = sec / n, v = f.roll / sec; f.roll = 0; let sum = 0;
  for (let i = 0; i < n; i++) {
    const hot = clamp((c.heat - STIFF) / (1 - STIFF)), take = Math.min(f.want * (1 - Math.exp(-dt * 14)), MOST * (0.45 + 0.55 * hot) * dt); /* 離した後も、引いた分は最後まで伝える。遅い端末で引きが消えないように */ f.want -= take;
    const k = 1 - Math.exp(-dt * 7); f.h += (take / dt - f.h) * k; f.v += (v - f.v) * k; const spin = helped && f.h > 0.1 ? Math.max(5, Math.abs(f.v)) : f.v; if (c.heat > STIFF) sum += take; work(c, take / dt, spin, dt, rushOf(f.h) * (helped ? 0.12 : 1), f.at);
  } return sum;
}
