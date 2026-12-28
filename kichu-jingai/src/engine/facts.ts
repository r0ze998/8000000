import type { Card, CaseFile, Claim, Fact, PersonId, Statement, Testimony } from './types';
import { PEOPLE, PERSON_IDS } from './data/people';

/** 札の事実が、証言の主張と両立しないか。文面ではなく型の上で判定する */
export function contradicts(fact: Fact, claim: Claim): boolean {
  if (claim.t === 'say' || fact.t === 'word') return false;
  if (claim.t === 'experienced') return fact.t === 'world' && fact.key === claim.key;
  if (fact.t === 'empty') return fact.slot === claim.slot && fact.room === claim.room;
  if (fact.t === 'at') {
    return fact.person === claim.person && fact.slot === claim.slot && fact.room !== claim.room;
  }
  return false;
}

/** その札で、その発言が崩れるか */
export const breaks = (card: Card, st: Statement): boolean => (st.breakers ? st.breakers.includes(card.id) : contradicts(card.fact, st.claim));

/**
 * 「h が AI（＝死亡時刻に書斎にいた）」という仮説が、手元の事実と両立するか。
 * 規則: 物証は真。証言は、証人が AI でなければ真。
 */
export function hypothesisHolds(
  h: PersonId,
  deathSlot: number,
  facts: readonly Fact[],
  testimonies: readonly Testimony[],
): boolean {
  for (const f of facts) {
    if (f.t === 'at' && f.person === h && f.slot === deathSlot && f.room !== 'study') return false;
  }
  for (const w of testimonies) {
    if (w.witness !== h && PEOPLE[h].traits[w.trait] !== w.value) return false;
  }
  return true;
}

/** AI であり得る人物を総当たりで求める */
export function candidates(
  deathSlot: number,
  facts: readonly Fact[],
  testimonies: readonly Testimony[] = [],
): PersonId[] {
  return PERSON_IDS.filter((h) => hypothesisHolds(h, deathSlot, facts, testimonies));
}

export const allFacts = (c: CaseFile): Fact[] => Object.values(c.cards).map((k) => k.fact);
