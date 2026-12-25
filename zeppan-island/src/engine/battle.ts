/** 札合わせ。夜襲と闘技場で使う、手札1枚ずつを同時に出す勝負。勝敗の結果だけを呼び出し側へ返す */
import { BASICS, BATTLE, CARDS, MOVES, MOVE_IDS, RAID_STYLE, TIERS, cardLabel, fightOf, nameOf } from './data';
import { distinct, feel, gain, hurt, isNpc, log, you, type Ctx } from './core';
import { chance, pick, shuffle, weighted } from './rng';
import type { Actor, Battle, Clash, Depth, Fuda, GameState, Move, NpcId, Raid, Side } from './types';
import { resolve } from './combat';
import { drawRank } from './world';

const side = (s: GameState, body: number, cards: Fuda[]): Side => {
  const deck = shuffle(s, [...cards, ...BASICS]);
  return { body, max: body, hand: deck.splice(0, BATTLE.hand), deck, next: 0 };
};
/** 持っている種類を1枚ずつ持ち込む。掴まされた偽札も、本人は本物と信じて入れる */
export const deckOf = (a: Actor): Fuda[] => CARDS.map((_, i) => i).filter((i) => a.cards[i]! + a.fakes[i]! > 0);

/** 種類を集めた者ほど、強い殺気を向けられる */
export const menaceOf = (s: GameState, id: NpcId) => RAID_STYLE[id].menace + BATTLE.greed.filter((n) => distinct(you(s)) >= n).length;

/** 相手の次の一枚と、見せる構えを決める */
function plan(s: GameState, b: Battle) {
  const hand = b.foe.hand;
  const prev = b.last ? fightOf(b.last.foe).type : null;
  const w = (f: Fuda) => {
    const d = fightOf(f);
    if (b.steady === false && prev && d.type === prev && hand.some((h) => fightOf(h).type !== prev)) return 0;
    return (d.power + 1) * (d.type === b.likes ? 1.9 : 1);
  };
  b.plan = weighted(s, hand, w) ?? hand[0]!;
  const real = fightOf(b.plan).type;
  b.tell = b.veiled ? null : b.clear || chance(s, b.honest) ? real : pick(s, MOVE_IDS.filter((m) => m !== real));
}

export function startRaid(x: Ctx, atk: Actor, raid: Raid) {
  const { s } = x;
  if (!isNpc(atk.id)) throw new Error('襲うのはライバルだけ');
  const st = RAID_STYLE[atk.id];
  s.battle = {
    raid, tier: null, round: 1, honest: st.honest, likes: st.likes, menace: menaceOf(s, atk.id), clear: false, veiled: false,
    you: side(s, BATTLE.body, deckOf(you(s))), foe: side(s, BATTLE.body, deckOf(atk)), plan: 0, tell: null, last: null,
  };
  plan(s, s.battle);
  x.ev.push({ t: 'battle', raid, tier: null });
}
export function startDuel(x: Ctx, tier: Depth) {
  const { s } = x;
  const t = TIERS[tier]!;
  s.battle = {
    raid: null, tier, round: 1, honest: t.honest, likes: t.likes, menace: t.menace, clear: false, veiled: false, steady: tier !== 2,
    you: side(s, BATTLE.body, deckOf(you(s))), foe: side(s, t.body, [...t.deck]), plan: 0, tell: null, last: null,
  };
  plan(s, s.battle);
  x.ev.push({ t: 'battle', raid: null, tier });
}

/** 相性。1なら a が有利 */
export function edgeOf(a: Fuda, b: Fuda, muteA = false, muteB = false): 1 | 0 | -1 {
  const p = fightOf(a), q = fightOf(b);
  let e: number = MOVES[p.type].beats === q.type ? 1 : MOVES[q.type].beats === p.type ? -1 : 0;
  if (p.art === 'peerless' && !muteA) e = 1;
  if (q.art === 'peerless' && !muteB) e = -1;
  // 逆さ時計は、自分が不利なときだけ針を戻す
  if (p.art === 'reverse' && !muteA && e < 0) e = 1;
  else if (q.art === 'reverse' && !muteB && e > 0) e = -1;
  return e as 1 | 0 | -1;
}

