import { pack, restful, unpack, type GameState, type Packed, type RoomId } from '../engine';
import type { Said } from './acts';
import { L } from './lang';
import { recast } from './main/act1';
import type { Marks } from './Panels';
import { SINS } from './story';

const KEY = 'kichu-jingai/keep';
const V = 1;
/** 幕間をどこまで見たか、何を答えたか。台詞は残さず、番号と印だけを残す */
interface Kept { v: number; game: Packed; said: Omit<Said, 'sin'> & { sin?: number }; notes: RoomId[]; told: number; part: number; replay: boolean; marks: Marks }
export interface Resumed { g: GameState; said: Said; notes: RoomId[]; told: number; part: number; replay: boolean; marks: Marks }

export const forget = (): void => { try { localStorage.removeItem(KEY); } catch { /* 保存できない環境 */ } };
/** 途中の記録を残す。選びかけの所では、直前の記録をそのままにする */
export function store({ g, said, ...rest }: Resumed, telling: boolean): void {
  if (!telling && !restful(g)) return;
  const sin = said.sin ? SINS.findIndex((s) => s.label === said.sin!.label) : -1;
  const x: Kept = { v: V, game: pack(g), said: { ...said, sin: sin < 0 ? undefined : sin }, ...rest };
  try { localStorage.setItem(KEY, JSON.stringify(x)); } catch { /* 保存できない環境でも遊べる */ }
}
export function restore(): Resumed | null {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Kept | null;
    if (!x || x.v !== V) return null;
    const g = unpack(x.game, recast);
    return g && { g, said: { ...x.said, sin: x.said.sin === undefined ? undefined : SINS[x.said.sin] }, notes: x.notes, told: x.told, part: x.part, replay: x.replay, marks: x.marks };
  } catch { return null; }
}
/** 題字に出す、続きの場所 */
export function place({ g, told }: Resumed): string {
  if (g.phase === 'won') return L('終幕', 'The ending');
  if (g.phase === 'accuse' || (g.phase === 'lost' && g.target)) return told < 3 ? L('夜明け前', 'Before dawn') : L('最終告発', 'The final accusation');
  if (g.phase === 'investigate' && g.act > told) return L(`${'一二'[g.act - 1]}幕のあと`, `After Act ${g.act}`);
  return L(`${'一二三'[g.act]}幕・${g.phase === 'investigate' ? '捜査' : g.phase === 'theory' ? '見立て' : '論戦'}`, `Act ${g.act + 1}, ${g.phase === 'investigate' ? 'Investigation' : g.phase === 'theory' ? 'Your Theory' : 'Debate'}`);
}
