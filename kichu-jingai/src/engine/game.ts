import { PERSON_IDS } from './data/people';
import { TEXT } from './data/texts';
import { breaks, contradicts } from './facts';
import { generateCase, RESERVE, SELF_SHARE } from './generate';
import type { Card, CaseFile, PersonId, Round, Statement, Testimony } from './types';
import { flatStatements } from './validate';

export const TUNING = {
  startBeads: 5,
  maxBeads: 7,
  retryBeads: 4,
  darkBonus: 5,
  hiddenMoney: 15,
  deliveryFee: 10,
  dealRate: 0.3,
  dealsBeforeLeak: 3,
  wrongAccuseBeads: 2,
  votesNeeded: 5,
  /** 寝ずの番で、縁が結ばれるまでに聞く話の数 */
  bondTalks: 2,
} as const;

export type Stance = 'neutral' | 'hostile' | 'ally';
/** theory は、相手の筋書きを聞いて見立てを書くところ */
export type Phase = 'investigate' | 'debate' | 'theory' | 'accuse' | 'proof' | 'verdict' | 'won' | 'lost';
export type ProofStep = 0 | 1 | 2;

/** 香典帳に書いた見立て。正しいかどうかは、書いた時点では言わない */
export interface Guess { who: PersonId | null; why: string; card: string | null }

/** 蔵。shut 閉まったまま / open 証しを見せて出した / lost 朝まで開かなかった。sat は、戸の前に座ったか */
export interface Kura { who: PersonId; state: 'shut' | 'open' | 'lost'; sat: boolean }

/** あなたが代わりに蔵へ入る番。due 帳を閉じるのを待っている / in 蔵の中 / out 出してもらった。holder は帳を預けた者、by は戸を開けた者 */
export interface Turn { state: 'due' | 'in' | 'out'; holder: PersonId | null; by: PersonId | null }

export interface GameState {
  case: CaseFile;
  phase: Phase;
  /** 0..2 幕 */
  act: number;
  /** 幕の後半にいるか */
  half: 0 | 1;
  /** 論戦で取った言質 */
  words: string[];
  guesses: Guess[];
  /** 告白に裏があるかを、本人に訊いた相手。訊いた順 */
  asked: PersonId[];
  /** 裏がないと見た告白の主。決めなかったなら null */
  picked: PersonId | null;
  ap: number;
  beads: number;
  found: string[];
  opened: string[];
  /** 剥がした発言の id */
  broken: string[];
  self: number;
  reserve: number;
  pool: number;
  shares: Record<PersonId, number>;
  stance: Record<PersonId, Stance>;
  deals: PersonId[];
  testimonies: Testimony[];
  rumors: PersonId[];
  /** 暴く／取引の選択待ち */
  pending: PersonId | null;
  target: PersonId | null;
  proofs: boolean[];
  darkHits: number;
  misses: number;
  /** 寝ずの番で、そばに座って話を聞いた回数 */
  bonds: Partial<Record<PersonId, number>>;
  /** 口止め料として受け取った分。約束を破るときに、そのまま返す */
  paid: Partial<Record<PersonId, number>>;
  /** 蔵に入れられた者。本編だけ */
  kura: Kura | null;
  /** 試作の規則「出した者が、代わりに入れ」で遊んでいるか */
  swap: boolean;
  turn: Turn | null;
  /** やり直し用。論戦または告発の開始時点 */
  checkpoint: GameState | null;
}

/** edit は、生成した事件に脚本の側から手を入れるとき（試作の一幕）に使う */
export function newGame(seed: number, edit: (c: CaseFile) => CaseFile = (c) => c): GameState {
  const c = edit(generateCase(seed));
  return {
    case: c, phase: 'investigate', act: 0, half: 0, words: [], guesses: [], asked: [], picked: null, ap: c.acts[0]!.ap, beads: TUNING.startBeads,
    found: [...c.startCards], opened: [], broken: [],
    self: SELF_SHARE, reserve: RESERVE, pool: 0,
    shares: Object.fromEntries(PERSON_IDS.map((p) => [p, c.people[p].share])) as Record<PersonId, number>,
    stance: Object.fromEntries(PERSON_IDS.map((p) => [p, 'neutral'])) as Record<PersonId, Stance>,
    deals: [], testimonies: [], rumors: [], pending: null, target: null, proofs: [],
    darkHits: 0, misses: 0, bonds: {}, paid: {}, kura: null, swap: false, turn: null, checkpoint: null,
  };
}

