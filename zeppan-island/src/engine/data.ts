import type { ActorId, Depth, Fight, Fuda, IslandEventId, LocId, Move, NpcId, OriginId, Rank, SpellId } from './types';

export const LAST_DAY = 12;
export const ALARM_AT = 8;
export const SET_SIZE = 10;
export const RIGHT_PAGE_SLOTS = 12;
export const MAX_HP = 100;

export interface CardDef { no: number; name: string; rank: Rank; limit: number; effect: string; flavor: string; needs?: 'npc' | 'cCard' | 'anyCard' }

export const CARDS: readonly CardDef[] = [
  { no: 1, name: '潮止めの鐘', rank: 'C', limit: 5, effect: '今夜、あらゆる攻撃を受けない（製本の夜には効かない）', flavor: '鳴らした者の足もとだけ、夜が引いていく。' },
  { no: 2, name: '蜜蝋の心臓', rank: 'C', limit: 5, effect: 'HPを全快する', flavor: '溶けるまでのあいだ、二つ目の脈が打つ。' },
  { no: 3, name: '空腹の財布', rank: 'C', limit: 5, effect: '800両を得る', flavor: '食べたものより多く吐き出す。理由は誰も聞かない。' },
  { no: 4, name: '濡れた導火線', rank: 'C', limit: 5, effect: '自分の導火を消す。なければ「聖域」を1枚得る', flavor: '火薬師が一度だけ泣いた夜の品。' },
  { no: 5, name: '双子の版木', rank: 'B', limit: 3, effect: '残部のあるCの札を1枚選んで得る', flavor: '片方を彫ると、もう片方に傷が増える。', needs: 'cCard' },
  { no: 6, name: '眠り姫の棺', rank: 'B', limit: 3, effect: '指定した1人を2日間眠らせる', flavor: '中は空。だから次の客を待っている。', needs: 'npc' },
  { no: 7, name: '王の借用書', rank: 'B', limit: 3, effect: '2,200両を得る', flavor: '返す気のない筆跡ほど、堂々としている。' },
  { no: 8, name: '盲いた地図', rank: 'A', limit: 2, effect: '全員のバインダーを見る。「磁力」を2枚得る', flavor: '目を閉じた者にだけ、道が見える。' },
  { no: 9, name: '逆さ時計', rank: 'A', limit: 2, effect: '今日の行動を2回増やす', flavor: '針が戻るたび、誰かの明日が短くなる。' },
  { no: 10, name: '最初の一葉', rank: 'SS', limit: 1, effect: '島のどこかにある札を1枚、名指しで得る', flavor: '刷り師が最後まで手放さなかった、最初の一枚。', needs: 'anyCard' },
];
export const RANK_BASE: Record<Rank, number> = { C: 220, B: 520, A: 1000, SS: 2000 };
export const cardLabel = (i: number) => `No.${String(i + 1).padStart(3, '0')}「${CARDS[i]!.name}」`;

export const SPELLS: Record<SpellId, { name: string; kind: '情報' | '移動' | '攻撃' | '防御'; price: number; text: string; weight: number }> = {
  LIST: { name: '一覧', kind: '情報', price: 180, weight: 3, text: '札ごとの所持者数と、全員の種類数を知る' },
  PEEK: { name: '盗視', kind: '情報', price: 220, weight: 4, text: '1人のバインダーと呪符をすべて見る' },
  MAGNET: { name: '磁力', kind: '移動', price: 320, weight: 3, text: '相手の拠点へ飛び、行動を使わず接触する' },
  STEAL: { name: '強奪', kind: '攻撃', price: 620, weight: 3, text: '同じ拠点の相手から、名指しした札を奪う' },
  FAKE: { name: '偽造', kind: '攻撃', price: 420, weight: 2, text: '偽札を本物として出品・交渉に使う' },
  DUMP: { name: '強制放出', kind: '攻撃', price: 380, weight: 2, text: '同じ札を2枚以上持つ相手から、1枚を闇市へ出させる' },
  WARD: { name: '聖域', kind: '防御', price: 380, weight: 4, text: 'どの攻撃も1度防ぎ、罰金400両を取る' },
  COUNTER: { name: '反射', kind: '防御', price: 600, weight: 3, text: '強奪だけを跳ね返し、逆に1枚奪う' },
};
export const SPELL_IDS = Object.keys(SPELLS) as SpellId[];

