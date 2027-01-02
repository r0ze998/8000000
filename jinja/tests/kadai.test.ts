import { expect, it } from 'vitest';
import { FOUND, PLOTS, asked, kept, plot } from '../src/core/nen/kadai';
import { mend } from '../src/core/nen/hozon';
import { act, bar, pass, sweep } from '../src/core/toshi';
it('課題の十二面は、書き込んである手で、頼みがみな叶う', () => { expect(FOUND.length).toBe(PLOTS.length); PLOTS.forEach((p, n) => { const g = plot(n); let s = g.begin(); expect(mend(g.book, JSON.parse(JSON.stringify(s))), `${p.name} 保存`).toEqual(s); for (const k of FOUND[n]!.key) { for (const i of k.swept) s = sweep(g.book, s, i); for (const o of k.ops) { expect(bar(g.book, s, o), `${p.name} ${s.day + 1}晩`).toBeNull(); s = act(g.book, s, o); } s = pass(g.book, s); } expect(kept(s), p.name).toBe(asked(n)); let z = g.begin(); while (z.day < 3) z = pass(g.book, z); expect(kept(z), `${p.name} 何もしない`).toBeLessThan(asked(n) / 2); }); });
