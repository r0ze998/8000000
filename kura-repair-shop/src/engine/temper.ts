/** 夕方の客。誰が、どんな懐で来るか。いくらまで出すか。どこまで粘れるかは来たときに決まっていて、人柄・懐・しぐさから読む */
import { dayOf } from './calendar';
import { CLIENTS, TIERS, kindOf, wantOf } from './data';
import { int, pick, type HasRng } from './rng';
import type { Caller, ClientId, Item, L, Manner, Mood, Tier } from './types';

const l = (ja: string, en: string): L => ({ ja, en });
/** 値の話への構え。商売人は一度は安く言い、気位の高い人は長い話を嫌う */
const NATURE: Record<ClientId, { lean: -1 | 0 | 1; note: L }> = {
  osumi: { lean: 0, note: l('顔に出る人。嘘はつけへん', 'It all shows on her face. She cannot pretend') },
  soan: { lean: -1, note: l('値の話が長うなるのを嫌う', 'Dislikes long talk about money') },
  okami: { lean: 0, note: l('笑うてはるけど、算盤は速い', 'Always smiling, and quick with the abacus') },
  whitlock: { lean: 1, note: l('まず安う言うてみるのが、あの人の作法', 'Opening low is simply how this one begins') },
  jakuen: { lean: -1, note: l('欲のない人。粘ると、ふっと引く', 'No greed in this one. Press, and they let go') },
  kuramochi: { lean: 1, note: l('同業や。初めの値は、まず本気やない', 'A fellow dealer. The first price is never the real one') },
  mio: { lean: 0, note: l('欲しい物の前やと、隠しごとができん', 'Cannot hide it in front of something they want') },
  laurent: { lean: 0, note: l('気に入った物には迷わへん。迷うときは、ほんまに迷うてる', 'Never wavers over what they love. When they do, they mean it') },
  matsui: { lean: 0, note: l('堅い家', 'A careful house') },
};
export const natureOf = (c: ClientId): L => NATURE[c].note;

/** 懐の具合。昼のうちに噂で聞こえてくる */
const PURSE: Record<Mood, { will: number; lean: -1 | 0 | 1; note: L }> = {
  flush: { will: 0.2, lean: 1, note: l('今日は、懐が温いらしい', 'Said to have money to hand today') },
  gift: { will: 0.1, lean: 1, note: l('贈り物を探してはるらしい。手ぶらでは帰れへん', 'Looking for a gift, they say, and cannot go home without one') },
  idle: { will: 0, lean: 0, note: l('用のついでに、ぶらりと寄るだけらしい', 'Only dropping in on the way, they say') },
  lean: { will: -0.2, lean: -1, note: l('この頃、財布の紐が固いらしい', 'Said to be holding the purse strings tight') },
};
const SHELTER = l('雨宿りがてら、寄るだけらしい', 'Only stepping in out of the rain, they say');
export const moodNote = (m: Mood, day: number): L => (m === 'idle' && dayOf(day).weather === 'rain' ? SHELTER : PURSE[m].note);

