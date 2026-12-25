import { describe, expect, it } from 'vitest';
import { BATTLE, CARDS, FIGHT, TIERS, apply, createGame, judge, type Battle, type GameState } from '../src/engine';
import { launch } from '../src/engine/combat';

const [GOU, UKE, KUZUSHI] = [10, 11, 12] as const;
const island = (): GameState => {
  const s = createGame(7);
  for (const a of Object.values(s.actors)) { a.cards = a.cards.map(() => 0); if (a.id !== 'you') a.sleep = 99; }
  s.auction = null;
  return s;
};
const raid = (kind: 'STEAL' | 'DUMP' | 'BOMB' = 'STEAL') => {
  const s = island();
  s.phase = 'night';
  s.actors.you.cards[7] = 2; s.actors.hunter.cards[9] = 1; s.actors.hunter.gold = 1000;
  launch({ s, ev: [] }, s.actors.hunter, s.actors.you, kind, 7);
  return s;
};
/** 出し合う札を決め打ちして、1手だけ進める */
const clash = (mine: number, theirs: number, set: (b: Battle) => void = () => {}) => {
  const s = raid();
  const b = s.battle!;
  b.you.hand = [mine, ...[GOU, UKE, KUZUSHI].filter((f) => f !== mine)]; b.foe.hand = [theirs, ...[GOU, UKE, KUZUSHI].filter((f) => f !== theirs)];
  b.plan = theirs; b.menace = 0;
  set(b);
  const r = apply(s, { c: 'play', card: mine });
  expect(r.error).toBeUndefined();
  return { before: s, s: r.state, b: r.state.battle!, c: (r.events.find((e) => e.t === 'clash') as { battle: Battle }).battle.last! };
};

describe('札合わせの型と強さ', () => {
  it('剛は崩に、崩は受に、受は剛に勝つ', () => {
    for (const [w, l] of [[GOU, KUZUSHI], [KUZUSHI, UKE], [UKE, GOU]] as const) {
      expect(judge(w, l, 0, 0)).toMatchObject({ edge: 1, hit: 'foe', damage: BATTLE.edge });
      expect(judge(l, w, 0, 0)).toMatchObject({ edge: -1, hit: 'you', damage: BATTLE.edge });
      expect(judge(w, w, 0, 0)).toMatchObject({ edge: 0, hit: null, damage: 0 });
    }
  });
  it('集めた札は、どれも型の札より強い', () => expect(CARDS.every((_, i) => FIGHT[i]!.power > 2)).toBe(true));
});

describe('札の技', () => {
  it('001 潮止めの鐘は負けても傷を受けない', () => expect(judge(0, KUZUSHI, 0, 3)).toMatchObject({ hit: 'you', damage: 0 }));
  it('002 蜜蝋の心臓は体勢を3戻す', () => expect(clash(1, UKE, (b) => { b.you.body = 4; }).b.you.body).toBe(7));
  it('003 空腹の財布は勝てば150両を奪う', () => {
    const { before, s } = clash(2, KUZUSHI);
    expect(s.actors.you.gold - before.actors.you.gold).toBe(150);
    expect(before.actors.hunter.gold - s.actors.hunter.gold).toBe(150);
  });
  it('004 濡れた導火線は相手の技を消す', () => {
    expect(judge(3, 9, 0, 0).edge).toBe(-1); // 崩は剛に不利のまま
    expect(judge(11, 9, 0, 0).edge).toBe(-1); // 消さなければ受でも不利
    expect(judge(3, 0, 0, 0)).toMatchObject({ hit: 'foe', damage: BATTLE.edge }); // 鐘が鳴らない
  });
  it('005 双子の版木は次の札を＋3、006 眠り姫の棺は相手の次の札を−3', () => {
    expect(clash(4, KUZUSHI).b.you.next).toBe(3);
    expect(clash(5, KUZUSHI).b.foe.next).toBe(-3);
  });
  it('007 王の借用書は負けると傷が2増える', () => expect(judge(6, UKE, 0, 3).damage).toBe(4));
  it('008 盲いた地図のあとは、構えが必ず本当になる', () => {
    const { b } = clash(7, UKE);
    expect(b.clear).toBe(true);
    expect(b.tell).toBe(b.plan >= 10 ? (['strike', 'guard', 'grab'] as const)[b.plan - 10] : FIGHT[b.plan]!.type);
  });
  it('009 の説明は、針が実際に戻ったときだけ出る', () => {
    expect(clash(8, UKE).c.notes.join()).toContain('針が戻り');
    expect(clash(8, KUZUSHI).c.notes).toEqual([]);
  });
  it('009 逆さ時計は不利を有利に変え、010 最初の一葉はどの型にも有利', () => {
    for (const f of [UKE, KUZUSHI]) expect(judge(8, f, 0, 0).edge).toBe(1);
    for (const f of [GOU, UKE, KUZUSHI]) { expect(judge(9, f, 0, 0).edge).toBe(1); expect(judge(f, 9, 0, 0).edge).toBe(-1); }
  });
});

