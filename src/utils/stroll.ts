// 分身が境内を歩く規則。どこを通れて、次に何をするか。画面にも保存にも触れない

import { getPartKind } from '../constants/trees';
import { GuestId, PartId, PlacedPart } from '../types';

export interface Spot {
  x: number;
  y: number;
}

/** 歩ける場所を決めるもの */
export interface Ground {
  radius: number;
  placed: PlacedPart[];
  /** 来客。立っているマスは通れない */
  guests: Array<Spot & { id: GuestId }>;
  /** 残していったものなど、ほかに塞がっているマス */
  taken?: Spot[];
}

export type Act =
  | { kind: 'walk' | 'stand' | 'look' | 'greet' | 'pray' }
  | { kind: 'rest'; partId: PartId }
  | { kind: 'guest'; guestId: GuestId };

export interface Plan {
  act: Act;
  route: Spot[];
  /** 着いたあとに向くマス。無ければ、歩いてきた向きのまま */
  face?: Spot;
}

const STEPS: Array<[number, number]> = [[0, 1], [1, 0], [0, -1], [-1, 0]];
/** くぐるか渡るかして、置いた向きにだけ通れる部品 */
const GATES: PartId[] = ['torii-1', 'senbon-1', 'bridge-1', 'gate-1'];

const key = ({ x, y }: Spot) => `${x},${y}`;
const isSame = (a: Spot, b: Spot) => a.x === b.x && a.y === b.y;
export const isGate = (id: PartId) => GATES.includes(id);
/** 下で休める木 */
export const isShade = (id: PartId) => /^(sakura|maple|pine|cedar|bamboo|goshinboku)-/.test(getPartKind(id));

/** 上を歩ける地面と、どちらからも下に入れる藤棚 */
const FLOORS: PartId[] = ['path-1', 'gravel-1', 'moss-1', 'fuji-1', 'stepping-1'];
const isFloor = (id: PartId) => FLOORS.includes(id);

/** そのマスに立てるか。通り抜けるだけの部品の中では立ち止まらない */
export const createWalk = ({ radius, placed, guests, taken = [] }: Ground) => {
  const parts = new Map(placed.map(item => [key(item), item]));
  const blocked = new Set([...guests, ...taken].map(key));
  const canEnter = (spot: Spot) => {
    if (Math.max(Math.abs(spot.x), Math.abs(spot.y)) > radius || (spot.x === 0 && spot.y === 0) || blocked.has(key(spot))) return false;
    const part = parts.get(key(spot));
    return !part || isFloor(part.partId) || isGate(part.partId);
  };
  const canStand = (spot: Spot) => canEnter(spot) && !isGate(parts.get(key(spot))?.partId ?? 'path-1');
  const isAlong = (spot: Spot, dx: number) => {
    const part = parts.get(key(spot));
    return !part || !isGate(part.partId) || (part.rotation % 2 === 0) === (dx === 0);
  };

  /** 石畳を好んで通る、いちばん近い道。行けなければ null */
  const findRoute = (from: Spot, to: Spot): Spot[] | null => {
    if (!canStand(to)) return null;
    const cost = new Map([[key(from), 0]]);
    const back = new Map<string, Spot>();
    const queue: Spot[] = [from];
    while (queue.length) {
      queue.sort((a, b) => (cost.get(key(b)) as number) - (cost.get(key(a)) as number));
      const here = queue.pop() as Spot;
      if (isSame(here, to)) {
        const route = [here];
        for (let step = back.get(key(here)); step; step = back.get(key(step))) route.unshift(step);
        return route;
      }
      STEPS.forEach(([dx, dy]) => {
        const next = { x: here.x + dx, y: here.y + dy };
        if (!canEnter(next) || !isAlong(here, dx) || !isAlong(next, dx)) return;
        const total = (cost.get(key(here)) as number) + (parts.has(key(next)) ? 0.6 : 1);
        if (total >= (cost.get(key(next)) ?? Infinity)) return;
        cost.set(key(next), total);
        back.set(key(next), here);
        queue.push(next);
      });
    }
    return null;
  };

  /** いちばん近い、立てるマス。1つも無ければ null */
  const findNearest = (from: Spot): Spot | null => {
    let best: Spot | null = null;
    let least = Infinity;
    for (let x = -radius; x <= radius; x += 1) {
      for (let y = -radius; y <= radius; y += 1) {
        const far = Math.hypot(x - from.x, y - from.y);
        if (far < least && canStand({ x, y })) {
          least = far;
          best = { x, y };
        }
      }
    }
    return best;
  };

  return { canStand, findRoute, findNearest };
};

/** 隣のマスのうち、はじめの視点から見て手前になる順 */
const besides = ({ x, y }: Spot): Spot[] => [{ x, y: y + 1 }, { x: x + 1, y }, { x: x - 1, y }, { x, y: y - 1 }];