export const LOCS: Record<LocId, { name: string; sub: string; text: string }> = {
  ruins: { name: '沈んだ版木蔵', sub: '遺跡', text: '水底の蔵。深く潜るほど、札も罠も濃くなる。' },
  market: { name: '灯なし市', sub: '闇市', text: '売り手の顔は見えない。値札だけが正直だ。' },
  arena: { name: '骨の円座', sub: '闘技場', text: '構えには癖が出る。読めた者だけが立っている。' },
  casino: { name: '赤目の賭場', sub: '賭博場', text: '降り時を知る客は、二度と来ない。' },
  spellshop: { name: '札屋・黒糸', sub: '呪符の店', text: '呪符は日替わり。導火の始末も引き受ける。' },
  inn: { name: '旅籠・鯨骨', sub: '宿', text: '傷を癒やす寝床と、よく喋る主人がいる。' },
};
export const LOC_IDS = Object.keys(LOCS) as LocId[];

export interface NpcDef {
  name: string; role: string; motto: string; gold: number; income: number; start: SpellId[];
  /** 朝にどの拠点へ向かうか */
  haunts: Partial<Record<LocId, number>>;
  /** 行動の好み */
  w: { explore: number; buy: number; sell: number; shop: number; steal: number; dump: number; arena: number; casino: number; swap: number };
  /** 値付け倍率・目利き・裏切りやすさ・盟約の好み */
  markup: number; eye: number; betray: number; ally: number; depth: Depth;
  lines: { hello: string; yes: string; near: string; no: string; pact: string; refuse: string };
}
export const NPCS: Record<NpcId, NpcDef> = {
  bomber: {
    name: '導火師カガリ', role: '爆弾魔', motto: '探すより、怖がらせるほうが早い。', gold: 800, income: 200, start: ['MAGNET', 'WARD'],
    haunts: { inn: 3, market: 3, ruins: 2, spellshop: 2, casino: 1, arena: 1 },
    w: { explore: 0, buy: 0.5, sell: 0.4, shop: 0.6, steal: 0.5, dump: 0.1, arena: 0.1, casino: 0.1, swap: 0.1 },
    markup: 1.6, eye: 0.3, betray: 1, ally: -80, depth: 0,
    lines: { hello: '導火の匂いがするだろう。慣れるよ。', yes: 'いい子だ。', near: '惜しいね。もう少し。', no: '脅しの値段も知らないのか。', pact: '……', refuse: '盟友は燃えないから嫌いでね。' },
  },
  reseller: {
    name: '買占め屋ゼニヤ', role: '転売屋', motto: '足りないものは、作れる。', gold: 2300, income: 260, start: ['WARD'],
    haunts: { market: 6, spellshop: 1, inn: 1, casino: 1 },
    w: { explore: 0.45, buy: 1.5, sell: 1.3, shop: 0.4, steal: 0.05, dump: 0, arena: 0, casino: 0.2, swap: 0.5 },
    markup: 2.7, eye: 0.6, betray: 0.4, ally: -5, depth: 0,
    lines: { hello: '在庫なら、ある。値段も、ある。', yes: '毎度。', near: '端数を足してくれれば包みますよ。', no: 'それは仕入れ値にも届かない。', pact: '取引先として、ね。', refuse: '友情は在庫にならない。' },
  },
  collector: {
    name: '蒐集家シオリ', role: 'コレクター', motto: '一枚ずつ。急がないのが一番早い。', gold: 1400, income: 560, start: ['WARD', 'WARD'],
    haunts: { ruins: 6, market: 2, inn: 1 },
    w: { explore: 1.45, buy: 1, sell: 0.6, shop: 0.5, steal: 0.05, dump: 0.1, arena: 0.1, casino: 0, swap: 1.1 },
    markup: 1.3, eye: 0.7, betray: 0.15, ally: 10, depth: 1,
    lines: { hello: '綴じ糸を替えていたところ。用件は？', yes: 'きれいな取引ね。', near: 'もう一声。釣り合いが悪いの。', no: 'その頁は、まだ破れない。', pact: '静かにしてくれるなら。', refuse: '一人のほうが頁が進むの。' },
  },
  allier: {
    name: '調停人ユイト', role: '同盟派', motto: '敵の数は、減らせる。', gold: 1400, income: 600, start: ['PEEK', 'WARD'],
    haunts: { inn: 4, market: 2, ruins: 2, arena: 1 },
    w: { explore: 1, buy: 0.9, sell: 0.7, shop: 0.7, steal: 0.45, dump: 0.3, arena: 0.3, casino: 0.1, swap: 1.4 },
    markup: 1.25, eye: 0.5, betray: 1, ally: 35, depth: 1,
    lines: { hello: 'ちょうど、君の話をしていたんだ。', yes: '話が早くて助かる。', near: 'あと少し歩み寄ろう。', no: 'それでは僕の顔が立たない。', pact: '今日から僕らは味方だ。今日からね。', refuse: 'まだ早い。もう少し信用を積もう。' },
  },
  tycoon: {
    name: '大旦那オオトリ', role: '富豪', motto: '欲しいのではない。余らせたくないのだ。', gold: 4800, income: 800, start: [],
    haunts: { market: 5, casino: 2, spellshop: 1, inn: 2 },
    w: { explore: 0.35, buy: 1.7, sell: 0.4, shop: 0.25, steal: 0.1, dump: 0, arena: 0, casino: 0.4, swap: 0.4 },
    markup: 1.5, eye: 0.15, betray: 0.3, ally: 5, depth: 0,
    lines: { hello: '手短に。わしの一分は高い。', yes: '包んでくれ。', near: '桁が足りん、とまでは言わんが。', no: '施しなら間に合っとる。', pact: '護衛代わりだ。励め。', refuse: '雇われたいなら裏口へ回れ。' },
  },
  gambler: {
    name: '博徒サイ', role: '賭博師', motto: '五分五分？　最高じゃないか。', gold: 1300, income: 320, start: ['STEAL'],
    haunts: { casino: 5, arena: 4, ruins: 2 },
    w: { explore: 0.9, buy: 0.6, sell: 0.8, shop: 0.4, steal: 0.45, dump: 0.2, arena: 1.35, casino: 1.35, swap: 0.8 },
    markup: 1.1, eye: 0.2, betray: 0.5, ally: 12, depth: 2,
    lines: { hello: '座れよ。何か賭けるんだろ？', yes: '乗った！', near: 'ひりつかねえな。もう少し積め。', no: 'そいつは分が悪すぎる。', pact: '面白いほうに付くさ。', refuse: '組むと賭けがつまらなくなる。' },
  },
  hunter: {
    name: '追手ハヤテ', role: '狩人', motto: '先頭を走る背中が、一番撃ちやすい。', gold: 1200, income: 560, start: ['MAGNET', 'STEAL', 'COUNTER'],
    haunts: { spellshop: 3, arena: 3, ruins: 2, inn: 1, market: 1 },
    w: { explore: 0.75, buy: 0.6, sell: 0.5, shop: 1.2, steal: 1.5, dump: 0.5, arena: 0.6, casino: 0, swap: 0.5 },
    markup: 1.3, eye: 0.4, betray: 0.6, ally: -10, depth: 1,
    lines: { hello: '追う相手に話しかけられるのは、久しぶりだ。', yes: '成立だ。背中は見せるな。', near: '足りない。わかっているはずだ。', no: '奪ったほうが安い。', pact: '期限つきなら。', refuse: '獲物とは組まない。' },
  },
};
export const NPC_IDS = Object.keys(NPCS) as NpcId[];
export const ACTOR_IDS: ActorId[] = ['you', ...NPC_IDS];
export const nameOf = (id: ActorId | 'house') => (id === 'you' ? 'あなた' : id === 'house' ? '市の元締め' : NPCS[id].name);