describe('夜襲', () => {
  it('防御の呪符がなくても、札で身を守れる', () => {
    const s = raid();
    s.actors.you.spells.WARD = 0;
    expect(s.battle!.you.hand).toHaveLength(4);
    expect(s.battle!.you.hand).toContain(7);
  });
  it('返り討ちにすると札は無事で、相手は金を置いていく', () => {
    const { before, s } = clash(9, UKE, (b) => { b.foe.body = 1; });
    expect(s.battle).toBeNull();
    expect(s.actors.you.cards[7]).toBe(2);
    expect(s.actors.you.gold - before.actors.you.gold).toBeGreaterThanOrEqual(BATTLE.spoils);
    expect(s.stats.won).toBe(1);
  });
  it('負けると奪われて傷も負うが、その傷だけでは死なない', () => {
    const s = raid();
    s.actors.you.hp = 3;
    const b = s.battle!;
    b.you.body = 1; b.you.hand = [UKE, GOU, KUZUSHI]; b.foe.hand = [KUZUSHI, GOU, UKE]; b.plan = KUZUSHI;
    const r = apply(s, { c: 'play', card: UKE }).state;
    expect(r.actors.hunter.cards[7]).toBe(1);
    expect(r.actors.you.alive).toBe(true);
  });
  it('4手で決まらなければ、残りの体勢で比べる。並べば守り手の勝ち', () => {
    const { s } = clash(GOU, GOU, (b) => { b.round = BATTLE.rounds; });
    expect(s.battle).toBeNull();
    expect(s.actors.you.cards[7]).toBe(2);
  });
  it('反射が空振りしたら、狙いが強奪でないとわかって勝負は続く', () => {
    const s = raid('DUMP');
    s.actors.you.spells.COUNTER = 2;
    const r = apply(s, { c: 'ward', use: 'COUNTER' }).state;
    expect(r.battle!.exposed).toBe(true);
    expect(r.actors.you.spells.COUNTER).toBe(1);
    expect(apply(r, { c: 'ward', use: 'COUNTER' }).error).toBeTruthy();
  });
  it('勝負に出した札は、なくならない', () => expect(clash(7, UKE).s.actors.you.cards[7]).toBe(2));
});

describe('闘技場', () => {
  const pit = (tier: 0 | 1 | 2) => {
    const s = island();
    s.actors.you.gold = 5000;
    return apply(apply(s, { c: 'visit', loc: 'arena' }).state, { c: 'duelStart', tier }).state;
  };
  const last = (tier: 0 | 1 | 2, win: boolean) => {
    const s = pit(tier), b = s.battle!;
    b.round = BATTLE.rounds; b.you.hand = [GOU, UKE]; b.foe.hand = [win ? KUZUSHI : UKE]; b.plan = b.foe.hand[0]!; b.menace = 0;
    b.you.body = b.foe.body;
    return { s, r: apply(s, { c: 'play', card: GOU }).state };
  };
  it('前座に勝てば500両、負ければ命を失う', () => {
    const w = last(0, true), l = last(0, false);
    expect(w.r.actors.you.gold - w.s.actors.you.gold).toBe(500);
    expect(l.r.actors.you.hp).toBe(100 - TIERS[0]!.dmg);
  });
  it('主に勝てばBかAの札を得る', () => expect(last(2, true).r.actors.you.cards.slice(4, 9).reduce((a, b) => a + b)).toBe(1));
  it('呪符は切れず、ほかの行動もできないが、降りられる', () => {
    const s = pit(1);
    expect(apply(s, { c: 'ward', use: 'WARD' }).error).toBeTruthy();
    expect(apply(s, { c: 'endDay' }).error).toBeTruthy();
    const y = apply(s, { c: 'yield' }).state;
    expect(y.battle).toBeNull();
    expect(y.actors.you.hp).toBe(100);
  });
  it('主は同じ型を二度続けない', () => {
    let s = pit(2);
    for (let i = 0; i < 40 && s.battle; i++) {
      const prev = s.battle.plan;
      s.battle.you.body = s.battle.foe.body = 10; s.battle.round = 1;
      s = apply(s, { c: 'play', card: s.battle.you.hand[0]! }).state;
      const t = (f: number) => (f >= 10 ? (['strike', 'guard', 'grab'] as const)[f - 10] : FIGHT[f]!.type);
      if (s.battle && s.battle.foe.hand.some((f) => t(f) !== t(prev))) expect(t(s.battle.plan)).not.toBe(t(prev));
    }
  });
});
