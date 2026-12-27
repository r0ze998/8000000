// おみくじに付いてくる縁起物。姿は src/scene/charms.ts。
// ふだんの20種は、色柄の 0 と 1 が「ふだん」、2 が「めずらしい」、3 が「とっておき」。行事の10種に段は無い

import { CharmId, CharmKind, CharmLook, DayCharmKind, UsualCharmKind } from '../types';

export type CharmGrade = 'usual' | 'rare' | 'finest';

export interface Charm<K extends CharmKind = CharmKind> {
  kind: K;
  name: string;
  note: string;
  /** 色柄の名。並びが番号になる */
  looks: [string, string, string, string];
}

/** 行事の日のおみくじで授かるもの */
export interface DayCharm extends Charm<DayCharmKind> {
  /** 授かる日の書き方 */
  day: string;
}

export const USUAL_CHARMS: Array<Charm<UsualCharmKind>> = [
  { kind: 'maneki', name: '招き猫', note: '左手を上げて、人を招く', looks: ['白', '黒', '三毛', '金'] },
  { kind: 'daruma', name: 'だるま', note: '片目が入っている。願いがかなったら、もう片方を', looks: ['赤', '白', '藍', '金'] },
  { kind: 'tanuki', name: '信楽の狸', note: '笠と徳利を持って、とぼけた顔', looks: ['茶', '灰', '黒', '白'] },
  { kind: 'fukusuke', name: '福助', note: '裃を着て、深々とごあいさつ', looks: ['空色', '若草', '朱', '金'] },
  { kind: 'kozuchi', name: '打ち出の小槌', note: '振ると福が出るという', looks: ['朱', '翠', '黒', '金'] },
  { kind: 'hyotan', name: '瓢箪', note: '六つそろえば、無病息災', looks: ['木地', '朱', '藍', '金'] },
  { kind: 'kaeru', name: '無事かえる', note: '子を背負って、無事に帰る', looks: ['緑', '茶', '赤', '金'] },
  { kind: 'shishi', name: '獅子頭', note: '頭をかんで、厄を払う', looks: ['朱', '黒', '藍', '金'] },
  { kind: 'beko', name: '赤べこ', note: '首がゆれる、会津の張り子', looks: ['赤', '黒', '白', '金'] },
  { kind: 'tora', name: '張り子の虎', note: 'うなずきながら、千里を行く', looks: ['黄', '朱', '青', '白'] },
  { kind: 'inu', name: '犬張子', note: '子どもの健やかさを願う', looks: ['白', '茶', '笊かぶり', '金'] },
  { kind: 'hato', name: '鳩笛', note: '尾から吹くと、ほうと鳴る', looks: ['青', '紅', '白', '五色'] },
  { kind: 'kokeshi', name: 'こけし', note: '大小ふたり、寄りそって', looks: ['菊', '梅', 'ろくろ縞', '桜'] },
  { kind: 'koboshi', name: '起き上がり小法師', note: '転んでも起きる。家族より一つ多く', looks: ['紅', '藍', '紅紫', '五色'] },
  { kind: 'uso', name: '木うそ', note: '去年の悪いことを、うそにする鳥', looks: ['赤', '桃', '木地', '金'] },
  { kind: 'denden', name: 'でんでん太鼓', note: '裏も表もなく、まっすぐ育つように', looks: ['紅', '藍', '桜', '金'] },
  { kind: 'kazaguruma', name: '風車', note: '藁づとに差した三本', looks: ['紅白', '藍', '桜', '五色'] },
  { kind: 'furin', name: '風鈴', note: '竹の台に下げた、硝子の音', looks: ['金魚', '朝顔', '梅', '花火'] },
  { kind: 'temari', name: '手まり', note: '糸で菊をかがった', looks: ['紅', '藍', '若草', '金糸'] },
  { kind: 'bonsai', name: '盆栽', note: '鉢の中の、小さな景色', looks: ['松', '楓', '桜', '梅'] }
];

