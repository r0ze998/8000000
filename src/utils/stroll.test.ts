import { GuestId, PartId, PlacedPart } from '../types';
import { createRandom } from '../scene/noise';
import { createWalk, Ground, planNext, planOpening, smoothRoute } from './stroll';

const part = (x: number, y: number, partId: PartId, rotation: PlacedPart['rotation'] = 0): PlacedPart => ({ x, y, partId, rotation });
const ground = (placed: PlacedPart[], more: Partial<Ground> = {}): Ground => ({ radius: 2, placed, guests: [], ...more });

test('本殿と物を避けて歩き、行けない所へは行かない', () => {
  const { findRoute } = createWalk(ground([part(1, 0, 'pine-1'), part(1, -1, 'rock-1')]));
  const route = findRoute({ x: 0, y: 1 }, { x: 0, y: -1 });
  expect(route?.[0]).toEqual({ x: 0, y: 1 });
  expect(route).toHaveLength(5);
  route?.forEach(({ x }) => expect(x).toBeLessThanOrEqual(0));
  expect(findRoute({ x: 0, y: 1 }, { x: 1, y: 0 })).toBeNull();
  expect(findRoute({ x: 0, y: 1 }, { x: 0, y: 0 })).toBeNull();
  expect(findRoute({ x: 0, y: 1 }, { x: 0, y: 3 })).toBeNull();
});

test('鳥居と橋は、置いた向きにだけ通り、中では止まらない', () => {
  // 幅いっぱいを水でふさぎ、真ん中だけ橋にする
  const river = (rotation: PlacedPart['rotation']) => createWalk(ground([-2, -1, 0, 1, 2].map(x => part(x, 1, x ? 'water-1' : 'bridge-1', rotation))));
  const over = [{ x: 0, y: 2 }, { x: 0, y: 1 }];
  // 橋の先は本殿なので、渡れない
  expect(river(0).findRoute(over[0]!, { x: 1, y: 0 })).toBeNull();
  const far = (rotation: PlacedPart['rotation']) =>
    createWalk(ground([-2, -1, 0, 1, 2].map(x => part(x, 1, x === 1 ? 'bridge-1' : 'water-1', rotation)))).findRoute({ x: 1, y: 2 }, { x: 1, y: 0 });
  expect(far(0)).toEqual([{ x: 1, y: 2 }, { x: 1, y: 1 }, { x: 1, y: 0 }]);
  expect(far(1)).toBeNull();
  expect(createWalk(ground([part(0, 1, 'torii-1')])).canStand({ x: 0, y: 1 })).toBe(false);
});

test('同じ近さなら、石畳を通る', () => {
  const { findRoute } = createWalk(ground([part(0, 1, 'path-1'), part(1, 1, 'path-1')]));
  expect(findRoute({ x: 0, y: 2 }, { x: 2, y: 1 })).toEqual([{ x: 0, y: 2 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }]);
});

test('来客のいるマスには入らない', () => {
  const guests = [{ id: 'guest-fox' as GuestId, x: 1, y: 1 }];
  const { canStand, findNearest } = createWalk(ground([], { guests }));
  expect(canStand({ x: 1, y: 1 })).toBe(false);
  expect(findNearest({ x: 0, y: 0 })).not.toBeNull();
});

test('次にすることは、いつも歩いて行ける所から選ぶ', () => {
  const place = ground(
    [part(0, 1, 'path-1'), part(0, 2, 'torii-1'), part(1, 1, 'goshinboku-1'), part(-1, 1, 'komainu-1')],
    { radius: 3, guests: [{ id: 'guest-fox', x: 2, y: 2 }] }
  );
  const { canStand } = createWalk(place);
  const random = createRandom(3);
  const kinds = new Set<string>();
  let from = { x: 0, y: 3 };
  for (let i = 0; i < 200; i += 1) {
    const { act, route } = planNext(place, from, null, random);
    kinds.add(act.kind);
    expect(route[0]).toEqual(from);
    from = route[route.length - 1] as typeof from;
    expect(canStand(from)).toBe(true);
  }
  expect(Array.from(kinds).sort()).toEqual(['guest', 'look', 'pray', 'rest']);
});

test('どこへも行けなければ、その場にいる', () => {
  const place = ground([part(1, 2, 'rock-1'), part(2, 1, 'rock-1')]);
  expect(planNext(place, { x: 2, y: 2 }, null, createRandom(1))).toEqual({ act: { kind: 'look' }, route: [{ x: 2, y: 2 }] });
});

test('開いたときは、手を合わせているか、歩いている途中', () => {
  const place = ground([part(0, 1, 'path-1'), part(0, 2, 'torii-1'), part(1, 1, 'pine-1')], { radius: 3 });
  const { canStand, findRoute } = createWalk(place);
  const random = createRandom(5);
  const lengths = new Set<number>();
  const kinds = new Set<string>();
  for (let i = 0; i < 100; i += 1) {
    const plan = planOpening(place, random);
    const route = plan?.route ?? [];
    const goal = route[route.length - 1]!;
    lengths.add(route.length);
    kinds.add(plan!.act.kind);
    const isAtHonden = goal.x === 0 && goal.y === 1;
    expect(plan?.act.kind === 'pray' ? isAtHonden : route.length > 2).toBe(true);
    expect(canStand(route[0]!)).toBe(true);
    expect(findRoute(route[0]!, goal)).toHaveLength(route.length);
  }
  expect(Array.from(lengths).sort()).toEqual([1, 3, 4, 5]);
  expect(Array.from(kinds).sort()).toEqual(['look', 'pray']);
});

test('本殿の前に物があれば、その手前から拝む。そこにも立てなければ、散歩だけにする', () => {
  const lantern = part(0, 1, 'rock-1');
  expect(planOpening(ground([lantern]), () => 0)?.route).toEqual([{ x: 0, y: 2 }]);
  const blocked = ground([lantern, part(0, 2, 'rock-1')]);
  const random = createRandom(2);
  for (let i = 0; i < 30; i += 1) expect(planOpening(blocked, random)?.act.kind).not.toBe('pray');
});

test('角を丸めても、通るマスの外へ出ない', () => {
  const route = [{ x: 0, y: 1 }, { x: 0, y: 2 }, { x: 1, y: 2 }, { x: 1, y: 1 }];
  const points = smoothRoute(route, { x: 0.1, y: 1.1 });
  expect(points[0]).toEqual({ x: 0.1, y: 1.1 });
  expect(points[points.length - 1]).toEqual({ x: 1, y: 1 });
  points.forEach(({ x, y }) => {
    expect(route.some(cell => Math.abs(cell.x - x) <= 0.5 && Math.abs(cell.y - y) <= 0.5)).toBe(true);
  });
});