export const totalShare = (g: GameState): number =>
  g.self + g.reserve + g.pool + PERSON_IDS.reduce((a, p) => a + g.shares[p], 0);

const fromReserve = (g: GameState, n: number): GameState => {
  const x = Math.min(n, g.reserve);
  return { ...g, reserve: g.reserve - x, self: g.self + x };
};
const addCard = (g: GameState, id: string): GameState =>
  g.found.includes(id) ? g : { ...g, found: [...g.found, id] };

// ---------------------------------------------------------------- 捜査

export type SearchResult =
  | { type: 'card'; card: Card }
  | { type: 'money'; amount: number }
  | { type: 'bead' }
  | { type: 'rumor'; person: PersonId }
  | { type: 'none' };

export function search(g: GameState, spotId: string): { state: GameState; result: SearchResult } {
  const spot = g.case.acts[g.act]?.spots.find((s) => s.id === spotId);
  if (g.phase !== 'investigate' || !spot || g.ap <= 0 || g.opened.includes(spotId)) {
    return { state: g, result: { type: 'none' } };
  }
  const s: GameState = { ...g, ap: g.ap - 1, opened: [...g.opened, spotId] };
  switch (spot.kind) {
    case 'key':
      return { state: addCard(s, spot.cardId), result: { type: 'card', card: g.case.cards[spot.cardId]! } };
    case 'money': {
      const n = fromReserve(s, TUNING.hiddenMoney);
      return { state: n, result: { type: 'money', amount: n.self - s.self } };
    }
    case 'bead':
      return { state: { ...s, beads: Math.min(TUNING.maxBeads, s.beads + 1) }, result: { type: 'bead' } };
    case 'rumor': {
      // この幕で嘘をつく者をひとり教える。AI かどうかは言わない
      const liars = g.case.rounds[g.act]!.statements.filter((x) => x.lie).map((x) => x.speaker);
      const person = liars.find((p) => !g.rumors.includes(p)) ?? liars[0]!;
      return { state: { ...s, rumors: [...s.rumors, person] }, result: { type: 'rumor', person } };
    }
  }
}

export const missingKeys = (g: GameState): string[] =>
  (g.case.acts[g.act]?.spots ?? []).flatMap((s) => (s.kind === 'key' && !g.found.includes(s.cardId) ? [s.cardId] : []));

/** 論戦へ。取り逃した札は執事が有料で届けるので、必ず解ける状態で始まる */
export function startDebate(g: GameState): { state: GameState; delivered: string[] } {
  if (g.phase !== 'investigate') return { state: g, delivered: [] };
  const delivered = missingKeys(g);
  let s = g;
  for (const id of delivered) {
    const fee = Math.min(TUNING.deliveryFee, s.self);
    s = { ...addCard(s, id), self: s.self - fee, reserve: s.reserve + fee };
  }
  s = { ...s, phase: 'debate' };
  return { state: { ...s, checkpoint: { ...s, checkpoint: null } }, delivered };
}

// ---------------------------------------------------------------- 論戦

/** いまの論戦。幕の後半なら、その後半 */
export const roundOf = (g: GameState): Round | undefined => { const r = g.case.rounds[g.act]; return g.half ? r?.second : r; };
/** 手札。言質は、取った順に末尾へ加わる */
export const handOf = (g: GameState): string[] => [...(roundOf(g)?.hand ?? []), ...g.words];

/** いま場に出ている発言。崩した発言は消え、言い直しがあれば差し替わる */
export function liveStatements(g: GameState): Statement[] {
  return (roundOf(g)?.statements ?? []).flatMap((s) => {
    if (!g.broken.includes(s.id)) return [s];
    return s.next && !g.broken.includes(s.next.id) ? [s.next] : [];
  });
}
export const liesLeft = (g: GameState): number =>
  flatStatements(roundOf(g)?.statements ?? []).filter((s) => s.lie && !g.broken.includes(s.id)).length;

export type StrikeResult =
  | { type: 'break'; statement: Statement; gained: number; confessionCard: Card | null }
  | { type: 'miss'; statement: Statement; dead: boolean }
  | { type: 'near'; statement: Statement; text: string }
  | { type: 'none' };