/** 2枚をぶつけたときの中身。乱数も状態も使わないので、画面の予告にも同じ計算を使える */
export function judge(mine: Fuda, theirs: Fuda, myNext: number, foeNext: number): Pick<Clash, 'you' | 'foe' | 'edge' | 'youPower' | 'foePower' | 'hit' | 'damage' | 'muteYou' | 'muteFoe'> {
  const p = fightOf(mine), q = fightOf(theirs);
  const muteYou = q.art === 'mute', muteFoe = p.art === 'mute';
  const edge = edgeOf(mine, theirs, muteYou, muteFoe);
  const youPower = Math.max(0, p.power + myNext + (edge > 0 ? BATTLE.edge : 0));
  const foePower = Math.max(0, q.power + foeNext + (edge < 0 ? BATTLE.edge : 0));
  const hit = youPower === foePower ? null : youPower > foePower ? 'foe' : 'you';
  const lost = hit === 'you' ? p : q, muted = hit === 'you' ? muteYou : muteFoe;
  let damage = Math.abs(youPower - foePower);
  if (hit && !muted && lost.art === 'debt') damage += 2;
  if (hit && !muted && lost.art === 'still') damage = 0;
  return { you: mine, foe: theirs, edge, youPower, foePower, hit, damage, muteYou, muteFoe };
}

function draw(s: GameState, d: Side) {
  if (d.hand.length >= BATTLE.hand) return;
  if (!d.deck.length) d.deck = shuffle(s, BASICS.filter((f) => !d.hand.includes(f)));
  const f = d.deck.shift();
  if (f !== undefined) d.hand.push(f);
}

export function play(x: Ctx, card: Fuda) {
  const { s } = x;
  const b = s.battle!;
  const me = you(s);
  const r = judge(card, b.plan, b.you.next, b.foe.next + b.menace);
  const c: Clash = { ...r, notes: [] };
  b.you.next = 0; b.foe.next = 0;
  b.you.hand.splice(b.you.hand.indexOf(card), 1);
  b.foe.hand.splice(b.foe.hand.indexOf(b.plan), 1);
  const foe = b.raid ? s.actors[b.raid.attacker] : null;
  for (const [mine, f, muted] of [[true, card, c.muteYou], [false, b.plan, c.muteFoe]] as const) {
    const art = fightOf(f).art, self = mine ? b.you : b.foe, other = mine ? b.foe : b.you, who = mine ? 'あなた' : foeName(b);
    if (!art) continue;
    if (muted) { c.notes.push(`${who}の技は、湿って消えた`); continue; }
    if (art === 'mend') { self.body = Math.min(self.max, self.body + 3); c.notes.push(`${who}の体勢が3戻る`); }
    if (art === 'twin') { self.next += 3; c.notes.push(`${who}の次の札は強さ＋3`); }
    if (art === 'lull') { other.next -= 3; c.notes.push(`${mine ? foeName(b) : 'あなた'}の次の札は強さ−3`); }
    if (art === 'sight') { if (mine) { b.clear = true; b.veiled = false; c.notes.push('相手の構えが、もう嘘をつけない'); } else { b.veiled = true; b.clear = false; c.notes.push('相手の構えが見えなくなった'); } }
    if (art === 'purse' && c.hit === (mine ? 'foe' : 'you')) {
      const from = mine ? foe : me, to = mine ? me : foe;
      const g = Math.min(BATTLE.purse, from ? from.gold : BATTLE.purse);
      if (from) from.gold -= g;
      if (to) to.gold += g;
      c.notes.push(mine ? `財布が${g}両を噛み取った` : `財布に${g}両を噛み取られた`);
    }
    if (art === 'reverse' && c.edge === (mine ? 1 : -1) && MOVES[fightOf(mine ? b.plan : card).type].beats === fightOf(f).type) c.notes.push('針が戻り、相性が逆さになった');
    if (art === 'still' && c.hit === (mine ? 'you' : 'foe')) c.notes.push('鐘が鳴り、傷が消えた');
  }
  if (c.hit === 'you') b.you.body = Math.max(0, b.you.body - c.damage);
  if (c.hit === 'foe') b.foe.body = Math.max(0, b.foe.body - c.damage);
  b.last = c;
  const done = b.you.body <= 0 || b.foe.body <= 0 || b.round >= BATTLE.rounds;
  // 残りの体勢で比べる。並んだら、場を守っている側の勝ち
  const won = done && (b.you.body === b.foe.body ? !!b.raid : b.you.body > b.foe.body);
  x.ev.push({ t: 'clash', battle: structuredClone(b), over: done ? (won ? 'win' : 'lose') : null });
  if (done) { settle(x, won, false); return; }
  b.round++;
  draw(s, b.you);
  draw(s, b.foe);
  plan(s, b);
}
export const foeName = (b: Battle) => (b.raid ? nameOf(b.raid.attacker) : TIERS[b.tier!]!.foe);

