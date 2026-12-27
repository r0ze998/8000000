// おみくじに付いてくる縁起物。姿は src/scene/charms.ts。どれも出やすさは同じで、珍しさの差は付けない

import { CharmId, CharmKind, CharmLook } from '../types';

interface Charm {
  kind: CharmKind;
  name: string;
  note: string;
  /** 色柄の名。並びが番号になる */
  looks: [string, string, string, string];
}

export const CHARMS: Charm[] = [
  { kind: 'maneki', name: '招き猫', note: '左手を上げて、人を招く', looks: ['白', '黒', '金', '三毛'] },
  { kind: 'daruma', name: 'だるま', note: '片目が入っている。願いがかなったら、もう片方を', looks: ['赤', '白', '金', '藍'] },
  { kind: 'tanuki', name: '信楽の狸', note: '笠と徳利を持って、とぼけた顔', looks: ['茶', '灰', '黒', '白'] },
  { kind: 'beko', name: '赤べこ', note: '首がゆれる、会津の張り子', looks: ['赤', '黒', '白', '金'] },
  { kind: 'kumade', name: '熊手', note: '福をかき集める、酉の市の飾り', looks: ['朱', '紫', '緑', '紺'] },
  { kind: 'kazaguruma', name: '風車', note: '藁づとに差した三本', looks: ['紅白', '藍', '桜', '五色'] },
  { kind: 'furin', name: '風鈴', note: '竹の台に下げた、硝子の音', looks: ['金魚', '朝顔', '花火', '梅'] },
  { kind: 'temari', name: '手まり', note: '糸で菊をかがった', looks: ['紅', '藍', '若草', '生成り'] },
  { kind: 'kozuchi', name: '打ち出の小槌', note: '振ると福が出るという', looks: ['朱', '金', '黒', '翠'] },
  { kind: 'bonsai', name: '盆栽', note: '鉢の中の、小さな景色', looks: ['松', '楓', '桜', '梅'] },
];

const byKind = new Map(CHARMS.map(charm => [charm.kind as string, charm]));

export const toCharmId = (kind: CharmKind, look: CharmLook): CharmId => `charm-${kind}-${look}`;

export const parseCharm = (id: string): { charm: Charm; look: CharmLook } | null => {
  const [, kind, look] = /^charm-([a-z]+)-([0-3])$/.exec(id) ?? [];
  const charm = kind ? byKind.get(kind) : undefined;
  return charm ? { charm, look: Number(look) as CharmLook } : null;
};

/** 赤でない「赤べこ」は、色の名で呼ぶ */
export const getCharmName = ({ kind, name, looks }: Charm, look: CharmLook): string =>
  kind === 'beko' ? `${looks[look]}べこ` : `${name}（${looks[look]}）`;

export const CHARM_IDS: CharmId[] = CHARMS.flatMap(({ kind }) => ([0, 1, 2, 3] as const).map(look => toCharmId(kind, look)));