export function strike(
  g: GameState, statementId: string, cardId: string, dark: boolean,
): { state: GameState; result: StrikeResult } {
  const st = liveStatements(g).find((s) => s.id === statementId);
  const card = g.case.cards[cardId];
  if (g.phase !== 'debate' || g.pending || !st || !card || !g.found.includes(cardId)) {
    return { state: g, result: { type: 'none' } };
  }
  if (!breaks(card, st)) {
    const text = st.near?.[cardId];
    if (text) return { state: g, result: { type: 'near', statement: st, text } };
    const beads = g.beads - 1;
    return {
      state: { ...g, beads, misses: g.misses + 1, phase: beads <= 0 ? 'lost' : g.phase },
      result: { type: 'miss', statement: st, dead: beads <= 0 },
    };
  }
  let s: GameState = { ...g, broken: [...g.broken, st.id] };
  if (dark) s = fromReserve({ ...s, darkHits: s.darkHits + 1 }, TUNING.darkBonus);
  const gained = s.self - g.self;
  const cc = st.lie === 'secret' ? g.case.confessionCard[st.speaker] : undefined;
  if (cc) s = addCard(s, cc);
  if (st.lie === 'secret' || st.lie === 'aiAlibi') s = { ...s, pending: st.speaker };
  if (st.frees) {
    const id = `sight-${st.frees}`, k = s.case.cards[id];
    s = { ...s, pending: st.frees, case: k?.full ? { ...s.case, cards: { ...s.case.cards, [id]: { ...k, text: k.full } } } : s.case };
  }
  return { state: s, result: { type: 'break', statement: st, gained, confessionCard: cc ? g.case.cards[cc]! : null } };
}

/** 札なしの問い詰め。嘘の種類だけを教える */
export type PressHint = 'truth' | 'elsewhere' | 'notThere' | 'neverLived';
export function press(g: GameState, statementId: string): PressHint {
  const st = liveStatements(g).find((s) => s.id === statementId);
  if (!st?.lie) return 'truth';
  if (st.claim.t === 'experienced') return 'neverLived';
  const kinds = g.case.rounds[g.act]!.hand.map((id) => g.case.cards[id]!).filter((k) => contradicts(k.fact, st.claim));
  return kinds.some((k) => k.kind === 'sighting') ? 'elsewhere' : 'notThere';
}

/** 問い詰めて、言葉を足させる。取れる言質があれば手札に加える */
export function question(g: GameState, statementId: string): { state: GameState; text: string; word: Card | null } | null {
  const more = liveStatements(g).find((s) => s.id === statementId)?.more;
  if (g.phase !== 'debate' || !more) return null;
  const word = more.gives && !g.words.includes(more.gives) ? g.case.cards[more.gives]! : null;
  return { state: word ? { ...addCard(g, word.id), words: [...g.words, word.id] } : g, text: more.text, word };
}

/** 線香が燃え尽きた */
export function burnOut(g: GameState): GameState {
  if (g.phase !== 'debate') return g;
  const beads = g.beads - 1;
  return { ...g, beads, phase: beads <= 0 ? 'lost' : g.phase };
}

/** 木魚問答。幕の最後の嘘を剥がしたあと、言い逃れを拍で打ち返す。総打ちなら数珠が戻り、半分も打てなければ弾ける（最後の一つは残る） */
export type MondoRank = 'all' | 'pass' | 'fail';
export const mondoRank = (hits: number, total: number): MondoRank => (hits >= total ? 'all' : hits * 2 >= total ? 'pass' : 'fail');
export function mondo(g: GameState, r: MondoRank): GameState {
  if (g.phase !== 'debate' || r === 'pass') return g;
  return { ...g, beads: r === 'all' ? Math.min(TUNING.maxBeads, g.beads + 1) : Math.max(1, g.beads - 1) };
}

export const dealAmount = (g: GameState, p: PersonId): number => Math.round(g.shares[p] * TUNING.dealRate);
export const exposeAmount = (g: GameState, p: PersonId): number => Math.ceil(g.shares[p] / 2);

export function resolveSecret(g: GameState, choice: 'expose' | 'deal'): GameState {
  const p = g.pending;
  if (!p) return g;
  if (choice === 'expose' && isShut(g, p)) return reveal({ ...g, pending: null }, p); // 蔵の中の者の証しは、そのまま戸を開ける
  if (choice === 'expose') {
    const n = exposeAmount(g, p);
    return {
      ...g, pending: null, pool: g.pool + n, shares: { ...g.shares, [p]: g.shares[p] - n },
      stance: { ...g.stance, [p]: 'hostile' }, testimonies: [...g.testimonies, g.case.people[p].testimony],
    };
  }
  const n = dealAmount(g, p);
  return {
    ...g, pending: null, self: g.self + n, shares: { ...g.shares, [p]: g.shares[p] - n },
    stance: { ...g.stance, [p]: 'ally' }, deals: [...g.deals, p], paid: { ...g.paid, [p]: n },
  };
}

