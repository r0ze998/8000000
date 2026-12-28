import { describe, expect, it } from 'vitest';
import { flatStatements, generateCase, newGame, PEOPLE, PERSON_IDS, rank, ROOMS, SECRETS, SLIP_BY_KEY, TRAIT_LABEL, useEnglish, validateCase, type CaseFile } from '..';

const SEEDS = Array.from({ length: 100 }, (_, i) => i + 1);
/** 文面を除いた、事件の骨組み */
const bones = (c: CaseFile) => JSON.stringify({
  ai: c.ai, humans: c.humans, scapegoat: c.scapegoat, acts: c.acts, deathSlot: c.deathSlot,
  people: PERSON_IDS.map((p) => [c.people[p].log, c.people[p].secretId, c.people[p].share, c.people[p].testimony.trait, c.people[p].testimony.value]),
  cards: Object.values(c.cards).map((k) => [k.id, k.room, k.art, k.fact]),
  rounds: c.rounds.map((r) => [r.hand, flatStatements(r.statements).map((s) => [s.id, s.speaker, s.claim, s.lie])]),
});
const CJK = /[\u3000-\u303f\u3040-\u30ff\u4e00-\u9fff\uff00-\uffef]/;

describe('英語版', () => {
  const ja = SEEDS.map((s) => bones(generateCase(s)));
  useEnglish();
  const en = SEEDS.map((s) => generateCase(s));

  it('同じシードなら、日本語版と同じ事件になる', () => {
    en.forEach((c, i) => { expect(bones(c)).toBe(ja[i]); expect(validateCase(c)).toEqual([]); });
  });
  it('事件の文面に日本語が残らない（【】は痕跡の印なので除く）', () => {
    for (const c of en) expect(JSON.stringify(c).replace(/[【】]/g, '')).not.toMatch(CJK);
    expect(JSON.stringify([PEOPLE, ROOMS, SECRETS, SLIP_BY_KEY, TRAIT_LABEL, rank(newGame(1))]).replace(/[【】]/g, '')).not.toMatch(CJK);
  });
  it('札と証言が、画面に収まる長さに収まっている', () => {
    for (const c of en) {
      for (const k of Object.values(c.cards)) expect(k.text.length, k.text).toBeLessThanOrEqual(118);
      for (const s of c.rounds.flatMap((r) => flatStatements(r.statements))) expect(s.text.length, s.text).toBeLessThanOrEqual(150);
    }
  });
  it('言った場所と急所が食い違わない', () => {
    for (const c of en) for (const s of c.rounds.flatMap((r) => flatStatements(r.statements))) if (s.claim.t === 'at') expect(s.text).toContain(ROOMS[s.claim.room].within);
  });
});
