import { PEOPLE, PERSON_IDS, TRAIT_SIGHT } from './data/people';
import { PLACE_IDS, ROOMS, SLOT_NAMES } from './data/rooms';
import { SECRETS, type SecretData } from './data/secrets';
import { BODY_SLIPS, SLIPS, type BodySlipData, type SlipData } from './data/slips';
import { TEXT } from './data/texts';
import { Rng } from './rng';
import type {
  Act, Card, CaseFile, LieStage, PersonCase, PersonId, RoomId, Round, Spot, Statement, Testimony,
  TraitKey,
} from './types';
import { validateCase } from './validate';

export const SLOTS_PER_CASE = 5;
export const DEATH_SLOT = 2;
export const SELF_SHARE = 50;
export const RESERVE = 100;
const EXTRA_AP = 2;

export function fill(text: string, vars: Record<string, string>): string {
  return text.replace(/\{(\w)\}/g, (whole, k: string) => vars[k] ?? whole);
}

const OPPOSITE: Record<string, string> = {
  tall: 'short', short: 'tall', yes: 'no', no: 'yes', left: 'right', right: 'left',
  western: 'japanese', japanese: 'western',
};

export function generateCase(seed: number): CaseFile {
  const rng = new Rng(seed);
  // 罪の部屋が衝突する組み合わせだけを引き直す。最後に全不変条件を検査する
  for (let attempt = 0; attempt < 400; attempt++) {
    const c = tryGenerate(seed, rng);
    if (c && validateCase(c).length === 0) return c;
  }
  throw new Error(`seed ${seed}: 事件を生成できませんでした`);
}

