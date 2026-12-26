// 氏神さまの小島が育つ段階と、参拝した日の問い

import { Season } from '../types';
import { Question } from './questions';

export interface TieStage {
  /** ここに届く、参拝した日の数 */
  days: number;
  name: string;
  /** 届いたときに、小島で起きること */
  gain: string;
}

/** 週に1度の参拝で、およそ1年かけて最後に届く。日が空いても、減らない */
export const TIE_STAGES: TieStage[] = [
  { days: 0, name: '遠い島影', gain: '鳥居だけの小島が浮かぶ' },
  { days: 1, name: '社', gain: '小島に社が建つ' },
  { days: 3, name: '参道', gain: '社まで石畳が続く' },
  { days: 7, name: '灯籠', gain: '参道の両脇に灯籠が立つ' },
  { days: 15, name: '玉垣', gain: '社を玉垣が囲む' },
  { days: 30, name: 'ご神木', gain: '注連縄を張った大木が立つ' },
  { days: 50, name: '橋', gain: '境内へ向けて橋が架かる' }
];

/** 通うほど気づけることを尋ねる。はじめの2つは、はじめての社でも答えられる */
const FIRST: Question[] = [
  { text: '境内で、いちばん先に目に入ったものは', words: ['大きな木', '鳥居', '社の屋根'] },
  { text: '鳥居をくぐると、何が変わりましたか', words: ['音', '空気', '自分の歩幅'] },
  { text: '手を合わせたあと、何が聞こえましたか', words: ['鳥の声', '風', '街の音'] },
  { text: '境内で、だれかに会いましたか', words: ['お参りの人', '神職さん', 'だれも'] }
];
const AGAIN: Question[] = [
  { text: '前に来たときと、違っていたものは', words: ['花', '光', '自分の気持ち'] },
  { text: '来るたびに、つい見てしまうものは', words: ['ご神木', '狛犬の顔', '空'] },
  { text: 'いつもは通りすぎていた、小さなものは', words: ['小さな祠', '石碑の字', '苔'] },
  { text: '今日の境内は、どんな匂いがしましたか', words: ['土', '木', '雨上がり'] },
  { text: '前に願ったことは、どうなりましたか', words: ['叶った', 'まだ途中', '忘れていた'] }
];
const SEASONAL: Record<Season, Question> = {
  spring: { text: '境内で見つけた、春は', words: ['つぼみ', '新しい葉', '虫'] },
  summer: { text: '境内で、いちばん涼しかった所は', words: ['木かげ', '手水舎', '社の裏'] },
  autumn: { text: '足もとに、何が落ちていましたか', words: ['どんぐり', '色づいた葉', '銀杏'] },
  winter: { text: '境内の冬の光は、どこに差していましたか', words: ['石段', '屋根', '木の幹'] }
};

/** times は、その社に参拝した日の数。はじめてなら 1。回を重ねるごとに、次の問いへ進む */
export const getVisitQuestion = (times: number, season: Season): Question => {
  const list = times <= 1 ? FIRST.slice(0, 2) : [...AGAIN.slice(0, 2), SEASONAL[season], ...AGAIN.slice(2), ...FIRST.slice(2)];
  return list[(times <= 1 ? 0 : times - 2) % list.length] as Question;
};