export const ORIGINS: Record<OriginId, { name: string; text: string; gold: number; spells: SpellId[]; card?: number }> = {
  drifter: { name: '漂着者', text: '何も持たないが、守りは固い。初めての島に。', gold: 1200, spells: ['WARD', 'WARD', 'PEEK', 'LIST'] },
  merchant: { name: '行商人', text: '元手は厚い。身を守る術は自分で買うこと。', gold: 2400, spells: ['LIST', 'FAKE'] },
  thief: { name: '夜盗', text: '奪う道具が揃っている。皆、それを知っている。', gold: 700, spells: ['STEAL', 'MAGNET', 'PEEK', 'COUNTER'] },
};

export const EVENTS: Record<IslandEventId, { name: string; text: string; weight: number }> = {
  calm: { name: '凪', text: '島は静かだ。静かな日ほど、誰かが動いている。', weight: 5 },
  fog: { name: '濃霧', text: '遺跡の罠が増える。そのぶん、札も見つかりやすい。', weight: 2 },
  fair: { name: '大市', text: '市の品が2割引き。財布の紐も緩む。', weight: 2 },
  truce: { name: '休戦日', text: '今夜、強奪の呪符は効かない。', weight: 1.4 },
  tide: { name: '引き潮', text: '蔵の底が現れた。深い段の希少札が見つかりやすい。', weight: 2 },
  raid: { name: '闇夜', text: '月が出ない。今夜の襲撃は増える。', weight: 1.6 },
};

