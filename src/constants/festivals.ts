// 一年のうち、その日だけの所作がある日。清めの代わりに行い、そのあとはいつもの祈りに続く

import { Question } from './questions';

/** 暦で決まる行事 */
export type CalendarFestivalId = 'newyear' | 'setsubun' | 'nagoshi' | 'tanabata' | 'jugoya' | 'omisoka';
/** 誕生日の中身は constants/birth.ts */
export type FestivalId = CalendarFestivalId | 'birthday';

export interface Festival {
  id: FestivalId;
  name: string;
  reading: string;
  /** 祈りの順に出す、所作の短い名 */
  step: string;
  /** 祈る前に、何をするのかを伝える */
  lead: string;
  note: string;
  question: Question;
}

export const FESTIVALS: Array<Festival & { id: CalendarFestivalId }> = [
  {
    id: 'newyear',
    name: '元日',
    reading: 'がんじつ',
    step: '若水',
    lead: '年のはじめに汲む水、若水で清めます',
    note: '元日の朝いちばんに汲む水を若水と呼び、一年の邪気を払うとされる',
    question: { text: '今年、大切にしたいことは', words: ['体', '人', '時間'] }
  },
  {
    id: 'setsubun',
    name: '節分',
    reading: 'せつぶん',
    step: '豆まき',
    lead: '清めの代わりに、豆をまいて鬼を払います',
    note: '立春の前の日。季節の分かれ目に入りこむ邪気を、豆で払って春を迎える',
    question: { text: '追い払いたい、心の鬼は', words: ['焦り', '怠け心', '比べる心'] }
  },
  {
    id: 'nagoshi',
    name: '夏越の祓',
    reading: 'なごしのはらえ',
    step: '茅の輪',
    lead: '清めの代わりに、茅の輪を8の字にくぐります',
    note: '半年分のけがれを落とし、残り半年の無事を願う。茅の輪は左、右、左と回る',
    question: { text: 'この半年で、置いていきたいものは', words: ['疲れ', '後悔', '意地'] }
  },
  {
    id: 'tanabata',
    name: '七夕',
    reading: 'たなばた',
    step: '笹飾り',
    lead: '清めの代わりに、笹に五色の短冊を飾ります',
    note: '一年に一度、織姫と彦星が会う夜。五色の短冊に願いを書き、笹に結ぶ',
    question: { text: '星に、何を願いますか', words: ['会えますように', '叶いますように', '元気でいますように'] }
  },
  {
    id: 'jugoya',
    name: '十五夜',
    reading: 'じゅうごや',
    step: '月見',
    lead: '清めの代わりに、雲を払って月を迎えます',
    note: '旧暦八月十五日の月。芒と団子を供え、秋の実りに感謝する。満月とは1、2日ずれることがある',
    question: { text: '同じ月を、だれに見てほしいですか', words: ['家族', '遠くの友', '会えない人'] }
  },
  {
    id: 'omisoka',
    name: '大晦日',
    reading: 'おおみそか',
    step: '年越しの火',
    lead: '年越の大祓の日。清めの代わりに、火に薪をくべて半年のけがれを送ります',
    note: '夏越と対になる、年越の大祓の日。火を焚いて年神さまを迎える。今年残した言葉が、火の粉といっしょに空へ上がる',
    question: { text: '今年を、ひとことで言うと', words: ['よくやった', '長かった', 'ありがとう'] }
  }
];
