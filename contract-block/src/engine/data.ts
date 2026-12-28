/** 住民と、調整する数値。釣り合いを変えるときはここだけを触る */
import type { ActorId, AiId, Archetype, Contract, Kind } from './types';

export const BAL = {
  lastTurn: 15,
  startCash: 1000,
  ap: 3,
  monopoly: 9,
  rentOuter: 30, rentVip: 85,
  /** 3日ごとに上がる家賃の倍率 */
  rentSteps: [1, 1.3, 1.7, 2.1, 2.6],
  valueOuter: 300, valueVip: 750,
  vipTraffic: 3,
  /** AI 住民が本業で稼いで街に持ち込む金。あなたには出ない */
  wage: 120,
  visits: 4,
  /** 毎朝「本日の目玉」が出る確率。保険系と、それ以外 */
  promoCover: 0.6, promoOther: 0.4,
  /** 保険の目玉が出た朝に、それとかみ合う部品（破綻予報か、もう1枚の保険）も並ぶ確率 */
  promoPart: 0.75,
  /** 目玉の保険が、金庫より大きな額を約束してしまう確率。連鎖破綻の火種になる */
  rash: 0.35,
  redeployFee: 30,
  tipFee: 30,
  garnish: 0.5,
  maxStake: 1000,
  /** 1回の取引でつなげる店の数と、何軒目かごとに燃えるガス代 */
  chain: 4, gas: [0, 0, 15, 25],
  /** 組み込みが組み込みを呼べる深さ */
  depth: 3,
  /** 住民が新しい賭場に他人の契約を組み込む確率 */
  lean: 0.6,
  /** 保険に寄りかかった賭場は、気が大きくなって賭け金の上限をこれだけ広げる */
  bold: 1.8,
} as const;

export const VIP = [5, 6, 9, 10];
export const PLOTS = Array.from({ length: 16 }, (_, i) => i);
export const isVip = (plot: number) => VIP.includes(plot);
/** 看板に書かれる住所。A-1 から D-4 */
export const address = (plot: number) => `${'ABCD'[Math.floor(plot / 4)]}-${(plot % 4) + 1}`;

export const AI_IDS: AiId[] = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8', 'r9', 'r10', 'r11', 'r12', 'r13', 'r14', 'r15'];
export const ACTOR_IDS: ActorId[] = ['you', ...AI_IDS];

export const ARCHETYPES: Record<Archetype, { name: string; creed: string; bid: number }> = {
  shark: { name: '強欲な闇金屋', creed: '貸した金は、区画で返してもらう。', bid: 0.95 },
  roller: { name: 'ハイローラー賭博王', creed: '熱くなった客から取る。自分も熱くなる。', bid: 1.05 },
  insurer: { name: 'お人好し保険屋', creed: '困った人を放っておけない。計算は苦手。', bid: 0.75 },
  arb: { name: '冷徹な裁定ボット', creed: '看板は読まない。条件だけを読む。', bid: 0.9 },
  cartel: { name: '弱小カルテル結成派', creed: 'ひとりでは勝てない。だから束になる。', bid: 0.8 },
};

type C = Omit<Contract, 'version'>;
const base: C = {
  sign: '', entry: { min: 0, max: 0, to: 'owner' }, condition: { t: 'always' },
  payout: { mult: 0, basis: 'stake', cap: null, ownerCut: 0, memberShare: 0 }, debt: null, collateral: null, crossPlot: null, call: null,
};
/** ブロックを組んで契約にする。version は配置するときにエンジンが付ける */
export const make = (sign: string, c: Partial<C>): Contract => ({ ...base, ...c, sign, version: 1 });
const pay = (p: Partial<Contract['payout']>) => ({ ...base.payout, ...p });

export const casino = (sign: string, p: number, mult: number, min: number, max: number, ownerCut = 0) =>
  make(sign, { entry: { min, max, to: 'owner' }, condition: { t: 'chance', p }, payout: pay({ mult, ownerCut }) });
export const loan = (sign: string, principal: number, interest: number, term: number, collateral: Contract['collateral'], condition: Contract['condition'] = { t: 'always' }) =>
  make(sign, { condition, debt: { principal, interest, term }, collateral });
export const insurance = (sign: string, premium: number, rate: number, cap: number | null, excludeOwn = false, condition: Contract['condition'] = { t: 'always' }, term = 1) =>
  make(sign, { entry: { min: premium, max: premium, to: 'owner' }, condition, payout: pay({ mult: rate, basis: 'loss', cap }), crossPlot: { on: 'loss', plot: 'any', excludeOwn, term } });
export const crash = (sign: string, min: number, max: number, mult: number, term: number, plot: number | 'any' = 'any') =>
  make(sign, { entry: { min, max, to: 'owner' }, payout: pay({ mult }), crossPlot: { on: 'broke', plot, excludeOwn: true, term } });
