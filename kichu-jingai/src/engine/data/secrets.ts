import type { PersonId, RoomId } from '../types';

export interface SecretData {
  id: string;
  person: PersonId;
  room: RoomId;
  /** 「〜で◯◯」に続く罪の名 */
  label: string;
  /** 本人の痕跡が残った札。名前は書かず、痕跡だけを書く */
  card: { name: string; text: string };
  confession: [string, string];
}

/** 各人物に 2 つずつ。どちらが使われるかは事件ごとに変わる */
export const SECRETS: SecretData[] = [
  {
    id: 'soichi-ledger', person: 'soichi', room: 'kura', label: '横領の穴埋め',
    card: { name: '灰まみれの帳簿', text: '蔵の帳簿に{T}付の書き換え。頁の間に、まだ温かい【葉巻の灰】。' },
    confession: [
      '……会社の金が足りなかった。二億だ。蔵の帳簿を書き換えて、埋めた',
      '社長が横領など、笑い話にもならん。だが親父を殺してはいない！',
    ],
  },
  {
    id: 'soichi-forge', person: 'soichi', room: 'hanare', label: '遺言書の偽造',
    card: { name: '筆跡の練習帳', text: '離れの机に、故人の署名を真似た紙が百枚。{T}に押された印の朱肉、傍らに【葉巻の灰】。' },
    confession: [
      '……遺言を書き換えようとした。親父の字を、百回も練習してな',
      '百回書いて、一度も似なかった。……息子なのに、だ',
    ],
  },
  {
    id: 'hisako-affair', person: 'hisako', room: 'garden', label: '庭師との密会',
    card: { name: '二つの傘', text: '庭の東屋に相合傘の跡。{T}の雨の中、濡れた柱に【白檀の香り】が残る。' },
    confession: [
      '……庭師の彼と、会っておりました。雨の夜だけの、お約束でしたの',
      '夫が亡くなった、その時刻に。……笑ってくださって結構よ',
    ],
  },
  {
    id: 'hisako-insurance', person: 'hisako', room: 'attic', label: '保険証券の隠匿',
    card: { name: '三枚目の保険証券', text: '屋根裏の行李に、夫に内緒の保険証券。{T}に開封した跡と【白檀の香り】。' },
    confession: [
      '……夫に黙って、保険を三つ掛けましたの。証券は屋根裏に',
      '死んでほしかったのかですって？　……掛けた日だけは、そうね',
    ],
  },
  {
    id: 'renji-debt', person: 'renji', room: 'garage', label: '取り立て屋との談判',
    card: { name: '血のついた借用書', text: '車庫に八千万の借用書。{T}の日付印、床に折れた【競馬場のマッチ】。' },
    confession: [
      '……借金だよ。八千万。車庫で取り立て屋に土下座してた',
      '親父が死んだら返せるって、言っちまったんだ。その、最中に',
    ],
  },
  {
    id: 'renji-fake', person: 'renji', room: 'kyakuma', label: '掛け軸のすり替え',
    card: { name: '贋作の掛け軸', text: '客間の掛け軸が偽物に。{T}に掛け替えた埃の跡、床の間に【競馬場のマッチ】。' },
    confession: [
      '……掛け軸、偽物なんだ。本物は俺が売った。昨夜すり替えた',
      '親父さ、気づいてたと思う。気づいて、黙ってたんだよ',
    ],
  },
  {
    id: 'chiyo-child', person: 'chiyo', room: 'butsuma', label: '隠し子の供養',
    card: { name: '名のない位牌', text: '仏壇の裏に名のない位牌。{T}に供えた水、畳に【杖の丸い跡】。' },
    confession: [
      '……六十年前に産んだ子さ。家の恥だと、名も付けさせてもらえなんだ',
      '毎晩、手を合わせてた。兄さんの死に目より、あの子が大事でね',
    ],
  },
  {
    id: 'chiyo-sake', person: 'chiyo', room: 'cellar', label: '古酒の横流し',
    card: { name: '空の古酒瓶', text: '地下酒庫の銘酒が空瓶に。{T}の出荷札、湿った土間に【杖の丸い跡】。' },
    confession: [
      '……酒庫の古酒をね、売ってたのさ。十年ばかり',
      '年金じゃ、老人ホームの前金も出やしない。笑っておくれ',
    ],
  },
  {
    id: 'hina-leak', person: 'hina', room: 'bath', label: '裏アカの暴露配信',
    card: { name: '配信の三脚', text: '風呂場に三脚。{T}開始の配信「金持ち一族の闇」。排水口に【黒いネイルチップ】。' },
    confession: [
      '……裏アカで配信してた。家族の秘密、しゃべって、お金もらってた',
      '同接、過去いちだった。じいじが死んだ、その時間に。……最悪だよ',
    ],
  },
  {
    id: 'hina-expelled', person: 'hina', room: 'kitchen', label: '退学通知の焼却',
    card: { name: '焦げた退学通知', text: '台所の流しに、大学の退学通知の燃えかす。{T}に火災報知器、灰の中に【黒いネイルチップ】。' },
    confession: [
      '……大学、もうやめさせられてるの。通知、台所で燃やした',
      '学費、三年ぶん。じいじから貰って、ぜんぶ使っちゃった',
    ],
  },
  {
    id: 'makabe-license', person: 'makabe', room: 'chashitsu', label: '無資格の隠蔽',
    card: { name: '失効した弁護士証', text: '茶室の炉に、三年前に失効した弁護士証。{T}の炭に、垂れた【青いインク】。' },
    confession: [
      '……私は、弁護士ではありません。資格は三年前に失効しています',
      '先生は知っていた。知っていて、先生と呼ばせてくれたんです',
    ],
  },
  {
    id: 'makabe-double', person: 'makabe', room: 'garage', label: '土地の二重売買',
    card: { name: '二通の売買契約書', text: '車庫の車内に、同じ土地の契約書が二通。{T}の署名、座席に【青いインク】。' },
    confession: [
      '……この屋敷の土地を、二重に売りました。車庫で、二人目の買い手に',
      '妹の手術費です。……同情は、量刑に影響しません',
    ],
  },
  {
    id: 'haitani-silver', person: 'haitani', room: 'cellar', label: '銀器の横流し',
    card: { name: '軽すぎる銀器箱', text: '地下酒庫に運ばれた銀器箱、中身は石。{T}の搬出記録に【白手袋の糸】。' },
    confession: [
      '……銀器は、すべて売りました。箱の中身は、石でございます',
      '給金が、六年止まっておりました。旦那様には、とても申せず',
    ],
  },
  {
    id: 'haitani-name', person: 'haitani', room: 'kura', label: '偽名の証拠隠し',
    card: { name: '他人の戸籍', text: '蔵の長持に、死んだはずの男の戸籍。{T}に燃やしかけた端へ【白手袋の糸】。' },
    confession: [
      '……灰谷朔という男は、四十年前に死んでおります。わたくしは、別人です',
      '戸籍を焼いておりました。旦那様がお亡くなりの、まさにその刻に',
    ],
  },
];
