/** テストで店を動かす手。工程の順は engine に訊き、乾くまでは日を送る */
import { expect } from 'vitest';
import { FORMS, ROWS, apply, itemOf, nowOf, type Command, type Craft, type FinishId, type GameState } from '../src/engine';

export const run = (s: GameState, ...cmds: Command[]) => { for (const c of cmds) { const r = apply(s, c); expect(r.error, JSON.stringify(c)).toBeUndefined(); s = r.state; } return s; };
export const good: Craft = { clean: 98, precise: 96, patina: 97 };
/** 仕入れた品。先代が残した継ぎかけは含めない */
export const bought = (s: GameState) => s.items.find((i) => i.order === null && i.cost > 0)!;
/** 次の昼まで日を送る */
export const nextNoon = (s: GameState) => { do s = run(s, { c: 'next' }); while (s.phase !== 'noon'); return s; };
export interface How { finish?: FinishId; marks?: Craft; /** 見立てを正しく書くか */ read?: boolean; /** 前の漆を残すか */ old?: 'keep' | 'redo'; /** 乾きを待つか */ wait?: boolean; /** ここで止める */ until?: string }
export function mend(s: GameState, id: number, h: How = {}): GameState {
  const { marks = good, read = true, old = 'keep', wait = true } = h;
  if (read && !itemOf(s, id)!.home) for (const row of ROWS) { s = run(s, { c: 'test', item: id, row }, { c: 'read', item: id, row, as: itemOf(s, id)!.truth[row] }); if (row === 'past' && itemOf(s, id)!.truth.past === 'urushi') s = run(s, { c: 'old', item: id, as: old }); }
  for (let n = 0; n < 60; n++) {
    const i = itemOf(s, id)!; if (i.result) return s; const step = nowOf(i)!; if (step === h.until) return s;
    if (i.dry !== null && wait) { s = nextNoon(s); continue; }
    s = run(s, { c: 'work', item: id, step, marks, finish: h.finish ?? s.orders.find((o) => o.id === i.order)?.want ?? FORMS[i.form].suits, mask: '' });
  }
  throw new Error('直し終わらない');
}
