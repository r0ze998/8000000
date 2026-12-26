// 祈りの前に向き合う問い。書かなくてもよく、書いた言葉は端末の外へ出ない

import { Season } from '../types';

export interface Question {
  text: string;
  /** 書く代わりに選べる言葉 */
  words: [string, string, string];
  season?: Season;
}

/** 祈りの種類ごとの問い。季節のものは、その季節だけ混ざる */
export const QUESTIONS: Record<string, Question[]> = {
  gratitude: [
    { text: '今日、だれに助けられましたか', words: ['家族', '友だち', '知らない人'] },
    { text: 'さいきん、うれしかった一言は', words: ['ありがとう', 'おかえり', '大丈夫'] },
    { text: '当たり前にあって、ありがたいものは', words: ['ごはん', '眠る場所', '健やかな体'] },
    { text: '今日いちばん、きれいだったものは', words: ['空', '人の笑顔', '光'] },
    { text: '返しそびれているお礼は、ありますか', words: ['親へ', '友へ', '恩人へ'] },
    { text: '子どものころ、好きだった場所は', words: ['川べり', '祖父母の家', '帰り道'] },
    { text: 'この春、はじめて見つけた花は', words: ['梅', '菜の花', '桜'], season: 'spring' },
    { text: 'この夏、涼しさをくれたものは', words: ['風', '水', '木かげ'], season: 'summer' },
    { text: 'この秋、おいしかったものは', words: ['新米', '栗', '柿'], season: 'autumn' },
    { text: 'この冬、あたたかかったことは', words: ['湯気', '手', '言葉'], season: 'winter' }
  ],
  wishes: [
    { text: 'ひとつだけ叶うなら、何を願いますか', words: ['健康', 'いい出会い', '前に進むこと'] },
    { text: 'その願いに、今日できることは', words: ['5分だけやる', 'だれかに話す', 'よく眠る'] },
    { text: '1年後の自分に、どうあってほしいですか', words: ['笑っている', '続けている', '元気でいる'] },
    { text: 'だれのために、願いたいですか', words: ['家族', '友だち', '自分'] },
    { text: 'いつか行ってみたい場所は', words: ['海の向こう', 'ふるさと', '山の上'] },
    { text: 'やめたいのに、続けていることは', words: ['夜ふかし', '比べること', '我慢'] },
    { text: 'この春、始めたいことは', words: ['早起き', '学ぶこと', '歩くこと'], season: 'spring' },
    { text: 'この夏のうちに、したいことは', words: ['会いに行く', '泳ぐ', '休む'], season: 'summer' },
    { text: 'この秋、深めたいことは', words: ['読書', '仕事', '人づきあい'], season: 'autumn' },
    { text: '年の変わり目に、手放したいものは', words: ['後悔', '物', '意地'], season: 'winter' }
  ],
  mindfulness: [
    { text: 'いま、どんな音が聞こえますか', words: ['風', '話し声', '静けさ'] },
    { text: 'いまの気持ちに、名前をつけるなら', words: ['おだやか', 'ざわざわ', 'からっぽ'] },
    { text: '足の裏は、いま何に触れていますか', words: ['床', '靴', '土'] },
    { text: '頭の中で、いちばん場所をとっているものは', words: ['仕事', '人のこと', 'これからのこと'] },
    { text: '今日の空は、どんな色でしたか', words: ['青', '灰色', '見ていない'] },
    { text: 'いま、急がなくてもよいことは', words: ['返事', '片づけ', '答え'] },
    { text: '春の風は、どんな匂いがしますか', words: ['土', '花', '雨'], season: 'spring' },
    { text: '夏の夜、耳に残る音は', words: ['虫の声', '花火', '雨音'], season: 'summer' },
    { text: '秋の光は、どこに落ちていますか', words: ['窓辺', '道', '手もと'], season: 'autumn' },
    { text: '冬の朝、息は白いですか', words: ['白い', 'まだ', '部屋の中'], season: 'winter' }
  ],
  peace: [
    { text: '穏やかでいてほしい人は、だれですか', words: ['家族', '遠くの友', 'まだ見ぬ人'] },
    { text: '仲直りしたい人は、いますか', words: ['いる', 'もうできた', '自分と'] },
    { text: 'あなたが、ほっとできる場所は', words: ['家', '湯船', '電車の窓ぎわ'] },
    { text: '今日、だれかにやさしくできましたか', words: ['できた', '少しだけ', '明日こそ'] },
    { text: '遠くで困っている人へ、送りたい言葉は', words: ['ひとりじゃない', '無事でいて', '必ず朝が来る'] },
    { text: '静かに守っていきたいものは', words: ['暮らし', '自然', '約束'] },
    { text: '春に旅立つ人へ、かけたい言葉は', words: ['いってらっしゃい', '元気で', 'またね'], season: 'spring' },
    { text: '夏に思い出す、もう会えない人は', words: ['祖父母', '友', '家族'], season: 'summer' },
    { text: '秋の夜長を、だれと分けたいですか', words: ['家族', '友だち', 'ひとりで'], season: 'autumn' },
    { text: '寒い夜、あたたかくいてほしい人は', words: ['家族', '離れた人', '外で働く人'], season: 'winter' }
  ],
  healing: [
    { text: 'いま、体のどこが疲れていますか', words: ['目', '肩', 'こころ'] },
    { text: '今日の自分に、かけてあげたい言葉は', words: ['おつかれさま', 'よくやった', 'もう休もう'] },
    { text: 'ずっと、抱えたままの荷物は', words: ['心配ごと', '期待', '怒り'] },
    { text: 'さいごに、よく眠れたのはいつですか', words: ['昨日', '先週', '思い出せない'] },
    { text: '何をしているとき、力が抜けますか', words: ['お風呂', '散歩', '何もしない'] },
    { text: '許してあげたい、自分の失敗は', words: ['言いすぎ', '遅れ', '忘れもの'] },
    { text: '春の疲れは、どこにたまっていますか', words: ['眠り', '気づかい', '体'], season: 'spring' },
    { text: '暑さの中で、ひと息つける場所は', words: ['木かげ', '水辺', '部屋'], season: 'summer' },
    { text: '涼しくなって、楽になったことは', words: ['眠り', '歩くこと', '気持ち'], season: 'autumn' },
    { text: '冷えた体を、何で温めますか', words: ['お茶', 'お風呂', '布団'], season: 'winter' }
  ],
  // 忌中のあいだの問い。答えなくてもよいものだけにする
  remembrance: [
    { text: '思い出すのは、どんな顔ですか', words: ['笑った顔', '横顔', '眠った顔'] },
    { text: 'いま、伝えたいことは', words: ['ありがとう', 'おつかれさま', 'またね'] },
    { text: 'どんなふうに、あなたを呼びましたか', words: ['名前で', 'あだ名で', 'やさしい声で'] },
    { text: '一緒に過ごした場所で、浮かぶのは', words: ['食卓', '帰り道', '旅先'] },
    { text: '受け取って、いまも残っているものは', words: ['言葉', 'くせ', '手ざわり'] },
    { text: '今日は、休めそうですか', words: ['少しなら', 'まだ', 'だれかといたい'] },
    { text: '言葉にならなければ、そのままで', words: ['ここにいます', 'さみしい', 'また明日'] }
  ]
};

/** その日の問い。1日の間は変わらず、日が変わると次へ進む */
export const getQuestion = (prayerType: string, season: Season, now: number): Question => {
  const list = (QUESTIONS[prayerType] ?? []).filter(question => !question.season || question.season === season);
  const date = new Date(now);
  const day = Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  // 週ごとに1つずらし、曜日と問いが決まった組にならないようにする
  return list[(day + Math.floor(day / 7)) % list.length] as Question;
};

/** 願いが叶ったあとの、お礼の祈りの問い */
export const THANKS_QUESTION: Question = { text: 'お礼に、何を伝えますか', words: ['ありがとう', '見ていてくれて', 'これからも'] };

/** ひとことの長さ */
export const WORD_LENGTH = 60;
export const TREE_NAME_LENGTH = 12;