// ---------------------------------------------------------------- 蔵の一票

/** 罪を伏せてやった者のうち、皆の目に、いちばん怪しく映る順。総一は、誰も名を書けないので入らない */
const HUSHED: PersonId[] = ['renji', 'hisako', 'haitani'];
/** 蔵の候補。真壁と、証しを伏せてやった者。誰とも取引していなければ千代 */
export const kuraPair = (g: GameState): [PersonId, PersonId] => ['makabe', HUSHED.find((p) => g.deals.includes(p)) ?? 'chiyo'];
export const isShut = (g: GameState, p?: PersonId): boolean => g.kura?.state === 'shut' && (!p || g.kura.who === p);
/** いま座敷にいない者。閉じ込められているか、帰らなかったか */
export const away = (g: GameState): PersonId | null => (g.kura && g.kura.state !== 'open' ? g.kura.who : null);
export const lost = (g: GameState): PersonId | null => (g.kura?.state === 'lost' ? g.kura.who : null);
/** 証しを握っていて、いつでも見せられるか */
export const canReveal = (g: GameState, p: PersonId): boolean => p !== g.case.ai && g.deals.includes(p);

/** 告発の前に決まったことは、やり直しても変わらない */
const alsoBack = (g: GameState, f: (x: GameState) => GameState): GameState => ({ ...f(g), checkpoint: g.checkpoint?.phase === 'accuse' ? f(g.checkpoint) : g.checkpoint });

/** 名を書く。その者が蔵へ入る */
export const castVote = (g: GameState, who: PersonId): GameState => (g.kura || who === g.case.ai ? g : { ...g, kura: { who, state: 'shut', sat: false } });

/** 伏せていた証しを見せる。口止め料は返し、取り分の半分は没収。蔵の中の者なら、戸が開き、恨みは帳消しになる */
export function reveal(g: GameState, p: PersonId): GameState {
  if (p === g.case.ai || (!isShut(g, p) && !canReveal(g, p))) return g;
  return alsoBack(g, (x) => {
    const back = Math.min(x.self, x.paid[p] ?? 0), had = x.shares[p] + back, n = Math.ceil(had / 2);
    const { [p]: _p, ...paid } = x.paid;
    return {
      ...x, self: x.self - back, pool: x.pool + n, shares: { ...x.shares, [p]: had - n }, paid,
      deals: x.deals.filter((d) => d !== p), stance: { ...x.stance, [p]: isShut(x, p) ? 'neutral' : 'hostile' },
      testimonies: [...x.testimonies, x.case.people[p].testimony], kura: isShut(x, p) ? { ...x.kura!, state: 'open' } : x.kura,
      turn: x.swap && isShut(x, p) ? { state: 'due', holder: null, by: null } : x.turn,
    };
  });
}
/** 戸の前に座る。数珠がひとつ増える */
export const sitByDoor = (g: GameState): GameState =>
  !isShut(g) || g.kura!.sat ? g : { ...g, kura: { ...g.kura!, sat: true }, beads: Math.min(TUNING.maxBeads, g.beads + 1) };
/** 黙り通した。その者の取り分は、残った者で分ける */
export const keepSilent = (g: GameState): GameState => (!isShut(g) ? g : alsoBack(g, (x) => {
  const p = x.kura!.who;
  return { ...x, kura: { ...x.kura!, state: 'lost' }, pool: x.pool + x.shares[p], shares: { ...x.shares, [p]: 0 } };
}));

// ---------------------------------------------------------------- 代わりに、入れ

/** 帳を預けた者が、来る訳。null なら、足が動かない */
export type Reason = 'freed' | 'owed' | 'bond';
export const reasonFor = (g: GameState, p: PersonId): Reason | null =>
  p === g.case.ai ? null : g.kura?.who === p && g.kura.state === 'open' ? 'freed' : g.deals.includes(p) ? 'owed' : (g.bonds[p] ?? 0) > 0 ? 'bond' : null;