/** 手を合わせる所。本殿のすぐ前に物があれば、その手前から拝む */
const PRAY_SPOTS: Spot[] = [{ x: 0, y: 1 }, { x: 0, y: 2 }];
const HONDEN: Spot = { x: 0, y: 0 };
/** 開いたときに歩いてくる道の、いちばん短い長さと長い長さ */
const OPENING_STEPS = [2, 4] as const;

/**
 * 境内を開いたときの姿の案。もう手を合わせているか、本殿へ歩いてくる途中か、境内を散歩している途中。
 * 歩ける所が無ければ null
 */
export const planOpening = (ground: Ground, random: () => number): Plan | null => {
  const { canStand, findRoute } = createWalk(ground);
  const front = PRAY_SPOTS.find(canStand);
  const pray: Plan | null = front ? { act: { kind: 'pray' }, route: [front], face: HONDEN } : null;
  const chance = random();
  if (pray && chance < 0.35) return pray;

  const open: Spot[] = [];
  for (let x = -ground.radius; x <= ground.radius; x += 1) {
    for (let y = -ground.radius; y <= ground.radius; y += 1) if (canStand({ x, y })) open.push({ x, y });
  }
  const goal = front && chance < 0.7 ? front : open[Math.floor(random() * open.length)];
  if (!goal) return null;
  const [least, most] = OPENING_STEPS;
  const routes = open
    .filter(({ x, y }) => Math.abs(x - goal.x) + Math.abs(y - goal.y) <= most)
    .map(from => findRoute(from, goal))
    .filter((route): route is Spot[] => route !== null && route.length > least && route.length <= most + 1);
  const route = routes[Math.floor(random() * routes.length)];
  if (!route) return pray;
  return pray && goal === front ? { ...pray, route } : { act: { kind: 'look' }, route };
};

/**
 * 次にすること。来客と木と本殿のうち、行ける所から1つ選ぶ。
 * どこへも行けなければ、その場で空を見る
 */
export const planNext = (ground: Ground, from: Spot, last: Act['kind'] | null, random: () => number, isNight = false): Plan => {
  const { canStand, findRoute } = createWalk(ground);
  const plans: Array<{ weight: number; plan: Plan }> = [];
  const pick = <T,>(items: T[]): T | undefined => items[Math.floor(random() * items.length)];
  const offer = (weight: number, act: Act, spots: Spot[], getFace?: (spot: Spot) => Spot) => {
    for (const spot of spots) {
      const route = findRoute(from, spot);
      if (route) {
        plans.push({ weight: act.kind === last ? weight * 0.15 : weight, plan: { act, route, ...(getFace && { face: getFace(spot) }) } });
        return;
      }
    }
  };

  const shade = pick(ground.placed.filter(({ partId }) => isShade(partId)));
  // 木を背にして座る
  if (shade) offer(isNight ? 6 : 3, { kind: 'rest', partId: shade.partId }, besides(shade).slice(0, 3), ({ x, y }) => ({ x: x * 2 - shade.x, y: y * 2 - shade.y }));
  const guest = pick(ground.guests);
  if (guest) offer(3, { kind: 'guest', guestId: guest.id }, besides(guest), () => ({ x: guest.x, y: guest.y }));
  offer(2, { kind: 'pray' }, PRAY_SPOTS, () => HONDEN);

  const open: Spot[] = [];
  for (let x = -ground.radius; x <= ground.radius; x += 1) {
    for (let y = -ground.radius; y <= ground.radius; y += 1) {
      const far = Math.abs(x - from.x) + Math.abs(y - from.y);
      if (far > 1 && far < 7 && canStand({ x, y })) open.push({ x, y });
    }
  }
  const goal = pick(open);
  if (goal) offer(3, { kind: 'look' }, [goal]);

  let left = random() * plans.reduce((sum, { weight }) => sum + weight, 0);
  const chosen = plans.find(({ weight }) => (left -= weight) < 0) ?? plans[plans.length - 1];
  return chosen?.plan ?? { act: { kind: 'look' }, route: [from] };
};

const CURVE = 8;

/** マスの列を、角を丸めた細かな点の列にする。from は、いまの正確な場所 */
export const smoothRoute = (route: Spot[], from: Spot, end?: Spot): Spot[] => {
  const goal = end ?? (route[route.length - 1] as Spot);
  if (route.length < 2) return [from, goal];
  const middle = (a: Spot, b: Spot): Spot => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const points: Spot[] = [from, middle(route[0] as Spot, route[1] as Spot)];
  for (let i = 1; i < route.length - 1; i += 1) {
    const [a, b, c] = [middle(route[i - 1] as Spot, route[i] as Spot), route[i] as Spot, middle(route[i] as Spot, route[i + 1] as Spot)];
    for (let k = 1; k <= CURVE; k += 1) {
      const t = k / CURVE;
      const [p, q, r] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t];
      points.push({ x: a.x * p + b.x * q + c.x * r, y: a.y * p + b.y * q + c.y * r });
    }
  }
  points.push(goal);
  return points;
};