/** 遺跡の段。w は階級ごとの出やすさ */
export const DEPTHS: { name: string; card: number; trap: number; dmg: [number, number]; gold: [number, number]; w: Record<Rank, number> }[] = [
  { name: '浅い段', card: 0.62, trap: 0.08, dmg: [8, 14], gold: [200, 350], w: { C: 10, B: 1.2, A: 0, SS: 0 } },
  { name: '中の段', card: 0.62, trap: 0.24, dmg: [18, 28], gold: [350, 600], w: { C: 5, B: 6, A: 1.6, SS: 0 } },
  { name: '深い段', card: 0.6, trap: 0.4, dmg: [30, 46], gold: [600, 1100], w: { C: 1, B: 5, A: 7, SS: 5 } },
];
export const SS_FROM_DAY = 3;

/** 闘技場の相手。deck は持ち込む札、body は体勢、dmg は負けたときに失うHP */
export const TIERS: { name: string; foe: string; fee: number; body: number; dmg: number; honest: number; menace: number; likes: Move | null; deck: Fuda[]; habit: string; prize: string }[] = [
  { name: '前座', foe: '藁編みの与平', fee: 100, body: 8, dmg: 12, honest: 0.85, menace: 0, likes: 'strike', deck: [2, 1], habit: '剛ばかり出したがる', prize: '500両' },
  { name: '中堅', foe: '双面のお蝶', fee: 250, body: 10, dmg: 22, honest: 0.65, menace: 2, likes: 'grab', deck: [3, 0, 4, 5], habit: '崩を好み、よく嘘をつく', prize: 'CかBの札' },
  { name: '主', foe: '骨の円座の主', fee: 600, body: 11, dmg: 34, honest: 0.75, menace: 0, likes: null, deck: [3, 5, 6, 8], habit: '同じ型を二度続けない', prize: 'BかAの札' },
];
export const MOVES: Record<Move, { name: string; beats: Move; text: string }> = {
  strike: { name: '剛', beats: 'grab', text: '崩しに勝つ' },
  guard: { name: '受', beats: 'strike', text: '剛に勝つ' },
  grab: { name: '崩', beats: 'guard', text: '受けに勝つ' },
};
export const MOVE_IDS = Object.keys(MOVES) as Move[];