/** 香典帳を預けて、蔵へ入る */
export const entrust = (g: GameState, holder: PersonId): GameState =>
  g.turn?.state !== 'due' ? g : alsoBack(g, (x) => ({ ...x, turn: { state: 'in', holder, by: null } }));
/** 出してもらう。来る訳のない者に預けていたら、AIが帳を取ってくる。借りのある者は、伏せていた証しも貼らせて、味方のまま残る */
export function release(g: GameState): GameState {
  const h = g.turn?.holder;
  if (g.turn?.state !== 'in' || !h) return g;
  const why = reasonFor(g, h), by = why ? h : g.case.ai;
  return alsoBack(g, (x) => {
    const y: GameState = { ...x, turn: { state: 'out', holder: h, by } };
    if (!why) return y;
    const back = why === 'owed' ? Math.min(x.self, x.paid[h] ?? 0) : 0, { [h]: _h, ...paid } = x.paid;
    return {
      ...y, stance: { ...x.stance, [h]: 'ally' },
      ...(why === 'owed' ? { self: x.self - back, shares: { ...x.shares, [h]: x.shares[h] + back }, paid, deals: x.deals.filter((d) => d !== h), testimonies: [...x.testimonies, x.case.people[h].testimony] } : {}),
    };
  });
}

export function endDebate(g: GameState): GameState {
  if (g.phase !== 'debate' || g.pending || liesLeft(g) > 0) return g;
  if (roundOf(g)?.second || roundOf(g)?.sift || g.half) return { ...g, phase: 'theory' };
  const act = g.act + 1;
  const next = g.case.acts[act];
  if (next) return { ...g, act, phase: 'investigate', ap: next.ap };
  const s: GameState = { ...g, phase: 'accuse' };
  return { ...s, checkpoint: { ...s, checkpoint: null } };
}

/** 見立てを書いて、先へ進む。前半のあとなら後半の論戦へ、後半のあとなら次の幕へ */
export function writeGuess(g: GameState, guess: Guess): GameState {
  if (g.phase !== 'theory' || roundOf(g)?.sift) return g;
  const s: GameState = { ...g, guesses: [...g.guesses, guess], words: [] };
  if (!g.half) { const x: GameState = { ...s, half: 1, phase: 'debate' }; return { ...x, checkpoint: { ...x, checkpoint: null } }; }
  // 言質は幕の終わりに手放す。告発の札選びを、紛らわしくしないため
  const act = g.act + 1;
  return { ...s, half: 0, act, phase: 'investigate', ap: g.case.acts[act]!.ap, found: s.found.filter((id) => g.case.cards[id]!.kind !== 'word') };
}

/** 告白を疑い、本人に訊く。人間なら証しが返ってきて、疑ったことだけが残る。数珠は動かない */
export function doubt(g: GameState, p: PersonId): GameState {
  if (g.phase !== 'theory' || !roundOf(g)?.sift?.includes(p) || g.asked.includes(p)) return g;
  return { ...g, asked: [...g.asked, p] };
}
/** 告白の頁を閉じて、次の幕へ。決めないまま閉じてもよい */
export function closeSift(g: GameState, picked: PersonId | null): GameState {
  if (g.phase !== 'theory' || !roundOf(g)?.sift) return g;
  const act = g.act + 1;
  return { ...g, picked, act, phase: 'investigate', ap: g.case.acts[act]!.ap };
}

// ---------------------------------------------------------------- 最終告発

/** 人間を指名すると、本人が潔白の証拠を突き返してくる */
export function accuse(g: GameState, p: PersonId): { state: GameState; correct: boolean } {
  if (g.phase !== 'accuse') return { state: g, correct: false };
  if (p === g.case.ai) return { state: { ...g, phase: 'proof', target: p, proofs: [] }, correct: true };
  const beads = Math.max(0, g.beads - TUNING.wrongAccuseBeads);
  return { state: { ...g, beads, phase: beads <= 0 ? 'lost' : 'accuse' }, correct: false };
}

export function proofIsValid(c: CaseFile, step: number, cardId: string): boolean {
  const f = c.cards[cardId]?.fact;
  if (!f) return false;
  const aiSays = [...c.rounds.flatMap((r) => flatStatements(r.statements)), ...(c.loose ?? [])].filter((s) => s.speaker === c.ai && s.lie);
  if (step === 0) {
    return aiSays.some((s) => s.claim.t === 'at' && contradicts(f, s.claim));
  }
  if (step === 1) return aiSays.some((s) => s.claim.t === 'experienced' && contradicts(f, s.claim));
  return contradicts(f, { t: 'at', person: c.scapegoat, slot: c.deathSlot, room: 'study' });
}