/** 言い値を出したときの、体のほうの返事 */
const SIGNS: Record<Manner, { lean: -1 | 0 | 1; lines: readonly L[] }> = {
  hold: { lean: 1, lines: [l('言いながら、品から手を離さない。', 'Even while speaking, the hands do not leave the piece.'), l('一度置いて、また手に取った。', 'Sets it down, then picks it up again.'), l('もう、置く場所を考えている目や。', 'The eyes are already choosing where it will stand.')] },
  count: { lean: 0, lines: [l('指を折って、何やら勘定している。', 'Counts something over on the fingers.'), l('財布の口を、開けたり閉めたりしている。', 'Opens the purse, closes it, opens it again.'), l('品と値札を、かわるがわる見ている。', 'Looks from the piece to the tag and back again.')] },
  door: { lean: -1, lines: [l('戸口のほうを、ちらと見た。', 'Glances toward the door.'), l('もう、傘に手が伸びている。', 'A hand is already on the umbrella.'), l('ほかの棚へ、目が移っていく。', 'The eyes drift on to another shelf.')] },
};
export const signLine = (m: Manner, seed: number): L => SIGNS[m].lines[seed % 3]!;
/** 言い値から値札までの段。一段ずつ上げ、いつでも止められる */
export const RUNGS = 4;
/** どの段まで呑むか。来たときに決まっていて、粘っても動かない。人柄と懐で見当は付くが、言い切れはしない（百人のうち何人か） */
const LIMIT: readonly (readonly number[])[] = [[55, 27, 12, 5, 1], [40, 27, 18, 11, 4], [27, 23, 20, 17, 13], [15, 15, 20, 25, 25], [7, 10, 18, 27, 38]];
/** あと何段残っているかで、しぐさの出やすさが変わる（手を離さない・勘定する・戸口を見る）。親しい人ほど、顔に出る */
const TELL: readonly (readonly number[])[] = [[3, 20, 77], [12, 70, 18], [64, 33, 3], [86, 13, 1]];
const TELL_NEAR: readonly (readonly number[])[] = [[1, 11, 88], [7, 84, 9], [76, 22, 2], [93, 7, 0]];
const WAYS: readonly Manner[] = ['hold', 'count', 'door'];
/** 気心の知れた客か */
export const NEAR = 2;
const limitOf = (c: ClientId, mood: Mood) => LIMIT[NATURE[c].lean + PURSE[mood].lean + 2]!;
const tellOf = (left: number, bond: number) => (bond >= NEAR ? TELL_NEAR : TELL)[Math.min(3, left)]!;
const draw = (s: HasRng, w: readonly number[]) => { let n = int(s, 0, w.reduce((a, b) => a + b, 0) - 1); for (let k = 0; k < w.length; k++) { n -= w[k]!; if (n < 0) return k; } return 0; };
/** 迷った客の腹の内。限度と、段ごとのしぐさを、来たときに決めておく */
export function mindOf(s: HasRng, c: ClientId, mood: Mood, bond: number): { top: number; signs: Manner[] } {
  const top = draw(s, limitOf(c, mood)); return { top, signs: Array.from({ length: top + 1 }, (_, k) => WAYS[draw(s, tellOf(top - k, bond))]!) };
}
/** ここまでのしぐさから、もう一段上げても残る見込み。画面には出さない。自動の店主が使う */
export function nerveOf(c: ClientId, mood: Mood, bond: number, seen: readonly Manner[]): number {
  const at = seen.length - 1; let stay = 0, all = 0;
  limitOf(c, mood).forEach((w, top) => { if (top < at) return; const p = seen.reduce((a, m, k) => a * tellOf(top - k, bond)[WAYS.indexOf(m)]!, w); all += p; if (top > at) stay += p; });
  return all ? stay / all : 0;
}

/** 二十五日が給金の日。盆の前にも、手当が出る */
export function moodFor(s: HasRng, day: number): Mood {
  const d = dayOf(day), paid = (d.date >= 25 && d.date <= 31) || (d.date >= 10 && d.date <= 13), thin = d.date >= 15 && d.date < 25;
  return pick(s, [...(['flush', 'gift', 'idle', 'lean'] as const), ...(paid ? (['flush', 'flush'] as const) : thin ? (['lean'] as const) : []), ...(d.weather === 'rain' ? (['idle'] as const) : [])]);
}
export const signSeed = (s: HasRng) => int(s, 0, 2);

/** その人が、その品に出してよいと思う率。1 が相場どおり */
export function willOf(rep: number, g: Pick<Caller, 'client' | 'mood'>, i: Pick<Item, 'form' | 'result' | 'found' | 'rare' | 'cap'>): number {
  if (!i.result) return 0; const c = CLIENTS[g.client], r = i.result.grade;
  return 0.84 + (c.purse - 1) * 0.5 + (c.likes.includes(kindOf(i.form)) ? 0.12 : -0.16) + (i.result.finish === wantOf(g.client, i.form) ? 0.14 : 0)
    + (r === 'S' ? 0.15 : r === 'A' ? 0.05 : r === 'B' ? -0.06 : -0.16) + (i.found ? 0.2 : 0) + (i.rare ? 0.1 : 0) + rep * 0.0022 + PURSE[g.mood].will
    // 見送られて店ざらしになった品は、値ぶみが下がる
    - (i.cap ? 0.22 : 0)
    // 跡の見えない品は、誰にでも勧めやすい
    + (i.result.finish === 'tomo' ? 0.1 : 0);
}
/** これより安ければ、黙って買う */
export const GLAD = 0.92;
/** これより高いと、言い値も出さずに帰る */
export const TOO_DEAR = 1.28;
/** 札を見た客の心。買う・迷う・遠い */
export type Stir = 'buy' | 'torn' | 'far';
export const stirOf = (will: number, tier: Tier): Stir => (TIERS[tier].rate <= will * GLAD ? 'buy' : TIERS[tier].rate <= will * TOO_DEAR ? 'torn' : 'far');
/** 迷った客の言い値。札が高すぎるほど、値切りも深くなる */
export const bidRate = (will: number, tier: Tier) => will * (0.78 - 1.2 * (TIERS[tier].rate / will - 1));
/** 惹かれる順。好きな種類の品に、まず目が行く */
export const drawOf = (rep: number, g: Pick<Caller, 'client' | 'mood'>, i: Item) => willOf(rep, g, i) + (CLIENTS[g.client].likes.includes(kindOf(i.form)) ? 0.3 : 0);
