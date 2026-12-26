import { Pace, PACE_LEVELS, Pacer } from './pace';

const start = (level = 0, gap = 22) => {
  const pace: Pace = { level, raised: 0 };
  return { pace, pacer: new Pacer(gap, pace) };
};
/** 画面が screen ミリ秒ごとに呼ばれ、1回描くのに cost ミリ秒かかる端末で動かす */
const run = (pacer: Pacer, from: number, seconds: number, screen: number, cost: () => number = () => 0): number => {
  let now = from;
  while (now < from + seconds * 1000) now += pacer.tick(now) ? Math.max(screen, cost()) : screen;
  return now;
};

test('間に合っている端末と、省電力で毎秒30回の端末では、細かさを変えない', () => {
  [1000 / 60, 1000 / 90, 1000 / 120, 1000 / 30].forEach(screen => {
    [0, 22].forEach(gap => {
      const { pace, pacer } = start(0, gap);
      run(pacer, 0, 60, screen);
      expect(pace.level).toBe(0);
      expect(pacer.getRatio(3)).toBe(2);
    });
  });
});

test('追いつかない端末では一段ずつ下げ、間に合った所で止まる', () => {
  const { pace, pacer } = start();
  // 画素の数に比例して時間がかかる端末
  run(pacer, 0, 8, 1000 / 60, () => 20 + 60 * ((PACE_LEVELS[pace.level]?.scale ?? 1) ** 2));
  expect(pace.level).toBe(2);
  expect(pacer.getRatio(3)).toBe(1);
});

test('とても遅い端末でも、時間で区切って下げきる', () => {
  const { pace, pacer } = start();
  run(pacer, 0, 20, 1000 / 60, () => 700);
  expect(pace.level).toBe(PACE_LEVELS.length - 1);
});

test('組み立て直後の遅れ、ときどきの引っかかり、画面を離れた間は数えない', () => {
  const { pace, pacer } = start();
  let at = run(pacer, 0, 0.5, 1000 / 60, () => 200);
  let count = 0;
  at = run(pacer, at, 20, 1000 / 60, () => ((count += 1) % 6 ? 0 : 300));
  for (let i = 0; i < 40; i += 1) at = run(pacer, at + 60000, 0.05, 1000 / 60);
  expect(pace.level).toBe(0);
});

test('余裕が続けば戻すが、行き来は2回までにする', () => {
  const { pace, pacer } = start(3);
  let at = run(pacer, 0, 60, 1000 / 60);
  expect(pace).toEqual({ level: 1, raised: 2 });
  at = run(pacer, at, 5, 1000 / 60, () => 80);
  const { level } = pace;
  expect(level).toBeGreaterThan(1);
  run(pacer, at, 60, 1000 / 60);
  expect(pace.level).toBe(level);
});

test('粗い画面では、もとより細かくも、極端に粗くもしない', () => {
  expect([0, 1, 2, 3].map(level => start(level).pacer.getRatio(1))).toEqual([1, 0.75, 0.75, 0.75]);
});
