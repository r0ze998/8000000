// 留守の間に来た生きものが、境内に残していくもの。生きもの1種に1つずつ

import { FindId, GuestId } from '../types';

export interface Find {
  name: string;
  /** 誰のものか分かったあとに見せる、ひとこと */
  note: string;
}

const FINDS: Record<GuestId, Find> = {
  'guest-sparrow': { name: '茶色の小さな羽', note: '砂浴びのあとに、一枚' },
  'guest-cat': { name: 'まるい足あと', note: '爪を隠して歩くので、爪の跡がつかない' },
  'guest-tanuki': { name: '頭に載せた葉', note: '化けるのに使った、かもしれない' },
  'guest-owl': { name: '縞もようの羽', note: 'ふちがやわらかく、音を立てずに飛べる' },
  'guest-mejiro': { name: '落ちたばかりの花', note: '蜜を吸った枝から、花ごと落ちた' },
  'guest-butterfly': { name: '紫の花びら', note: '蜜を吸う間に、こぼれた' },
  'guest-frog': { name: 'ぬれた手形', note: '水から上がって、すぐ帰ったらしい' },
  'guest-firefly': { name: '草に残る光', note: '消えるまで、少しだけ明るい' },
  'guest-dragonfly': { name: '赤い葉', note: 'とまっていた葉が、羽音で落ちた' },
  'guest-squirrel': { name: '食べかけの松ぼっくり', note: 'かじった芯は、海老の揚げ物に似ている' },
  'guest-duck': { name: '水かきのある足あと', note: '水辺から上がって、ひとまわり' },
  'guest-turtle': { name: 'ぬれた石', note: 'さっきまで、甲羅を干していた' },
  'guest-crane': { name: '長く白い羽', note: '松の枝の下に落ちていた' },
  'guest-fox': { name: '一列の足あと', note: '前足の跡に後ろ足を重ねて、まっすぐ歩く' },
  'guest-redstart': { name: '橙色の尾羽', note: '尾をふるわせて鳴くうちに、一枚' },
  'guest-musasabi': { name: '丸い穴のあいた葉', note: '真ん中だけ、かじってある' },
  'guest-deer': { name: '二つに割れた蹄の跡', note: '社の前で、しばらく立ち止まっていた' },
  'guest-crow': { name: 'つやのある黒い羽', note: '行く先を示すように落ちていた' },
  'guest-rabbit': { name: '前に大きく二つの足あと', note: '跳ぶと、後ろ足が前足より前に着く' },
  'guest-monkey': { name: 'むいた蜜柑の皮', note: '中身は、きれいに食べてある' },
  'guest-cock': { name: '赤茶の尾羽', note: '夜明けの声のあとに、一枚' },
  'guest-dove': { name: '白い羽', note: '屋根から、ゆっくり落ちてきた' },
  'guest-boar': { name: '掘りかえした土', note: '鼻先で掘って、虫や根を探していた' },
  'guest-snake': { name: '白い抜け殻', note: '財布に入れると福を呼ぶ、といわれる' },
  'guest-horse': { name: '大きな蹄の跡', note: '一歩ずつ、ゆっくり歩いていた' }
};

export const getFind = (id: GuestId): Find => FINDS[id];
export const toFindId = (id: GuestId): FindId => `find-${id}`;
/** 残した生きもの。跡の番号でなければ null */
export const parseFind = (id: string): GuestId | null => {
  const guest = id.replace(/^find-/, '');
  return id.startsWith('find-') && guest in FINDS ? (guest as GuestId) : null;
};
