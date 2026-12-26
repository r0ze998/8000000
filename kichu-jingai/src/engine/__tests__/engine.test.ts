import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  accuse, allFacts, candidates, contradicts, endDebate, generateCase, mondo, mondoRank, liesLeft, liveStatements, missingKeys, newGame,
  PEOPLE, PERSON_IDS, press, proofIsValid, rank, resolveSecret, retry, search, SECRETS, settle, startDebate, strike,
  bonded, sitWith, submitProof, tally, totalShare, burnOut, TUNING, validateCase, type CaseFile, type GameState,
} from '..';
import { Rng } from '../rng';

const SEEDS = Array.from({ length: 100 }, (_, i) => i + 1);
const facts = (g: GameState) => g.found.map((id) => g.case.cards[id]!.fact);

/** 公開情報（証言・手札・矛盾の規則）だけで最後まで遊ぶ。正解データは参照しない */
function play(seed: number, choose: (n: number) => 'expose' | 'deal', opts: { search?: boolean } = {}): GameState {
  let g = newGame(seed);
  const conserve = () => expect(totalShare(g)).toBe(1000);
  let n = 0;
  for (let act = 0; act < 3; act++) {
    expect(g.phase).toBe('investigate');
    if (opts.search !== false) {
      const spots = g.case.acts[act]!.spots;
      for (const s of [...spots].sort((a, b) => Number(b.kind === 'key') - Number(a.kind === 'key'))) {
        g = search(g, s.id).state;
        conserve();
      }
      expect(missingKeys(g)).toEqual([]);
      expect(g.ap).toBe(0);
    }
    g = startDebate(g).state;
    conserve();
    for (let guard = 0; liesLeft(g) > 0; guard++) {
      expect(guard).toBeLessThan(10);
      const hand = g.case.rounds[act]!.hand;
      const hit = liveStatements(g).flatMap((s) => hand
        .filter((id) => contradicts(g.case.cards[id]!.fact, s.claim)).map((id) => ({ s, id })))[0];
      expect(hit).toBeDefined();
      const r = strike(g, hit!.s.id, hit!.id, guard % 2 === 0);
      expect(r.result.type).toBe('break');
      g = r.state;
      conserve();
      if (g.pending) g = resolveSecret(g, choose(n++));
      conserve();
    }
    g = endDebate(g);
  }
  expect(g.phase).toBe('accuse');
  const sol = candidates(g.case.deathSlot, facts(g), g.testimonies);
  expect(sol).toHaveLength(1);
  const a = accuse(g, sol[0]!);
  expect(a.correct).toBe(true);
  g = a.state;
  for (let step = 0; step < 3; step++) {
    const id = g.found.find((x) => proofIsValid(g.case, step, x));
    expect(id).toBeDefined();
    const r = submitProof(g, id!);
    expect(r.ok).toBe(true);
    g = r.state;
  }
  g = settle(g);
  conserve();
  return g;
}

describe('事件生成（100 シード）', () => {
  const cases = SEEDS.map(generateCase);

  it('全事件が不変条件を満たす', () => {
    for (const c of cases) expect(validateCase(c), `seed ${c.seed}`).toEqual([]);
  });

  it('物証だけで AI がちょうど 1 人に絞れる。1 枚でもアリバイの札が欠けると絞れない', () => {
    for (const c of cases) {
      expect(candidates(c.deathSlot, allFacts(c))).toEqual([c.ai]);
      for (const h of c.humans) {
        const fs = Object.values(c.cards).filter((k) => k.id !== `sight-${h}`).map((k) => k.fact);
        expect(candidates(c.deathSlot, fs)).toHaveLength(2);
      }
    }
  });

  it('暴く／取引の 128 通りすべてで、証言を加えても真相と矛盾しない', () => {
    for (const c of cases) {
      for (let mask = 0; mask < 128; mask++) {
        const ts = PERSON_IDS.filter((_, i) => mask & (1 << i)).map((p) => c.people[p].testimony);
        expect(candidates(c.deathSlot, allFacts(c), ts)).toEqual([c.ai]);
        // 物証なし・証言だけでも、真犯人が候補から外れることはない
        expect(candidates(c.deathSlot, [], ts)).toContain(c.ai);
      }
    }
  });

  it('AI の影の証言は、一幕の人間の証言と必ず食い違う', () => {
    for (const c of cases) {
      const a = c.people[c.humans[0]!].testimony;
      const x = c.people[c.ai].testimony;
      expect(a.trait).toBe(x.trait);
      expect(a.value).not.toBe(x.value);
    }
  });

  it('痕跡を読めば、アリバイの札の持ち主が一人に決まる', () => {
    for (const s of SECRETS) {
      const owners = PERSON_IDS.filter((p) => {
        const mark = /【(.+?)】/.exec(s.card.text)![1]!;
        return PEOPLE[p].trace.includes(mark.replace(/の香り$/, ''));
      });
      expect(owners, s.id).toEqual([s.person]);
    }
  });

  it('文面に未置換の記号が残らない', () => {
    for (const c of cases) expect(JSON.stringify(Object.values(c.cards).map((k) => k.text)) + JSON.stringify(c.rounds.map((r) => r.statements.map((s) => s.text)))).not.toMatch(/\{\w\}|undefined/);
  });

  it('同じシードは同じ事件、異なるシードは多様な事件になる', () => {
    expect(generateCase(7)).toEqual(generateCase(7));
    const count = new Map<string, number>();
    for (const c of cases) count.set(c.ai, (count.get(c.ai) ?? 0) + 1);
    expect(count.size).toBe(7);
    expect(Math.max(...count.values())).toBeLessThan(35);
    const sig = (c: CaseFile) => PERSON_IDS.map((p) => c.people[p].secretId).join() + c.ai;
    expect(new Set(cases.map(sig)).size).toBeGreaterThan(80);
  });
});