export const fund = (sign: string, min: number, max: number, ownerCut: number, memberShare: number) =>
  make(sign, { entry: { min, max, to: 'pool' }, payout: pay({ ownerCut, memberShare }), crossPlot: { on: 'auction', plot: 'any', excludeOwn: false, term: 15 } });
export const pact = (sign: string, deposit: number, mult: number, term: number) =>
  make(sign, { entry: { min: deposit, max: deposit, to: 'escrow' }, payout: pay({ mult }), crossPlot: { on: 'breach', plot: 'any', excludeOwn: false, term } });
export const relief = (sign: string, fee: number, minLoss: number, rate: number, cap: number) =>
  make(sign, { entry: { min: fee, max: fee, to: 'owner' }, condition: { t: 'lossToday', min: minLoss }, payout: pay({ mult: rate, basis: 'loss', cap }) });

export interface Resident { name: string; kind: Archetype; cash: number; vip?: boolean; open: Contract }
/** 15人の住民と、初日の店。わざと穴のある条件を混ぜてある */
export const RESIDENTS: Record<AiId, Resident> = {
  r1: { name: '鬼塚ゼニ子', kind: 'shark', cash: 1300, open: loan('誰でも即日500！審査なし', 500, 0.3, 3, { take: 'plot', firstLien: true }) },
  r2: { name: '黒崎トイチ', kind: 'shark', cash: 1000, open: loan('笑顔で貸します 笑顔で返して', 350, 0.4, 2, { take: 'plot', firstLien: false }) },
  r3: { name: '蛇ノ目リボ', kind: 'shark', cash: 800, open: loan('らくらく売上払い', 260, 0.35, 3, { take: 'sales', firstLien: false }) },
  r4: { name: '大勝ダイゴ', kind: 'roller', cash: 950, vip: true, open: casino('天国か地獄 2.6倍', 0.35, 2.6, 50, 500) },
  r5: { name: 'ネオン・マリ', kind: 'roller', cash: 900, vip: true, open: casino('ほぼ半分は勝てる店', 0.45, 1.9, 20, 200) },
  r6: { name: '丁半ロク', kind: 'roller', cash: 700, open: casino('一発10倍 夢を見ろ', 0.08, 10, 20, 100) },
  r7: { name: 'まごころ守', kind: 'insurer', cash: 420, open: insurance('負けても安心！全額+3割お返し', 40, 1.3, 800) },
  r8: { name: '笹舟ユイ', kind: 'insurer', cash: 600, open: insurance('そっと寄り添う半分補償', 25, 0.6, 250, true) },
  r9: { name: '恩田タスク', kind: 'insurer', cash: 520, open: relief('今日負けた人、来てください', 15, 50, 0.5, 200) },
  r10: { name: 'ARB-7', kind: 'arb', cash: 1000, vip: true, open: crash('次に潰れるのは誰だ 3倍', 20, 120, 3, 2) },
  r11: { name: 'ゼロサム子', kind: 'arb', cash: 850, open: casino('超低確率 20倍', 0.03, 20, 50, 400) },
  r12: { name: 'Δデルタ', kind: 'arb', cash: 900, open: pact('相互不可侵 保証金つき', 120, 1.05, 4) },
  r13: { name: '長屋のゲン', kind: 'cartel', cash: 450, open: fund('みんなで買えば怖くない', 30, 200, 0.05, 0.4) },
  r14: { name: '三丁目クミ', kind: 'cartel', cash: 380, open: fund('区画をいっしょに持とう会', 20, 150, 0, 0.5) },
  r15: { name: '割勘タケシ', kind: 'cartel', cash: 0, vip: true, open: casino('ワリカン横丁 みんなで3倍', 0.3, 3, 10, 40) },
};
export const nameOf = (id: ActorId) => (id === 'you' ? 'あなた' : RESIDENTS[id].name);
export const isAi = (id: ActorId): id is AiId => id !== 'you';

export const KINDS: Record<Kind, { name: string; job: string }> = {
  casino: { name: '賭博場', job: '賭けさせて、負けを売上にする' },
  loan: { name: '闇金・銀行', job: '貸して、利息か区画を取る' },
  insurance: { name: '保険屋', job: '掛金を集め、損した人に払う' },
  fund: { name: '買収カルテル', job: '金を束ねて競売で落とす' },
  pact: { name: '不戦条約', job: '保証金で手を縛り合う' },
  relief: { name: '見舞金屋', job: '条件を満たした人に払う' },
};

/** 看板の煽り文句。強い言葉ほど、ふらりと来る客が増える */
const HYPE = ['絶対', '必勝', '無料', '安心', '誰でも', '即日', '倍', '全額', '夢', '激', '超', '！', '損しない', '高配当', '限定', '一発'];
export const hypeOf = (sign: string) => Math.min(3, HYPE.filter((w) => sign.includes(w)).length);
