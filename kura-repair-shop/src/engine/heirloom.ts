/**
 * 先代が手放した茶碗。掛けを払い終えた店にだけ、蔵持が話を持ってくる。
 * 大金とその日の手を全部賭けて、自分の手が先代に届くかを試す。見送っても、章は閉じる。茶碗の由来は創作。
 */
import type { Page } from './night';
import type { GameState, Grade, Heir, Item, L, Truth } from './types';

const l = (ja: string, en: string): L => ({ ja, en });
/** 乾きの日数があるので、遅くとも until の朝まで */
export const HEIR = {
  /** 手付と、直したあとに払う残り */ down: 12000, rest: 18000, from: 5, until: 8, form: 'raku', seed: 1964,
  /** FORMS の銘に混ざらない番号 */ name: 99, title: l('宵待', 'Yoimachi, Waiting for Dusk'),
  /** 出来ごとの値打ち。九十点を越えた分だけ、さらに伸びる */
  worth: { S: 80000, A: 44000, B: 17000, C: 8000 } as Record<Grade, number>, fine: 0.012,
  /** 飾った夜に、店が得る評判 */ rep: { S: 10, A: 7, B: 4, C: 2 } as Record<Grade, number>,
} as const;
export const HEIR_PAST: Truth = { origin: 'true', cause: 'blow', past: 'urushi' };
export const isHeir = (i: Pick<Item, 'form' | 'name'>) => i.name === HEIR.name && i.form === HEIR.form;
export const heirWorth = (g: Grade, total: number) => Math.round((HEIR.worth[g] * (1 + Math.max(0, total - 90) * HEIR.fine)) / 50) * 50;
/** 売ったときに手元へ残る額。出来が悪ければ、残りの払いに足が出る */
export const heirNet = (value: number) => value - HEIR.rest;
/** 今朝、話が来ているか */
export const heirAsks = (s: Pick<GameState, 'heir' | 'phase'>) => s.phase === 'morning' && s.heir.state === 'offered';
/** 今朝が最後の返事か */
export const heirLast = (day: number) => day >= HEIR.until;
/** 朝ごとに見直す。払い終えた店にだけ来て、日が過ぎれば流れる */
export function heirMorning(s: GameState) {
  const h = s.heir;
  if (h.state === 'none' && !s.debt.length && s.day >= HEIR.from && s.day <= HEIR.until) h.state = 'offered';
  else if (h.state === 'offered' && s.day > HEIR.until) h.state = 'passed';
}
export const HEIR_SAYS = {
  open: l('掛け、きれいに済ませたそうやな。……ほな、言うてもええか。これ、おたくの先代のや。十年前、わしが買うた。', 'I hear you have cleared the account. ...Then I can tell you. This was your old master\'s. I bought it ten years ago.'),
  why: l('割れたんは、うちの蔵でや。わしの手落ちや。……先代が昔、自分で継いだ跡も入ってる。売った訳は、言わはらへんかった。', 'It broke in my storehouse. My fault. ...There is an old seam in it too, that the old master mended long ago. Why it was sold, I was never told.'),
  again: l('あの茶碗、まだ置いてあるで。……どうする。', 'I still have that bowl. ...Well?'),
  last: l('乾かす日ぃを考えたら、今朝が終いや。', 'Counting the days it must dry, this morning is the last chance.'),
  sold: l('……ええ手や。先代に見せたかったな。買い手は、もう決めてある。あの人の茶を、よう知ってる家や。', '...A good hand. I wish the old master could have seen it. I have a buyer already. A house that knew the old master\'s tea well.'),
  poor: l('……そうか。値ぇは、正直に付けさせてもらうで。', '...I see. I will have to price it honestly.'),
} as const;
/** 宵山の夜。飾った店と、蔵に納めた店で、見えるものが違う */
export function heirPages(h: Heir): Page[] {
  if (h.state === 'kept') return [{ scene: 'shop', text: l('蔵の奥の棚に、宵待が戻っている。帳面のいちばん古い頁に、先代の字で「宵待　いつか戻る」とあった。', 'Yoimachi is back on its shelf deep in the storehouse. On the oldest page of the ledger, in the old master\'s hand: "Yoimachi. It will come back some day."') }];
  if (h.state !== 'shown') return [];
  const fine = h.grade === 'S' || h.grade === 'A';
  return [
    { scene: 'shop', bowl: true, text: fine ? l('店の間に、宵待を出した。灯りの加減で、黒の底に継ぎ目が一本ずつ浮かぶ。通りがかった老人が、足を止めた。', 'You set Yoimachi in the front room. As the lamp wavers, the seams rise one by one from the black. An old passer-by stops.') : l('店の間に、宵待を出した。継ぎ目は、正直に言えば、少し荒い。それでも、通りがかった老人が足を止めた。', 'You set Yoimachi in the front room. The seams, to be honest, are a little rough. Even so, an old passer-by stops.') },
    { scene: 'shop', bowl: true, text: h.old === 'redo' ? l('「この茶碗、知ってます。昔、うちの子の椀を直してもろたとき、お代は要らん、言わはってな。……材料代に、これを売らはったと、後で聞きました」', '"I know this bowl. Long ago, when our child\'s bowl was mended here, we were told there was no charge. ...I heard later that this was sold to pay for the materials."') : l('「この古い継ぎ目、先代さんの手や。昔、うちの子の椀を直してもろたとき、お代は要らん、言わはってな。……材料代に、これを売らはったと、後で聞きました」', '"This old seam is the old master\'s hand. Long ago, when our child\'s bowl was mended here, we were told there was no charge. ...I heard later that this was sold to pay for the materials."') },
    { scene: 'shop', bowl: true, who: 'kuramochi', text: l('……そういうことやったんか。十年、訳も知らんと、ええ値で買うたつもりでおったわ。', '...So that was it. Ten years I thought I had got it at a good price, and never knew why.') },
  ];
}