function tryGenerate(seed: number, rng: Rng): CaseFile | null {
  const [ai, ...humans] = rng.shuffle(PERSON_IDS) as [PersonId, ...PersonId[]];
  const [A, B, C, D, E, F] = humans as [PersonId, PersonId, PersonId, PersonId, PersonId, PersonId];

  // --- 罪（AI の分は「偽の罪」になる） ---
  const secret = {} as Record<PersonId, SecretData>;
  const used = new Set<RoomId>();
  for (const p of [ai, ...humans]) {
    const options = SECRETS.filter((s) => s.person === p && !used.has(s.room));
    if (options.length === 0) return null;
    const s = rng.pick(options);
    secret[p] = s;
    used.add(s.room);
  }

  // --- 偽アリバイに使う、誰もいない部屋 ---
  const free = rng.shuffle(PLACE_IDS.filter((r) => !used.has(r)));
  const [aiRoom, bRoom, aRoom, cRoom] = free as [RoomId, RoomId, RoomId, RoomId];
  const coverRoom = secret[ai].room;
  const emptyRooms: RoomId[] = [aiRoom, bRoom, coverRoom];

  // --- 時刻と行動ログ ---
  const base = rng.int(SLOT_NAMES.length - SLOTS_PER_CASE + 1);
  const slots = SLOT_NAMES.slice(base, base + SLOTS_PER_CASE);
  const T = slots[DEATH_SLOT] as string;
  const strollRooms: RoomId[] = [...PLACE_IDS.filter((r) => !emptyRooms.includes(r)), 'own'];
  const logOf = (p: PersonId): RoomId[] =>
    slots.map((_, i) => (i !== DEATH_SLOT ? rng.pick(strollRooms) : p === ai ? 'study' : secret[p].room));

  // --- 影の証言。AI の証言だけが偽で、A の証言と必ず食い違う ---
  const traitOrder = rng.shuffle<TraitKey>(['height', 'glasses', 'hand', 'dress']);
  const testify = (w: PersonId, trait: TraitKey, lie = false): Testimony => {
    const real = PEOPLE[ai].traits[trait];
    const value = lie ? (OPPOSITE[real] as string) : real;
    return {
      witness: w, trait, value,
      text: fill(PEOPLE[w].witness, { X: TRAIT_SIGHT[`${trait}:${value}`] as string }),
    };
  };

  // --- 取り分（0.1% 単位） ---
  const shares = splitShares(rng, 1000 - SELF_SHARE - RESERVE);

  const people = {} as Record<PersonId, PersonCase>;
  PERSON_IDS.forEach((p, i) => {
    const hi = humans.indexOf(p);
    people[p] = {
      isAI: p === ai,
      secretId: secret[p].id,
      share: shares[i] as number,
      log: logOf(p),
      testimony: p === ai
        ? testify(p, traitOrder[0] as TraitKey, true)
        : testify(p, traitOrder[hi % 4] as TraitKey),
    };
  });

  // --- 札 ---
  const cards: Record<string, Card> = {};
  const add = (card: Card) => {
    cards[card.id] = card;
    return card.id;
  };
  const sighting = (p: PersonId) => {
    const s = secret[p];
    return add({
      id: `sight-${p}`, kind: 'sighting', name: s.card.name, text: fill(s.card.text, { T }),
      room: s.room, art: s.id, fact: { t: 'at', person: p, slot: DEATH_SLOT, room: s.room },
    });
  };
  const empty = (r: RoomId) => add({
    id: `empty-${r}`, kind: 'empty', name: ROOMS[r].empty.name, text: fill(ROOMS[r].empty.text, { T }),
    room: r, art: `empty-${r}`, fact: { t: 'empty', room: r, slot: DEATH_SLOT },
  });
  const world = (s: SlipData | BodySlipData, kind: 'slip' | 'body') => add({
    id: `${kind}-${s.key}`, kind, name: s.card.name, text: s.card.text, room: s.room, art: `${kind}-${s.key}`,
    fact: { t: 'world', key: s.key },
  });

  // 罪の現場にいた人間は、その部屋の異変を知っている。知らないはずの事柄だけを語らせる
  const slipPool = rng.shuffle(SLIPS);
  const takeSlip = (p?: PersonId): SlipData | undefined => {
    const i = slipPool.findIndex((s) => !p || s.room !== secret[p].room);
    return i < 0 ? undefined : slipPool.splice(i, 1)[0];
  };
  const slipD = takeSlip(D);
  const slipE = takeSlip(E);
  const slipAI = takeSlip();
  const decoy1 = takeSlip();
  const decoy2 = takeSlip();
  if (!slipD || !slipE || !slipAI || !decoy1 || !decoy2) return null;
  const body = rng.pick(BODY_SLIPS);

  const sA = sighting(A), sB = sighting(B), sC = sighting(C), sD = sighting(D), sE = sighting(E), sF = sighting(F);
  const eAI = empty(aiRoom), eB = empty(bRoom), eCover = empty(coverRoom);
  const wD = world(slipD, 'slip'), wE = world(slipE, 'slip'), wAI = world(slipAI, 'slip');
  const wBody = world(body, 'body');
  const startCards = [world(decoy1, 'slip'), world(decoy2, 'slip')];

  // --- 証言 ---
  const truthUse: Partial<Record<PersonId, number>> = {};
  const truthOrder = Object.fromEntries(PERSON_IDS.map((p) => [p, rng.shuffle([0, 1, 2])]));
  const say = (id: string, speaker: PersonId, text: string, claim: Statement['claim'], lie: LieStage | null): Statement =>
    ({ id, speaker, text, claim, lie });
  const alibi = (id: string, p: PersonId, room: RoomId, lie: LieStage) =>
    say(id, p, fill(PEOPLE[p].alibi, { T, A: ROOMS[room].activity }), { t: 'at', person: p, slot: DEATH_SLOT, room }, lie);
  const truth = (id: string, p: PersonId) => {
    const n = truthUse[p] ?? 0;
    truthUse[p] = n + 1;
    const idx = (truthOrder[p] as number[])[n % 3] as number;
    const slot = rng.pick([0, 1, 3, 4]);
    const room = (people[p].log[slot]) as RoomId;
    return say(id, p, fill(PEOPLE[p].truths[idx] as string, { t: slots[slot] as string, R: ROOMS[room].within ?? ROOMS[room].name }),
      { t: 'at', person: p, slot, room }, null);
  };
  const slip = (id: string, p: PersonId, s: SlipData, lie: LieStage) =>
    say(id, p, s.claim[p], { t: 'experienced', key: s.key }, lie);

  const r1Truth = rng.shuffle([C, D, E, F]).slice(0, 3).map((p, i) => truth(`r1t${i}`, p));
  const r1Rest = rng.shuffle([
    alibi('r1a', A, aRoom, 'secret'), alibi('r1b', B, bRoom, 'secret'), alibi('r1ai', ai, aiRoom, 'aiAlibi'),
    ...r1Truth.slice(1),
  ]);
  // 一幕の最初の発言は必ず真実。何も斬らずに一巡の見方を覚えられる
  const r1 = [r1Truth[0] as Statement, ...r1Rest];

  const cover = say('r2ai', ai, fill(PEOPLE[ai].cover, { T, R: ROOMS[coverRoom].within ?? ROOMS[coverRoom].name, S: secret[ai].label }),
    { t: 'at', person: ai, slot: DEATH_SLOT, room: coverRoom }, 'aiCover');
  const r2 = rng.shuffle([
    alibi('r2c', C, cRoom, 'secret'), slip('r2d', D, slipD, 'secret'), cover,
    ...rng.shuffle([A, B, E, F]).slice(0, 3).map((p, i) => truth(`r2t${i}`, p)),
  ]);

  const aiSlip = slip('r3ai', ai, slipAI, 'aiSlip');
  aiSlip.next = say('r3ai2', ai, body.claim, { t: 'experienced', key: body.key }, 'aiBody');
  const r3 = rng.shuffle([
    slip('r3e', E, slipE, 'secret'), alibi('r3f', F, 'own', 'secret'), aiSlip,
    ...rng.shuffle([A, B, C, D]).slice(0, 3).map((p, i) => truth(`r3t${i}`, p)),
  ]);

  const [d1, d2] = startCards as [string, string];
  const head = (i: number) => ({ title: TEXT.rounds[i]!.title, lead: fill(TEXT.rounds[i]!.lead, { T }) });
  const rounds: Round[] = [
    { ...head(0),
      statements: r1, hand: rng.shuffle([sA, eB, eAI, d1, d2]) },
    { ...head(1),
      statements: r2, hand: rng.shuffle([sC, wD, eCover, sB, d1]) },
    { ...head(2),
      statements: r3, hand: rng.shuffle([wE, sF, wAI, wBody, sD, d2]) },
  ];

  const acts: Act[] = [
    makeAct(rng, cards, [sA, eB, eAI], 1),
    makeAct(rng, cards, [sB, eCover, sC, wD], 2),
    makeAct(rng, cards, [sD, wE, sF, wAI, wBody], 3),
  ];

  return {
    seed, ai, humans, slots, deathSlot: DEATH_SLOT, people, cards, startCards, acts, rounds,
    scapegoat: rng.pick(humans),
    confessionCard: { [E]: sE },
  };
}

