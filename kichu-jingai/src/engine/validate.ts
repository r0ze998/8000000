import { PERSON_IDS } from './data/people';
import { SECRETS } from './data/secrets';
import { allFacts, breaks, candidates } from './facts';
import type { Card, CaseFile, Round, Statement } from './types';

export function flatStatements(sts: readonly Statement[]): Statement[] {
  return sts.flatMap((s) => (s.next ? [s, s.next] : [s]));
}

/** 事件の不変条件を検査し、破れているものを列挙する。空なら破綻なし */
export function validateCase(c: CaseFile): string[] {
  const errs: string[] = [];
  const bad = (cond: boolean, msg: string) => { if (cond) errs.push(msg); };

  // 真相
  bad(PERSON_IDS.filter((p) => c.people[p].isAI).length !== 1, 'AI が 1 人ではない');
  bad(c.humans.length !== 6 || c.humans.includes(c.ai), '人間が 6 人ではない');
  const atDeath = PERSON_IDS.map((p) => c.people[p].log[c.deathSlot]);
  bad(new Set(atDeath).size !== 7, '死亡時刻に同じ部屋にいた者がいる');
  bad(c.people[c.ai].log[c.deathSlot] !== 'study', 'AI が書斎にいない');
  for (const p of c.humans) {
    const s = SECRETS.find((x) => x.id === c.people[p].secretId);
    bad(s?.person !== p || s.room !== c.people[p].log[c.deathSlot], `${p} の罪と居場所が合わない`);
  }

  // 物証と行動ログ
  for (const card of Object.values(c.cards)) {
    const f = card.fact;
    if (f.t === 'at') bad(c.people[f.person].log[f.slot] !== f.room, `${card.id} が行動ログと矛盾`);
    if (f.t === 'empty') {
      // 「封が破れていない」等は終夜の無人を意味するので、全刻で検査する
      bad(PERSON_IDS.some((p) => c.people[p].log.includes(f.room)), `${card.id} の部屋に人がいる`);
    }
  }

  // 論戦
  const have = new Set(c.startCards);
  c.rounds.flatMap((r, i) => (r.second ? [[r, i], [r.second, i]] : [[r, i]]) as [Round, number][]).forEach(([r, i]) => {
    for (const s of c.acts[i]?.spots ?? []) if (s.kind === 'key') have.add(s.cardId);
    for (const id of r.hand) bad(!have.has(id), `第${i + 1}幕の手札 ${id} が未入手`);
    if (r.second) for (const s of flatStatements(r.statements)) if (s.more?.gives) have.add(s.more.gives); // 前半で必ず取る言質は、後半の手札に入れてよい
    // 言質は、その論戦の中で問い詰めれば取れるもの
    const words = flatStatements(r.statements).flatMap((s) => (s.more?.gives ? [s.more.gives] : []));
    const hand = [...r.hand, ...words].map((id) => c.cards[id] as Card);
    for (const st of flatStatements(r.statements)) {
      const breakers = hand.filter((k) => breaks(k, st));
      if (st.lie) bad(breakers.length === 0, `嘘 ${st.id} を崩す札がない`);
      else bad(breakers.length > 0, `真実 ${st.id} が崩せてしまう`);
      if (st.claim.t === 'at') {
        if (st.lie === 'dodge' || st.lie === 'error') continue;
        const isTrue = c.people[st.claim.person].log[st.claim.slot] === st.claim.room;
        bad(isTrue === !!st.lie, `${st.id} の真偽が行動ログと合わない`);
      }
      bad(!/\[\[.+\]\]/.test(st.text) || /[{}]/.test(st.text), `${st.id} の文面が不正`);
    }
  });

  // 場の外の発言
  for (const st of c.loose ?? []) bad(!Object.values(c.cards).some((k) => breaks(k, st)), `場の外の嘘 ${st.id} を崩す札がない`);

  // 解の一意性（物証だけで足りること）
  const sol = candidates(c.deathSlot, allFacts(c));
  bad(sol.length !== 1 || sol[0] !== c.ai, `解が一意でない: ${sol.join(',')}`);
  bad(!Object.values(c.cards).some((k) => k.fact.t === 'at' && k.fact.person === c.scapegoat), '偽証を反駁できない');
  return errs;
}
