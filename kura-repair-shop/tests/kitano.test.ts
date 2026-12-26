import { describe, expect, it } from 'vitest';
import { MEETS, STATE_VERSION, WALKS, apply, canEnd, createGame, dayOf, revive, type GameState } from '../src/engine';
import { SPOTS, START, Stroller, free, slide, wayTo } from '../src/ui/scene/stroll';

const fair = (): GameState => ({ ...createGame(5), day: 2, phase: 'morning' });
describe('北野を歩く', () => {
  it('天神さんは六月二十五日、雨。先代の足あとは、その朝にだけ増える', () => {
    expect([dayOf(2).month, dayOf(2).date, dayOf(2).fair, dayOf(2).weather]).toEqual([6, 25, 'tenjin', 'rain']);
    let s = fair(); s = apply(s, { c: 'walk', id: 'hoshi' }).state; expect(s.walked).toEqual([]); for (const id of WALKS) s = apply(s, { c: 'walk', id }).state; expect(s.walked).toEqual([...WALKS]); s = apply(s, { c: 'walk', id: 'ishi' }).state; expect(s.walked).toHaveLength(6);
    expect(apply({ ...fair(), day: 1 }, { c: 'walk', id: 'ishi' }).state.walked).toEqual([]); expect(canEnd(['densha', 'hata', 'ushi', 'ishi'])).toBe(false);
  });
  it('歩いても、金も評判も手も減らない', () => { const s = fair(), a = apply(s, { c: 'walk', id: 'densha' }).state; expect([a.yen, a.rep, a.hands, a.phase, a.rng]).toEqual([s.yen, s.rep, s.hands, s.phase, s.rng]); });
  it('前の版の控えも読める', () => { const s = structuredClone(createGame(3)) as Partial<GameState>; delete s.walked; const b = revive({ ...s, version: 4 }, STATE_VERSION)!; expect(b.walked).toEqual([]); expect(b.items.map((i) => i.step)).toEqual(s.items!.map((i) => i.step)); });
  it('話は、日英とも揃っている。石は一つだけ落ちない', () => { const bad: string[] = []; const see = (o: unknown, at: string) => { if (o && typeof o === 'object') { if ('ja' in o) { const q = o as { ja: string; en: string }; if (!q.ja.trim() || !q.en.trim() || /[ぁ-んァ-ヶ一-龠]/.test(q.en)) bad.push(at); } else Object.entries(o).forEach(([k, v]) => see(v, `${at}.${k}`)); } }; see(MEETS, 'meets'); expect(bad).toEqual([]); expect(MEETS.ishi.stones!.filter((s) => s.stays)).toHaveLength(1); });
});
describe('道', () => {
  it('どの立ち所も空いていて、どこからでも歩いて着ける', () => {
    const ids = WALKS; expect(free(START.x, START.z)).toBe(true);
    for (const id of ids) { const [x, z] = SPOTS[id].stand; expect(free(x, z), id).toBe(true); const s = new Stroller(); s.walk(x, z, id); let got = null, n = 0; while (!got && n++ < 3000) got = s.tick(1 / 60); expect(got, id).toBe(id); expect(Math.hypot(s.x - x, s.z - z)).toBeLessThan(0.5); expect(s.near(), id).toBe(id); }
    for (const a of ids) for (const b of ids) if (a !== b) expect(wayTo(...SPOTS[a].stand, ...SPOTS[b].stand).length, `${a}→${b}`).toBeGreaterThan(0);
  });
  it('でたらめに歩いても、外へ出ず、物にめり込まず、止まらない', () => { let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; const s = new Stroller(); let far = 0; for (let k = 0; k < 400; k++) { const a = rnd() * 6.283; s.stick = [Math.cos(a), Math.sin(a) - 0.12]; for (let n = 0; n < 40; n++) { const x = s.x, z = s.z; s.tick(1 / 30); expect(free(s.x, s.z)).toBe(true); expect(Math.hypot(s.x - x, s.z - z)).toBeLessThan(0.6); } far = Math.min(far, s.z); } expect(far).toBeLessThan(-20); });
  it('壁には沿って滑る', () => { const [x, z] = slide(10.4, 50, 0.5, -0.5); expect(z).toBeLessThan(50); expect(x).toBeGreaterThan(10); });
  it('遠くを押しても、道が無ければ近くまで行く', () => { const s = new Stroller(); s.walk(70, 60); expect(s.path.length).toBeGreaterThan(0); });
});