/** 札を勝負に出したときの型・強さ・技。並びは CARDS と同じ */
export const FIGHT: readonly Fight[] = [
  { type: 'guard', power: 3, art: 'still', text: '負けても傷を受けない' },
  { type: 'guard', power: 3, art: 'mend', text: '体勢を3戻す' },
  { type: 'strike', power: 3, art: 'purse', text: '勝てば相手から150両を奪う' },
  { type: 'grab', power: 3, art: 'mute', text: '相手の札の技を消す' },
  { type: 'grab', power: 4, art: 'twin', text: '次に出す札の強さ＋3' },
  { type: 'guard', power: 4, art: 'lull', text: '相手の次の札の強さ−3' },
  { type: 'strike', power: 6, art: 'debt', text: '負けると傷が2増える' },
  { type: 'grab', power: 5, art: 'sight', text: '以後、相手の構えに嘘がなくなる' },
  { type: 'strike', power: 5, art: 'reverse', text: '相性が不利なら、逆に有利になる' },
  { type: 'strike', power: 7, art: 'peerless', text: 'どの型にも有利' },
];
/** 札がなくても必ず手札に混ざる、三つの型 */
export const FORMS: readonly (Fight & { name: string })[] = [
  { name: '剛の型', type: 'strike', power: 2, text: '技はない' },
  { name: '受の型', type: 'guard', power: 2, text: '技はない' },
  { name: '崩の型', type: 'grab', power: 2, text: '技はない' },
];
export const BASICS: readonly Fuda[] = [10, 11, 12];
export const fightOf = (f: Fuda): Fight => FIGHT[f] ?? FORMS[f - 10]!;
export const fudaName = (f: Fuda) => CARDS[f]?.name ?? FORMS[f - 10]!.name;
export const BATTLE = { body: 10, hand: 4, rounds: 4, edge: 3, purse: 150, spoils: 100, wound: 8, /** 種類がこの数に届くごとに、夜襲の殺気が1増す */ greed: [3, 6, 8] };
/** 夜襲での癖。honest は構えが本当である確率、likes は好む型 */
export const RAID_STYLE: Record<NpcId, { honest: number; menace: number; likes: Move; habit: string }> = {
  bomber: { honest: 0.85, menace: 1, likes: 'strike', habit: '剛を好む。構えは素直' },
  reseller: { honest: 0.6, menace: 1, likes: 'guard', habit: '受で値踏みする。よく嘘をつく' },
  collector: { honest: 0.75, menace: 0, likes: 'guard', habit: '受を好み、崩れない' },
  allier: { honest: 0.55, menace: 1, likes: 'grab', habit: '崩を好む。構えは半分嘘' },
  tycoon: { honest: 0.9, menace: 0, likes: 'strike', habit: '剛で押し切る。隠し事が下手' },
  gambler: { honest: 0.5, menace: 2, likes: 'strike', habit: '構えは五分五分' },
  hunter: { honest: 0.7, menace: 2, likes: 'grab', habit: '崩で隙を狙う' },
};

export const BAL = {
  bombFuse: 3, bombDamage: 70, defusePrice: 1100, wardFine: 400, restHeal: 40, nightHeal: 2,
  hearsayPrice: 120, wagerWin: 0.5, hiloEdge: 0.95, hiloMax: 5, pactDays: 4, maxPacts: 2,
  /** 1人が一晩に受ける攻撃の上限。平時／製本の夜と闇夜 */
  raidsNormal: 2, raidsAlarm: 3,
  stealGuess: 0.75, stipend: 200, auctionEvery: 3, ssAuctionDay: 8,
  /** 島が沈み始める日と、1日ごとの市の値崩れ */
  sinkFrom: 8, sinkStep: 0.1,
  /** この日から全員の手番が1つ増える */
  wakefulFrom: 9,
};