export function submitProof(g: GameState, cardId: string): { state: GameState; ok: boolean } {
  if (g.phase !== 'proof' || !g.found.includes(cardId)) return { state: g, ok: false };
  const ok = proofIsValid(g.case, g.proofs.length, cardId);
  const proofs = [...g.proofs, ok];
  return { state: { ...g, proofs, phase: proofs.length >= 3 ? 'verdict' : 'proof' }, ok };
}

export interface Vote { person: PersonId; stance: Stance; need: number; /** 縁があれば、必要な心証がひとつ減る */ bond: boolean; yes: boolean }
export interface Tally { conviction: number; proofs: number; shadowBonus: boolean; leaked: boolean; votes: Vote[]; yes: number; pass: boolean }

/** 証明が 1 つもなければ、票を買い占めていても成立しない */
export const bonded = (g: GameState, p: PersonId): boolean => (g.bonds[p] ?? 0) >= TUNING.bondTalks;

/** 寝ずの番で一話聞く。一話目で数珠がひとつ増え、二話目で縁が結ばれる。やり直しても、聞いた話は消えない */
export function sitWith(g: GameState, p: PersonId): GameState {
  const n = Math.min(TUNING.bondTalks, (g.bonds[p] ?? 0) + 1);
  if (n === g.bonds[p]) return g;
  const add = (x: GameState): GameState => ({ ...x, bonds: { ...x.bonds, [p]: n }, beads: n === 1 ? Math.min(TUNING.maxBeads, x.beads + 1) : x.beads });
  return { ...add(g), checkpoint: g.checkpoint && add(g.checkpoint) };
}

export function tally(g: GameState): Tally {
  const proofs = g.proofs.filter(Boolean).length;
  const shadowBonus = g.testimonies.filter((t) => t.witness !== g.case.ai).length >= 2;
  const conviction = proofs + (shadowBonus ? 1 : 0);
  // 帰らなかった者の紙から、黙っていたことが皆に知れる
  const leaked = !!lost(g) || g.deals.length >= TUNING.dealsBeforeLeak || g.deals.includes(g.case.ai);
  const votes = PERSON_IDS.filter((p) => p !== g.target && p !== lost(g)).map((p): Vote => {
    const stance: Stance = g.stance[p] === 'ally' ? 'ally' : leaked ? 'hostile' : g.stance[p];
    const bond = bonded(g, p);
    const need = Math.max(1, (stance === 'ally' ? 1 : stance === 'neutral' ? 2 : 3) - (bond ? 1 : 0));
    return { person: p, stance, need, bond, yes: conviction >= need };
  });
  const yes = 1 + votes.filter((v) => v.yes).length;
  return { conviction, proofs, shadowBonus, leaked, votes, yes, pass: proofs > 0 && yes >= TUNING.votesNeeded };
}

export function settle(g: GameState): GameState {
  if (g.phase !== 'verdict') return g;
  if (!tally(g).pass) return { ...g, phase: 'lost' };
  // AI の取り分は暴いた者へ。没収分は生き残った者で等分し、端数は暴いた者へ
  const alive = g.case.humans.filter((p) => p !== lost(g)), each = Math.floor(g.pool / (alive.length + 1));
  const shares = { ...g.shares };
  for (const p of alive) shares[p] += each;
  const self = g.self + shares[g.case.ai] + (g.pool - each * alive.length);
  shares[g.case.ai] = 0;
  return { ...g, phase: 'won', shares, self, pool: 0 };
}

/** その場からやり直す。数珠は最低限まで戻す */
export function retry(g: GameState): GameState {
  const c = g.checkpoint;
  if (!c) return g;
  return { ...c, beads: Math.max(c.beads, TUNING.retryBeads), checkpoint: c };
}

export type Rank = { title: string; text: string };
export function rank(g: GameState): Rank {
  const humanDeals = g.deals.filter((p) => p !== g.case.ai).length;
  const r = TEXT.ranks;
  if (lost(g)) return r.silent;
  if (g.deals.includes(g.case.ai)) return r.machine;
  if (humanDeals === 0) return r.none;
  if (humanDeals === 6) return r.all;
  return humanDeals >= 3 ? r.many : r.few;
}