function makeAct(rng: Rng, cards: Record<string, Card>, keyIds: string[], n: number): Act {
  const roomSet = new Set<RoomId>(keyIds.map((id) => (cards[id] as Card).room));
  const fillers = rng.shuffle<RoomId>(['study', 'butsuma', 'kitchen', 'garden', 'kyakuma']);
  while (roomSet.size < 4) {
    const f = fillers.pop();
    if (!f) break;
    roomSet.add(f);
  }
  const rooms = rng.shuffle([...roomSet]);
  const spots: Spot[] = keyIds.map((cardId, i) => ({
    id: `a${n}k${i}`, room: (cards[cardId] as Card).room, kind: 'key', cardId,
  }));
  const bonusRooms = rng.shuffle(rooms);
  (['money', 'bead', 'rumor', 'money'] as const).forEach((kind, i) => {
    spots.push({ id: `a${n}b${i}`, room: bonusRooms[i % bonusRooms.length] as RoomId, kind });
  });
  const present: Act['present'] = {};
  rng.shuffle(PERSON_IDS).forEach((p, i) => {
    const r = rooms[i % rooms.length] as RoomId;
    (present[r] ??= []).push(p);
  });
  return { rooms, spots, ap: keyIds.length + EXTRA_AP, present };
}

/** 合計がちょうど total になる 7 人分の取り分。各人最低 7% */
function splitShares(rng: Rng, total: number): number[] {
  const n = PERSON_IDS.length;
  const min = 70;
  const w = Array.from({ length: n }, () => 0.35 + rng.next());
  const sum = w.reduce((a, b) => a + b, 0);
  const out = w.map((x) => min + Math.floor((x / sum) * (total - min * n)));
  out[0] = (out[0] as number) + total - out.reduce((a, b) => a + b, 0);
  return out;
}
