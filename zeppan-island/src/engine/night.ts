/** 夜と夜明け。途中で札合わせに止まれるよう、手番は state.queue に置く */
import { BAL, LAST_DAY, NPCS, cardLabel, nameOf } from './data';
import { distinct, feel, finish, heal, isNpc, living, log, pactOf, rivals, type Ctx } from './core';
import { act, armForRally } from './ai';
import { explodeBomb } from './combat';
import { shuffle } from './rng';
import type { NpcId } from './types';
import { hammerAlone, morning } from './world';

export const actionsOn = (day: number) => (day >= BAL.wakefulFrom ? 3 : 2);

export function startNight(x: Ctx) {
  const { s } = x;
  s.phase = 'night';
  s.contact = null;
  s.battle = null;
  s.hilo = null;
  s.visit = null;
  s.raids = {};
  x.ev.push({ t: 'night' });
  hammerAlone(x);
  armForRally(x);
  const ids = rivals(s).map((a) => a.id as NpcId);
  s.queue = [
    ...shuffle(s, ids).map((ai) => ({ ai, step: 0 as const })),
    ...shuffle(s, ids).map((ai) => ({ ai, step: 1 as const })),
    ...(s.day >= BAL.wakefulFrom ? shuffle(s, ids).map((ai) => ({ ai, step: 2 as const })) : []),
  ];
  runQueue(x);
}

export function runQueue(x: Ctx) {
  const { s } = x;
  while (s.phase === 'night') {
    if (s.battle) return;
    const q = s.queue.shift();
    if (!q) { dawn(x); return; }
    act(x, s.actors[q.ai], q.step);
  }
}

function dawn(x: Ctx) {
  const { s } = x;
  // 製本の判定は、その夜の攻防がすべて済んでから
  if (s.binding && s.binding.night <= s.day) {
    const who = s.binding.actor;
    if (who === 'you') { finish(x, { kind: 'escape', day: s.day }); log(x, 'あなたの製本が終わった。船が来る。', 'gold'); }
    else { finish(x, { kind: 'rival', day: s.day, by: who }); log(x, `${nameOf(who)}の製本が終わった。船は一隻しか来ない。`, 'bad'); }
    return;
  }
  for (const a of living(s)) {
    if (!a.bomb) continue;
    a.bomb.fuse--;
    if (a.bomb.fuse <= 0) explodeBomb(x, a);
    else if (a.id === 'you') x.ev.push({ t: 'bomb', by: a.bomb.by, fuse: a.bomb.fuse, demand: a.bomb.demand });
    if (s.ending) return;
  }
  if (s.day >= LAST_DAY) { finish(x, { kind: 'timeout', day: s.day }); log(x, '十二日目の夜が明けた。島が沈む。', 'bad'); return; }

  s.day++;
  s.phase = 'day';
  s.ap = actionsOn(s.day);
  x.ev.push({ t: 'dawn', day: s.day });
  for (const a of living(s)) {
    a.hushed = false;
    if (a.sleep > 0) a.sleep--;
    heal(a, BAL.nightHeal);
    a.gold += isNpc(a.id) ? NPCS[a.id].income : BAL.stipend;
    for (const t of living(s)) if (a.att[t.id] < 0) a.att[t.id] += 2;
  }
  exposeFakes(x);
  s.pacts = s.pacts.filter((p) => p.until >= s.day);
  morning(x);
  if (s.day === BAL.wakefulFrom) log(x, '水が足首まで来た。もう誰も眠らない。今日から全員の手番が1つ増える。', 'alarm');
  shareIntel(x);
}

function exposeFakes(x: Ctx) {
  const { s } = x;
  for (const f of s.fakeFrom ?? []) {
    feel(s, f.victim, f.by, -50);
    if (f.by === 'you') log(x, `${nameOf(f.victim)}が、あなたの${cardLabel(f.card)}は偽札だと気づいた。`, 'bad');
  }
  s.fakeFrom = [];
  for (const a of living(s)) {
    a.fakes.forEach((n, i) => {
      if (!n) return;
      a.fakes[i] = 0;
      if (a.id !== 'you') return;
      // 掴まされた偽札は、こちらの武器になる
      a.spells.FAKE += n;
      x.ev.push({ t: 'lose', card: i, how: '偽札' });
      log(x, `${cardLabel(i)}は偽札だった。墨が朝露で滲んでいる。呪符「偽造」として手元に残る。`, 'bad');
    });
  }
}

function shareIntel(x: Ctx) {
  const { s } = x;
  for (const a of rivals(s)) {
    if (!pactOf(s, 'you', a.id)) continue;
    s.intel[a.id] = { day: s.day, cards: [...a.cards], spells: { ...a.spells }, gold: a.gold };
    if (distinct(a) >= 7) log(x, `${nameOf(a.id)}の返事が、少し短くなった。`, 'plain');
  }
}