/** 勝負を閉じて、賭かっていた物を動かす */
export function settle(x: Ctx, won: boolean, yielded: boolean) {
  const { s } = x;
  const b = s.battle!;
  const me = you(s);
  s.battle = null;
  if (!yielded) s.stats[won ? 'won' : 'lost']++;
  if (b.raid) {
    const atk = s.actors[b.raid.attacker];
    if (won) {
      const g = Math.min(atk.gold, BATTLE.spoils);
      atk.gold -= g;
      me.gold += g;
      feel(s, atk.id, 'you', -6);
      log(x, `${nameOf(atk.id)}を返り討ちにした。${g}両を置いて逃げた。`, 'good');
      return;
    }
    resolve(x, atk, me, b.raid.kind, b.raid.card, null);
    // 夜襲の傷だけで死ぬことはない
    if (!yielded && s.phase !== 'over') { const d = Math.min(BATTLE.wound, me.hp - 1); if (d > 0) hurt(x, me, d, '夜襲の傷'); }
    return;
  }
  const t = TIERS[b.tier!]!;
  if (!won) {
    log(x, yielded ? `${t.foe}に背を向けた。` : `${t.foe}に敗れた。HPを${t.dmg}失った。`, 'bad');
    if (!yielded) hurt(x, me, t.dmg, `${t.foe}との勝負`);
    return;
  }
  if (b.tier === 0) { me.gold += 500; log(x, `${t.foe}に勝った。500両。`, 'good'); return; }
  const c = drawRank(s, b.tier === 1 ? { C: 1, B: 3 } : { B: 1, A: 4 });
  if (c === null) { me.gold += t.fee * 4; log(x, `${t.foe}に勝った。渡せる札は尽きていた。代わりに${t.fee * 4}両。`, 'good'); return; }
  log(x, `${t.foe}に勝った。${cardLabel(c)}を得た。`, 'good');
  gain(x, me, c, '闘技場');
}

/** 呪符は、札を出す代わりに切れる。反射は強奪のときだけ勝負を終わらせる */
export function castInRaid(x: Ctx, use: 'WARD' | 'COUNTER') {
  const { s } = x;
  const b = s.battle!, raid = b.raid!;
  if (use === 'COUNTER' && raid.kind !== 'STEAL') {
    you(s).spells.COUNTER--;
    const text = `「反射」を構えたが、${nameOf(raid.attacker)}の狙いは強奪ではなかった。`;
    x.ev.push({ t: 'spell', spell: 'COUNTER', by: 'you', target: raid.attacker, text, ok: false });
    log(x, text, 'bad');
    b.exposed = true;
    return;
  }
  s.battle = null;
  resolve(x, s.actors[raid.attacker], you(s), raid.kind, raid.card, use);
}

/** 自動対戦と予告に使う、見えている構えだけからの期待値 */
export function outlook(b: Battle, card: Fuda): number {
  // 相手の手札は知らない。構えの型の、並の札が来ると見なす
  const p = b.veiled || !b.tell ? null : b.clear ? 1 : b.honest;
  const vs = (m: Move) => { const r = judge(card, BASICS[MOVE_IDS.indexOf(m)]!, b.you.next, b.foe.next + b.menace + 1); return r.hit === 'foe' ? r.damage : r.hit === 'you' ? -r.damage : 0; };
  return MOVE_IDS.reduce((n, m) => n + vs(m) * (p === null ? 1 / 3 : m === b.tell ? p : (1 - p) / 2), 0);
}