describe('通しプレイ（100 シード）', () => {
  it.each([
    ['全員を暴く', () => 'expose' as const],
    ['全員と取引', () => 'deal' as const],
    ['交互', (n: number) => (n % 2 ? 'deal' : 'expose') as 'deal' | 'expose'],
  ])('公開情報だけの推理で必ず勝てる：%s', (_, choose) => {
    for (const s of SEEDS) expect(play(s, choose).phase, `seed ${s}`).toBe('won');
  });

  it('捜査を一切しなくても詰まない', () => {
    for (const s of SEEDS) expect(play(s, () => 'expose', { search: false }).phase).toBe('won');
  });
});

describe('遊びの規則', () => {
  const toDebate = (seed = 3) => startDebate(newGame(seed)).state;

  it('真実や誤った札を叩くと数珠が減り、尽きると敗北、やり直せる', () => {
    let g = toDebate();
    const truth = liveStatements(g).find((s) => !s.lie)!;
    while (g.phase === 'debate') g = strike(g, truth.id, g.case.rounds[0]!.hand[0]!, true).state;
    expect(g.phase).toBe('lost');
    expect(g.misses).toBe(TUNING.startBeads);
    const r = retry(g);
    expect(r.phase).toBe('debate');
    expect(r.beads).toBeGreaterThanOrEqual(TUNING.retryBeads);
    expect(retry({ ...r, phase: 'lost' }).phase).toBe('debate');
  });

  it('濃墨で斬ると取り分が増え、薄墨では増えない', () => {
    const g = toDebate();
    const lie = liveStatements(g).find((s) => s.lie)!;
    const id = g.case.rounds[0]!.hand.find((x) => contradicts(g.case.cards[x]!.fact, lie.claim))!;
    expect(strike(g, lie.id, id, true).state.self - g.self).toBe(TUNING.darkBonus);
    expect(strike(g, lie.id, id, false).state.self - g.self).toBe(0);
  });

  it('問い詰めは真実と嘘を正しく言い分ける', () => {
    for (const seed of SEEDS) {
      const g = toDebate(seed);
      for (const s of liveStatements(g)) expect(press(g, s.id) === 'truth').toBe(!s.lie);
    }
  });

  it('人間を指名すると数珠を失い、尽きれば道連れ', () => {
    let g: GameState = { ...newGame(5), phase: 'accuse', beads: 3 };
    g = accuse(g, g.case.humans[0]!).state;
    expect([g.phase, g.beads]).toEqual(['accuse', 1]);
    g = accuse(g, g.case.humans[1]!).state;
    expect(g.phase).toBe('lost');
    expect(burnOut(toDebate()).beads).toBe(TUNING.startBeads - 1);
  });

  it('投票：証明 3 つなら立場によらず可決、0 なら必ず否決', () => {
    const rng = new Rng(1);
    for (const seed of SEEDS) {
      const base = newGame(seed);
      for (let k = 0; k < 20; k++) {
        let g = base;
        for (const p of PERSON_IDS) g = resolveSecret({ ...g, pending: p }, rng.pick(['expose', 'deal']));
        g = { ...g, phase: 'verdict', target: g.case.ai };
        expect(tally({ ...g, proofs: [true, true, true] }).pass).toBe(true);
        expect(tally({ ...g, proofs: [false, false, false] }).pass).toBe(false);
        expect(settle({ ...g, proofs: [false, false, false] }).phase).toBe('lost');
        expect(totalShare(settle({ ...g, proofs: [true, true, true] }))).toBe(1000);
      }
    }
  });

  it('買収は推理の不足を補える：証明 1 つでは、味方が 4 人いて初めて可決', () => {
    const g0 = newGame(11);
    const vote = (allies: number) => {
      let g: GameState = g0;
      g.case.humans.forEach((p, i) => { g = resolveSecret({ ...g, pending: p }, i < allies ? 'deal' : 'expose'); });
      return tally({ ...g, testimonies: [], target: g.case.ai, proofs: [true, false, false] }).pass;
    };
    expect([0, 3, 4, 6].map(vote)).toEqual([false, false, true, true]);
  });

  it('寝ずの番：一話目で数珠が増え、二話目で縁が結ばれて、必要な心証がひとつ減る', () => {
    const g0 = newGame(10126), p = g0.case.humans[0]!;
    const once = sitWith(g0, p), twice = sitWith(once, p);
    expect([once.beads, twice.beads]).toEqual([g0.beads + 1, g0.beads + 1]);
    expect([bonded(once, p), bonded(twice, p)]).toEqual([false, true]);
    expect(sitWith(twice, p)).toBe(twice);
    const need = (g: GameState) => tally({ ...g, target: g.case.ai, proofs: [true, false, false] }).votes.find((v) => v.person === p)!;
    expect([need(once).need, need(twice).need]).toEqual([2, 1]);
    expect(need({ ...twice, stance: { ...twice.stance, [p]: 'hostile' } }).need).toBe(2);
    expect(need({ ...twice, stance: { ...twice.stance, [p]: 'ally' } }).need).toBe(1);
  });

  it('寝ずの番で聞いた話は、やり直しても消えず、数珠は上限を超えない', () => {
    const g0 = newGame(10126), p = g0.case.humans[0]!;
    const g = sitWith({ ...g0, checkpoint: g0 }, p);
    expect(retry(g).bonds[p]).toBe(1);
    expect(sitWith({ ...g0, beads: TUNING.maxBeads }, p).beads).toBe(TUNING.maxBeads);
  });

  it('AI と取引すると露見し、味方以外が敵対する', () => {
    const g0 = newGame(9);
    const g = { ...resolveSecret({ ...g0, pending: g0.case.ai }, 'deal'), target: g0.case.ai, proofs: [true, true, false] };
    const t = tally(g);
    expect(t.leaked).toBe(true);
    expect(t.pass).toBe(false);
    expect(rank(g).title).toBe('機械と握った手');
  });
});

