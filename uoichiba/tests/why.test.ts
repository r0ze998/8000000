import { expect, it } from 'vitest';
import { truthTest } from '../scripts/why';

/** 調整には使っていない種 */
const FRESH = 50001;
it('振り返りは嘘をつかない。名指しした訳を正すと大きくもうかり、別の訳を正しても、それほど変わらない', { timeout: 120000 }, () => { const t = truthTest(FRESH, 90); console.table(t); for (const k of ['blind', 'tricked', 'people'] as const) { expect(t[k]!['正した後'], k).toBeGreaterThan(t[k]!['前の万円'] + 5); expect(t[k]!['正した後'], k).toBeGreaterThan(t[k]!['別を正した後'] + 3); } });
