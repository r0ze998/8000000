import { liesLeft, newGame, type GameState } from './game';
import type { CaseFile, PersonId } from './types';
import { flatStatements } from './validate';

type Kept = Omit<GameState, 'case' | 'testimonies' | 'checkpoint'> & { witnesses: PersonId[] };
/** 途中の記録。事件は番号から作り直せるので、文章は一つも残さない。だから言語を変えても続きから遊べる */
export interface Packed { seed: number; recast: boolean; now: Kept; back: Kept | null }

const keep = ({ case: _c, testimonies, checkpoint: _p, ...rest }: GameState): Kept => ({ ...rest, witnesses: testimonies.map((t) => t.witness) });
export const pack = (g: GameState): Packed => ({ seed: g.case.seed, recast: !!g.case.recast, now: keep(g), back: g.checkpoint && keep(g.checkpoint) });

/** ここから再開しても、選びかけの罪や言い逃れが宙に浮かない所か */
export const restful = (g: GameState): boolean =>
  !g.pending && (g.phase === 'investigate' || g.phase === 'theory' || g.phase === 'accuse' || g.phase === 'lost' || (g.phase === 'debate' && liesLeft(g) > 0));

/** 記録から戻す。中身がいまの事件と合わなければ null（古い版の記録など） */
export function unpack(p: Packed, recast: (c: CaseFile) => CaseFile): GameState | null {
  try {
    const base = newGame(p.seed, p.recast ? recast : undefined).case;
    const lines = base.rounds.flatMap((r) => [r, ...(r.second ? [r.second] : [])]).flatMap((r) => flatStatements(r.statements));
    const open = ({ witnesses, ...rest }: Kept): GameState => {
      let c = base;
      for (const id of rest.broken) {
        const st = lines.find((s) => s.id === id);
        if (!st) throw new Error(id);
        const k = st.frees && c.cards[`sight-${st.frees}`];
        if (k && k.full) c = { ...c, cards: { ...c.cards, [k.id]: { ...k, text: k.full } } };
      }
      if ([...rest.found, ...rest.words].some((id) => !c.cards[id]) || !c.acts[rest.act] || !(rest.beads >= 0)) throw new Error('札が合わない');
      return { ...rest, asked: rest.asked ?? [], picked: rest.picked ?? null, paid: rest.paid ?? {}, kura: rest.kura ?? null, swap: rest.swap ?? false, turn: rest.turn ?? null, case: c, testimonies: witnesses.map((w) => c.people[w].testimony), checkpoint: null };
    };
    return { ...open(p.now), checkpoint: p.back && open(p.back) };
  } catch { return null; }
}