export const DAY_CHARMS: DayCharm[] = [
  { kind: 'hagoita', name: '羽子板', day: '元日', note: '厄をはね返す、押し絵の娘', looks: ['紅', '藍', '紫', '緑'] },
  { kind: 'fukuzasa', name: '福笹', day: '十日えびす（1月9日〜11日）', note: '小判に鯛に米俵。商売繁盛の笹', looks: ['紅', '藍', '白', '黒'] },
  { kind: 'oni', name: '鬼の面', day: '節分', note: '豆をまかれて、福に変わる', looks: ['赤鬼', '青鬼', '緑鬼', '黒鬼'] },
  { kind: 'hina', name: '立ち雛', day: 'ひな祭り（3月3日）', note: 'ふたり並んだ、古いかたちの雛', looks: ['藍と紅', '緑と桃', '紫と橙', '墨と牡丹'] },
  { kind: 'koi', name: '鯉のぼり', day: 'こどもの日（5月5日）', note: '滝をのぼって、竜になる', looks: ['黒と緋', '青と桃', '紫と橙', '黒と金'] },
  { kind: 'chinowa', name: '茅の輪', day: '夏越の祓（6月30日）', note: '左、右、左とくぐって、半年を清める', looks: ['紫の花', '青の花', '桃の花', '白の花'] },
  { kind: 'sasa', name: '笹飾り', day: '七夕', note: '短冊の願いが、風に鳴る', looks: ['藍の鉢', '白の鉢', '紅の鉢', '夜空の鉢'] },
  { kind: 'usagi', name: '月見うさぎ', day: '十五夜', note: '団子をひとつ、待っている', looks: ['白', '茶', '黒', '銀'] },
  { kind: 'kumade', name: '熊手', day: '酉の市（11月の酉の日）', note: '福をかき集める', looks: ['朱', '紫', '緑', '紺'] },
  { kind: 'kane', name: '除夜の鐘', day: '大晦日', note: '百八つめは、年が明けてから', looks: ['緑青', '唐金', '鉄', '金'] }
];

export const CHARMS: Charm[] = [...USUAL_CHARMS, ...DAY_CHARMS];
export const LOOKS: CharmLook[] = [0, 1, 2, 3];

/** 段ごとの割合（百分率）。買った品もおみくじの品も、性能の差は無い */
export const CHARM_ODDS: Record<CharmGrade, number> = { usual: 70, rare: 24, finest: 6 };
export const GRADE_NAMES: Record<CharmGrade, string> = { usual: 'ふだん', rare: 'めずらしい', finest: 'とっておき' };
/** この回数のうちに、必ず出る */
export const CHARM_PITY = { rare: 7, finest: 20 } as const;
/** 続けて出さない、同じ種類の間隔 */
export const CHARM_REST = 5;
/** 授かった数がここに届くと、次からは好きなものを選べる */
export const CHARM_CHOICE_AT = USUAL_CHARMS.length * LOOKS.length;
/** 同じ品を持てる数 */
export const CHARM_LIMIT = 6;

const byKind = new Map(CHARMS.map(charm => [charm.kind as string, charm]));
const dayKinds = new Map(DAY_CHARMS.map(charm => [charm.kind as string, charm]));

export const toCharmId = (kind: CharmKind, look: CharmLook): CharmId => `charm-${kind}-${look}`;

export const parseCharm = (id: string): { charm: Charm; look: CharmLook } | null => {
  const [, kind, look] = /^charm-([a-z]+)-([0-3])$/.exec(id) ?? [];
  const charm = kind ? byKind.get(kind) : undefined;
  return charm ? { charm, look: Number(look) as CharmLook } : null;
};

export const isCharmId = (id: unknown): id is CharmId => typeof id === 'string' && parseCharm(id) !== null;

export const findDayCharm = (kind: CharmKind): DayCharm | undefined => dayKinds.get(kind);

/** 行事の品に段は無い */
export const getGrade = (kind: CharmKind, look: CharmLook): CharmGrade | null =>
  dayKinds.has(kind) ? null : look === 3 ? 'finest' : look === 2 ? 'rare' : 'usual';

/** 赤でない「赤べこ」は、色の名で呼ぶ */
export const getCharmName = ({ kind, name, looks }: Charm, look: CharmLook): string =>
  kind === 'beko' ? `${looks[look]}べこ` : kind === 'oni' ? `${looks[look]}の面` : `${name}（${looks[look]}）`;

const listIds = (charms: Charm[]): CharmId[] => charms.flatMap(({ kind }) => LOOKS.map(look => toCharmId(kind, look)));
export const USUAL_CHARM_IDS = listIds(USUAL_CHARMS);
export const CHARM_IDS = listIds(CHARMS);

export type CharmPackId = 'akinai' | 'gangu' | 'kazari';

/** 買い切りの組。中身はおみくじでも授かるもので、行事の品は入れない */
export const CHARM_PACKS: Array<{ id: CharmPackId; name: string; note: string; items: CharmId[] }> = [
  { id: 'akinai', name: '商い繁盛', note: '福を招いて、店先に', items: ['charm-maneki-3', 'charm-kozuchi-2', 'charm-fukusuke-0', 'charm-tanuki-0'] },
  { id: 'gangu', name: '郷土玩具', note: '各地で作り継がれた、紙と土と木', items: ['charm-tora-3', 'charm-kokeshi-2', 'charm-beko-0', 'charm-hato-0'] },
  { id: 'kazari', name: '季節の飾り', note: '風と糸と、鉢の中の四季', items: ['charm-kazaguruma-3', 'charm-bonsai-2', 'charm-furin-0', 'charm-temari-0'] }
];
