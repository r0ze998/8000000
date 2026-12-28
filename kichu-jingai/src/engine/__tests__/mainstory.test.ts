import { describe, expect, it } from 'vitest';
import { flatStatements, generateCase, validateCase } from '..';

/**
 * 本編の脚本（src/ui/main/）は、この事件の配役だけを前提に書いてある。
 * 事件生成を変えて配役がずれると、脚本が真相と食い違う。落ちたら、脚本に合う番号を選び直すこと。
 */
const c = generateCase(10126);
const liars = c.rounds.map((r) => [...new Set(flatStatements(r.statements).filter((s) => s.lie).map((s) => s.speaker))].sort());

describe('本編の事件（10126）', () => {
  it('不変条件を満たす', () => { expect(validateCase(c)).toEqual([]); });
  it('AIはひな、罪を着せられるのは総一、死亡時刻は二十二時半', () => {
    expect([c.ai, c.scapegoat, c.slots[c.deathSlot]]).toEqual(['hina', 'soichi', '二十二時半']);
  });
  it('幕ごとに剥がれる者が、脚本の順番どおり', () => {
    expect(liars).toEqual([['hina', 'hisako', 'renji'], ['haitani', 'hina', 'soichi'], ['chiyo', 'hina', 'makabe']]);
  });
  it('総一の自白を崩す札は、離れに残った跡である', () => {
    const alibi = Object.values(c.cards).filter((k) => k.fact.t === 'at' && k.fact.person === 'soichi' && k.fact.slot === c.deathSlot);
    expect(alibi.map((k) => k.room)).toEqual(['hanare']);
  });
  it('総一の罪は遺言の偽造、ひなが借りた罪は退学通知の焼却', () => {
    expect([c.people.soichi.secretId, c.people.hina.secretId]).toEqual(['soichi-forge', 'hina-expelled']);
  });
});