describe('層の分離', () => {
  it('engine は ui・React・DOM・通信・非決定的な値に依存しない', () => {
    const walk = (d: string): string[] => readdirSync(d).flatMap((f) => {
      const p = join(d, f);
      return statSync(p).isDirectory() ? (f === '__tests__' ? [] : walk(p)) : [p];
    });
    for (const f of walk(join(__dirname, '..'))) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/from '(react|.*\/ui)|\b(window|document|fetch|localStorage|Math\.random|Date)\b/);
    }
  });
});

describe('木魚問答', () => {
  it('総打ちで数珠が戻り、半分に届かなければ弾け、最後の一つは残る', () => {
    expect([8, 7, 4, 3, 0].map((n) => mondoRank(n, 8))).toEqual(['all', 'pass', 'pass', 'fail', 'fail']);
    const g: GameState = { ...newGame(5), phase: 'debate', beads: 3 };
    expect(mondo(g, 'all').beads).toBe(4);
    expect(mondo(g, 'pass').beads).toBe(3);
    expect(mondo(g, 'fail').beads).toBe(2);
    expect(mondo({ ...g, beads: 1 }, 'fail').beads).toBe(1);
    expect(mondo({ ...g, beads: TUNING.maxBeads }, 'all').beads).toBe(TUNING.maxBeads);
    expect(mondo({ ...g, phase: 'investigate' }, 'all').beads).toBe(3);
  });
  it('幕の最後の嘘つきから AI は割れない', () => {
    const N = 600, n = [0, 0, 0];
    for (let s = 1; s <= N; s++) { const c = generateCase(s); c.rounds.forEach((r, i) => { if (r.statements.filter((x) => x.lie).at(-1)!.speaker === c.ai) n[i]!++; }); }
    for (const x of n) { expect(x / N).toBeGreaterThan(0.25); expect(x / N).toBeLessThan(0.42); }
  });
});
