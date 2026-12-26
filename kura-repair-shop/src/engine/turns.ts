/**
 * 二度目の頼みごと。一度目にどう直したかで、同じ人が違う悩みを持って来る。
 * 条件つきの札を上から見て、当てはまる札があれば、元の札に重ねる。なければ元の札のまま。
 */
import { CASES, type Case, type End } from './story';
import type { CaseId, L, Way } from './types';

const l = (ja: string, en: string): L => ({ ja, en });
const end = (taste: number, bond: number, line: L, after: L): End => ({ taste, bond, line, after });
export interface Turn { /** 一度目が、この直し方だった */ when: readonly Way[]; open: Case['open']; asks?: Case['asks']; ends: Case['ends']; secret?: L; /** 宵山の夜に、店を訪ねてきて話すこと */ night: L }

export const TURNS: Partial<Record<CaseId, readonly Turn[]>> = {
  osumi2: [
    {
      when: ['tomo'],
      open: [l('こんにちは。……お茶碗、きれいに直してもろたから、また、お願いに来ました。', 'Hello. ...You mended the tea bowl so neatly that I have come to ask again.'), l('うちのお店、秋で閉めるんです。まだ、お客さんには言うてへん。このお椀も、傷んでるて分からんように、してもらえますか。お祭の日に、いつもどおり出したいから。', 'Our shop is closing this autumn. We have not told the customers. Could you make this bowl look as if nothing were wrong with it? On festival day I want to serve as we always have.')],
      asks: [{ q: l('なぜ、言わないんです？', 'Why have you not told them?'), a: l('お母ちゃんが、言わんとき、て。お茶碗のときと、おんなじ。……言わへんほうが、しんどいのに。', 'Mother says not to. The same as with the tea bowl. ...It is harder, not saying it.') }, { q: l('お客さんは、気づいていませんか？', 'Have the customers not noticed?'), a: l('毎朝来はるおじいさんが、「このごろ、よう笑うなあ」て。……気づいてはるんかな。', 'The old man who comes every morning says, "You smile a lot these days." ...Perhaps he has noticed.') }, { q: l('このお椀は、いつから？', 'How long have you had this bowl?'), a: l('うちが生まれる前から。縁の減ったとこは、みんなが口つけたとこです。', 'Since before I was born. The rim is worn where everyone has put their lips.') }],
      ends: {
        leave: end(96, 2, l('このまま、出す……？　……そっか。減ったとこ、隠さんでも、ええんや。お店のことも、うち、自分で言います。', 'Serve in it as it is...? ...I see. The worn parts need not be hidden. And I will tell them about the shop myself.'), l('お客さんに、言いました。秋で閉めますて。みんな、知ってはりました。「いつ言うてくれるんやろ、て待ってたんや」て。', 'I told the customers we close in autumn. They all knew. "We were waiting for you to say so," they said.')),
        red: end(76, 1, l('朱で、元どおりや。……ほんまに、なんにも無かったみたい。', 'Red again, as it was. ...Truly as if nothing had happened.'), l('いつもどおりに、お揚げさん出せそうです。いつもどおり、て、あと何回言えるんやろ。', 'We can serve the tofu just as always. I wonder how many more times I can say "as always".')),
        silver: end(66, 0, l('銀や。……きれいやけど、直したて、分かりますね。', 'Silver. ...It is lovely, but one can tell it was mended.'), l('「直したんか」て聞かれて、うち、うなずいてしまいました。そしたら、ちょっと楽になって。', '"Had it mended?" someone asked, and I nodded before I knew it. It felt a little lighter after that.')),
        gold: end(44, -1, l('金……。こんなん出したら、何かあったて、すぐ分かってしまう。', 'Gold... If I serve in this, everyone will know at once that something is up.'), l('お母ちゃんが、お椀しまってしもて。お祭は、お皿で出すことになりました。', 'Mother has put the bowl away. We will use plates for the festival.')),
      },
      secret: l('古いもんやないて、分かってはったんですね。……うちも、分かってて言わへんかった。言うて、ええことやったんや。', 'So you knew it was not old. ...I knew, too, and did not say. It was all right to say it.'),
      night: l('先生！　今日、お店の前に貼り紙しました。「秋で閉めます。長いこと、おおきに」て。そしたら、行列ができてしもて。……早よ来てください、無うなります。', 'I put up a notice today: "Closing this autumn. Thank you for all the years." And now there is a queue. ...Come quickly, before it is gone.'),
    },
    {
      when: ['yobi'],
      open: [l('こんにちは。……あのお茶碗、うちには、ちょっとよそ行きすぎて。でも、よその欠片が入って、ひとつになるんやなあ、て、毎日見てました。', 'Hello. ...That tea bowl is a little too dressed up for us. But I looked at it every day and thought: so a stranger\'s piece can become part of it.'), l('お店、秋で閉めるんです。このお椀、毎朝来てくれはるおじいさんの家に、もろてもらうことにしました。よその家で使てもらえるように、直してください。', 'Our shop closes this autumn. I have decided to give this bowl to the old man who comes every morning. Please mend it so that it can live in someone else\'s house.')],
      asks: [{ q: l('どんなお家です？', 'What sort of house is it?'), a: l('おばあさんが亡うならはって、お一人です。黒いお膳に、白いご飯だけ。……あんまり派手やと、気ぃ遣わはるやろな。', 'His wife has passed on, and he is alone. A black tray, white rice, nothing more. ...If it is too showy he will feel awkward.') }, { q: l('手放して、いいんですか？', 'Are you sure you can part with it?'), a: l('……はい。うちに置いとくより、毎日使てくれはるほうが、ええもん。', '...Yes. Better that he uses it every day than that it sits with us.') }, { q: l('お店のあとは？', 'And after the shop?'), a: l('うち、錦の漬物屋さんに声かけてもろてて。うちも、よその家の欠片になるんです。', 'A pickle shop in Nishiki has asked for me. I shall be the piece in someone else\'s house, too.') }],
      ends: {
        silver: end(96, 2, l('静かな銀。……これやったら、おじいさんのお膳に、すっと入れてもらえる。', 'Quiet silver. ...This will slip onto his tray without a fuss.'), l('おじいさん、お椀を両手で持って、「お豆腐屋さんが、うちに来たわ」て。毎朝、使てはるそうです。', 'He held the bowl in both hands and said, "The tofu shop has come to my house." He uses it every morning.')),
        red: end(80, 1, l('うちの朱や。……持っていっても、うちのお椀て分かりますね。', 'Our red. ...Even over there, one can tell it was ours.'), l('お膳の上で、うちのお椀だけ赤いんですって。「寂しいことない」て、言うてはりました。', 'It is the only red thing on his tray. "It keeps me company," he said.')),
        gold: end(60, 0, l('立派やなあ。……もろてくれはるかな。遠慮しはらへんかな。', 'How grand. ...Will he accept it, or will he hold back?'), l('「こんなええもん、もったいない」て、仏壇に上げてしまわはりました。おばあさんのお椀に、なりました。', '"Too good for me," he said, and set it on the altar. It has become his wife\'s bowl.')),
        leave: end(38, 0, l('このまま……。人さんにあげるのに、これでは、ちょっと。', 'As it is... I can hardly give it to someone like this.'), l('やっぱり、うちに置いとくことにしました。おじいさんには、お豆腐を一丁。', 'I decided to keep it after all. I took him a block of tofu instead.')),
      },
      secret: l('時代もんやないんですね。……よかった。気ぃ遣わんと、毎日使てもらえます。', 'So it is not an old piece. ...Good. He can use it every day without a second thought.'),
      night: l('先生！　おじいさんが、うちのお椀持って、お揚げさん食べに来てくれはったんです。……お椀が、里帰りしてる。', 'The old man has come for our tofu, and brought the bowl with him. ...It has come home for a visit.'),
    },
    {
      when: ['leave'],
      open: [l('こんにちは。お茶碗の欠片、まだ仏壇にあります。……急がんでも、ええて思てたんやけど。', 'Hello. The pieces of the tea bowl are still on the altar. ...I thought there was no hurry.'), l('うちのお店、秋で閉めることになって。待ってたら、間に合わへんこともあるんやなあ、て。このお椀は、いま、直してほしいんです。', 'Now our shop is closing this autumn. I have learned that if you wait, you can be too late. This bowl, I want mended now.')],
      asks: [{ q: l('どんなふうに、残したい？', 'How do you want it to last?'), a: l('お店があったこと、うちが忘れへんように。遠くから見ても、あ、あれや、て分かるように。', 'So that I never forget there was a shop. So that even from far off I would know it: ah, that one.') }, { q: l('お店のあとは？', 'And after the shop?'), a: l('うち、錦の漬物屋さんに声かけてもろてて。知らん台所に、これひとつ持って行きます。', 'A pickle shop in Nishiki has asked for me. I will carry just this into a kitchen I do not know.') }, { q: l('お茶碗は、どうします？', 'And the tea bowl?'), a: l('あれは、うちが継ぎます。何年かかっても。……せやから、お椀は先生に。', 'That one I will mend, however many years it takes. ...So the bowl is for you.') }],
      ends: {
        gold: end(96, 2, l('……光ってる。お店の、朝の灯りみたいや。まだ暗いうちから、うちだけ点いてるんです。', '...It shines. Like the light in our shop. Ours is the only one lit while it is still dark.'), l('新しい台所の、いちばん上の棚に置きました。朝いちばんに、そこだけ光るんです。', 'I set it on the top shelf of the new kitchen. First thing in the morning, that spot shines.')),
        red: end(78, 1, l('朱で、朱を。……うん。元のお椀や。', 'Red with red. ...Yes. The bowl as it was.'), l('毎日使てます。使てるうちに、うちも減っていくんやろな。それで、ええです。', 'I use it every day. It will wear, and so shall I. That is all right.')),
        silver: end(72, 1, l('銀や。だんだん、黒うなるんですよね。……お店のことも、そうなるんかな。', 'Silver. It darkens by and by, does it not? ...Perhaps the shop will, too.'), l('銀が、ちょっと曇りました。磨いたら、また光る。思い出すんと、似てますね。', 'The silver has clouded a little. When I polish it, it shines again. Rather like remembering.')),
        leave: end(30, -1, l('……今度も、このまま。……そうですか。', '...As it is, again. ...I see.'), l('お椀も、欠片の隣に置いてます。直さなあかんもんが、増えてしもた。', 'The bowl sits beside the pieces now. One more thing I must mend.')),
      },
      night: l('先生、見てください。……お茶碗、一か所だけ、継げたんです。ぐにゃぐにゃやけど。お揚げさん、これに入れて持ってきました。', 'Look. ...I have joined the tea bowl in one place. All crooked, but still. I brought you some tofu in it.'),
    },
  ],
  soan2: [
    {
      when: ['oil'],
      open: [l('先だっての鉄瓶は、よう光りましたな。……今度は、光る品をお持ちしました。', 'That kettle shone so well. ...This time I have brought you something that ought to shine.'), l('色絵の茶碗です。底に「仁清」の印。人から譲られましてな。茶会で皆に見せたい。どうぞ、華やかに。……お得意でしょう。', 'A bowl in overglaze enamels, with the seal of Ninsei. It was passed on to me, and I mean to show it at a gathering. Do make it splendid. ...That is your strength, is it not?')],
      ends: {
        silver: end(94, 2, l('……光れ、と申しましたのに。燻るものを、置かれましたな。これは、参りました。', '...I asked you to make it shine, and you laid down something that will dim. I am beaten.'), l('茶会で、誰も茶碗を褒めませんでした。皆、黙って長いこと持っておりました。', 'No one praised the bowl at the gathering. They held it, a long time, and said nothing.')),
        red: end(78, 1, l('朱ですか。飾れと言われて、飾らぬ。……少し、見直しました。', 'Vermilion. Told to adorn it, you did not. ...I think rather better of you.'), l('朱の線を、客が指でなぞりましてな。「どこで割られました」と。久しぶりに、友の話をいたしました。', 'A guest traced the red line and asked where it had broken. I spoke of my friend for the first time in years.')),
        leave: end(74, 1, l('お断りになる。……光らせるだけの方では、なかったのですな。', 'You decline. ...So you do more than make things shine.'), l('割れたまま供えました。仁清かどうかは、もう誰も訊きません。', 'I offered it as it was, broken. Nobody asks any more whether it is a Ninsei.')),
        yobi: end(68, 1, l('よその欠片とは。……これは、確かに賑やかで。', 'A stranger\'s piece. ...Lively, certainly.'), l('もう仁清とは名乗れませんな。茶は、うまい。それで十分です。', 'It can no longer call itself a Ninsei. The tea is good. That is enough.')),
        gold: end(46, -1, l('ええ、言うたとおりに、光りましたな。……言うたとおりに。', 'Yes. It shines, just as I said. ...Just as I said.'), l('茶会では大層褒められました。仁清の茶碗と、金の線が。……友の話は、出ませなんだ。', 'It was much praised at the gathering, the Ninsei and its golden line. ...No one spoke of my friend.')),
        tomo: end(30, -1, l('傷が、ない。……これでは、私までが騙されそうだ。', 'No wound at all. ...It would deceive even me.'), l('蔵の奥へしまいました。出せば、また誰かが信じましょう。', 'I put it away at the back of the storehouse. Bring it out, and someone will believe in it again.')),
      },
      night: l('光る店かと思うておりましたが。……今夜は、灯りを落としたほうが、よう見えますな。', 'I took this for a shop that shines. ...Tonight one sees it better with the lamp turned down.'),
    },
    {
      when: ['leave'],
      open: [l('鉄瓶の弟子が、直すことを覚えたいと申しましてな。逃げずに、錆を落とし切りました。', 'The pupil with the kettle wishes to learn mending. That one stayed, and got the rust off to the last.'), l('そこで、手本を一つ見せていただきたい。色絵の茶碗、底に「仁清」の印。……人から、譲られました。弟子が、線を目で追えるように。', 'So I would ask you for a model. A bowl in enamels, with the seal of Ninsei. ...It was passed on to me. Mend it so the pupil can follow the line by eye.')],
      ends: {
        red: end(96, 2, l('筆の入りも、息を継いだ所も、皆見える。……ごまかしのない手本です。', 'Where the brush went in, where you drew breath: all of it can be seen. ...A model that hides nothing.'), l('弟子が、朱の線を毎日写しております。「先生、ここで手が止まっている」と。よう見るようになりました。', 'The pupil copies that red line daily. "Here the hand paused," I am told. Those eyes are opening.')),
        silver: end(78, 1, l('銀なら、弟子と一緒に、色が深うなりますな。', 'Silver will deepen along with the pupil.'), l('曇った、と弟子が慌てましてな。待て、と申しました。', 'It has clouded, the pupil cried. Wait, I said.')),
        gold: end(74, 1, l('手本には、少々まぶしい。……ですが、憧れも要りましょう。', 'A little dazzling for a model. ...But one needs something to long for.'), l('弟子が「いつか、金を」と申します。まず朱を千本、と返しておきました。', '"Gold, one day," says my pupil. First a thousand lines in red, I replied.')),
        yobi: end(70, 1, l('よその欠片を迎える。……まだ弟子には早い。私には、ちょうどよい。', 'To welcome a stranger\'s piece. ...Too soon for the pupil. For me, just right.'), l('弟子は、欠片の出どころばかり気にしております。それも、稽古です。', 'The pupil frets over where the piece came from. That, too, is practice.')),
        leave: end(44, 0, l('また、直さぬ。……二度目は、弟子も困りましょうな。', 'Unmended, again. ...A second time, even the pupil will be at a loss.'), l('割れた茶碗を前に、弟子と二人で、黙っております。', 'The two of us sit in silence before the broken bowl.')),
        tomo: end(28, -1, l('線が、どこにもない。……これでは、手本になりませんな。', 'There is no line anywhere. ...It cannot serve as a model.'), l('弟子が「直っていません」と申しました。直っていると教えたら、怖い顔をされました。', '"It has not been mended," said the pupil. I explained that it had, and was given a frightened look.')),
      },
      night: l('弟子を、連れてまいりました。……ほれ、挨拶を。「錆を出したのは、わたしです」と、自分で言えるようになりましてな。', 'I have brought my pupil. ...Come, say good evening. "It was I who let it rust." You see, it can be said aloud now.'),
    },
  ],
  mio2: [
    {
      when: ['gold'],
      open: [l('あの茶碗、下宿のおばちゃんが返してくれへんのです。金やから、もったいない、て。', 'My landlady will not give that bowl back. It has gold on it, she says; too good to use.'), l('せやから、自分で焼きました。毎日使うやつ。窯の中で割れて、接着剤でくっつけたら……えらいことに。先生、今度は、棚に上げられへんように直してください。', 'So I fired one of my own, to use every day. It broke in the kiln, I used glue, and... well, look. This time, mend it so that nobody can put it on a shelf.')],
      asks: [{ q: l('何に使う？', 'What will you use it for?'), a: l('花でも、箸立てでも。流しの横に、ぽんと置いときたい。', 'Flowers, chopsticks, anything. I want to plonk it down beside the sink.') }, { q: l('金は、いやだった？', 'Did you dislike the gold?'), a: l('きれいでした。きれいすぎて、うちのもんやなくなった。', 'It was beautiful. So beautiful that it stopped being mine.') }, { q: l('捨てようとは、思わなかった？', 'Did you think of throwing it out?'), a: l('昔やったら、捨ててました。', 'I would have, before.') }],
      ends: {
        red: end(97, 2, l('朱！　これやったら、濡れた手ぇで触れる。……うちの壺や。', 'Vermilion! I can grab this with wet hands. ...This one is mine.'), l('流しの横で、箸立てになってます。もう二回、倒しました。まだ割れてません。', 'It holds chopsticks by the sink. I have knocked it over twice. It has not broken yet.')),
        yobi: end(76, 1, l('よその欠片や。……にぎやかで、もったいない感じは、せえへん。', 'A stranger\'s piece. ...So lively, it does not feel too good to use.'), l('友達が来るたび、欠片の話になります。みんな、手に取ってくれる。', 'Whenever friends come we talk about that piece. Everyone picks it up.')),
        tomo: end(68, 0, l('……ふつうの壺や。ふつうて、ええな。', '...An ordinary pot. Ordinary is nice.'), l('誰も、直したて気づきません。うちも、ときどき忘れます。', 'Nobody notices it was mended. Sometimes I forget, too.')),
        leave: end(62, 1, l('自分で……？　うーん。今日の晩ごはんに、間に合わへん。……でも、やってみます。', 'By myself...? It will not be ready for supper tonight. ...But I will try.'), l('まだ直ってません。箸は、割れた壺に立ててます。', 'It is still not mended. The chopsticks are standing in the broken pot.')),
        silver: end(60, 0, l('銀も、おばちゃん、好きそうやなあ……。', 'I am afraid my landlady will like silver, too...'), l('黒うなってきたら、やっと、棚から下ろしてもらえました。', 'Once it had darkened she finally let me take it down from the shelf.')),
        gold: end(34, -1, l('……また、金。先生、うちの話、聞いてはりました？', '...Gold, again. Were you listening to me at all?'), l('棚に、二つ並んでます。', 'There are two of them on the shelf now.')),
      },
      night: l('師匠！　夏休み、ここで働かせてください。まず、おばちゃんから、あの茶碗を取り返してきます。', 'Master! Let me work here over the summer. First I am going to get that bowl back from my landlady.'),
    },
    {
      when: ['tomo'],
      open: [l('これ、うちが焼いたんです。窯の中で割れてしもて。……見えへんように、くっつけました。先生の、あの茶碗みたいに。', 'I fired this one. It broke in the kiln. ...I glued it so it would not show. Like that bowl you mended.'), l('そしたら、えらいことに。それに、見るたびに、嘘ついてる気ぃして。学校の先生には「落とした」て、言うてしもたし。', 'And look at it now. Besides, every time I see it I feel I am lying. I even told my professor I dropped it.')],
      asks: [{ q: l('なぜ、隠したかった？', 'Why did you want to hide it?'), a: l('失敗したんが、恥ずかしかったから。……あの茶碗も、隠すんが正解なんやと思て。', 'I was ashamed of failing. ...And I took that bowl to mean that hiding was the right answer.') }, { q: l('いまは、どうしたい？', 'And now?'), a: l('割れたとこを、いっぺん、ちゃんと見たいです。', 'I want to look properly, for once, at the place where it broke.') }, { q: l('捨てようとは、思わなかった？', 'Did you think of throwing it out?'), a: l('捨てたら、割れたことまで無うなるでしょ。それは、もう、いやで。', 'If I threw it out, the breaking would vanish, too. I do not want that again.') }],
      ends: {
        gold: end(95, 2, l('隠したとこが、いちばん光ってる……。先生。うち、窯で割りましたて、言うてきます。', 'The part I hid shines the most... I am going to tell them I broke it in the kiln.'), l('学校の先生に言いました。「知ってた」て。ほんで、「ええ割れ方や」て、褒められました。', 'I told my professor. "I knew," came the answer. And then, "It broke well."')),
        yobi: end(84, 1, l('ようけ、見える。割れたとこも、よその子も。……もう、隠しようがないな。', 'So much to see. The breaks, and the stranger, too. ...No hiding it now.'), l('講評で、割れた話からしました。みんな、壺より、そっちを聞きたがって。', 'At the critique I began with how it broke. They wanted that story more than the pot.')),
        red: end(82, 1, l('朱い線。……ここから割れたんや。はじめて、ちゃんと見た。', 'A red line. ...So this is where it began. I had never really looked.'), l('線をたどったら、火の回り方が分かりました。次の窯は、詰め方を変えます。', 'Following the line, I could see how the fire had moved. I will stack the next kiln differently.')),
        leave: end(74, 1, l('自分で……。はい。まず、接着剤を剥がして、割れたとこを見ます。', 'Myself... Yes. First I will take off the glue and look at the break.'), l('剥がしました。割れたまま、机に置いてます。毎日、目ぇ合わせてます。', 'It is off. The pot sits broken on my desk. We look each other in the eye every day.')),
        silver: end(72, 1, l('銀の線や。静かに、ばれてる。', 'A silver line. Quietly found out.'), l('聞かれたら言う、くらいが、今のうちには、ちょうどええです。', 'Telling when I am asked: for now, that is about right for me.')),
        tomo: end(28, -1, l('……見えへん。先生のは、ほんまに、見えへんのですね。', '...I cannot see it. Yours truly cannot be seen.'), l('学校で褒められました。……なんにも、言えませんでした。', 'They praised it at college. ...I could not say a word.')),
      },
      night: l('師匠！　夏休み、ここで働かせてください。割れたん、もう隠しません。……割るとは、思いますけど。', 'Master! Let me work here over the summer. I will not hide what I break. ...I expect I will break things, though.'),
    },
    {
      when: ['leave'],
      open: [l('あの現場、更地になってて。欠片、もう見つからへんのです。……待ってても、揃わへんもんは、揃わへんのやなって。', 'That site is bare ground now. The piece will never be found. ...I have learned that waiting does not make a thing whole.'), l('せやから、自分で焼きました。窯の中で割れて、一か所、粉々になって。接着剤でくっつけたけど、えらいことに。……足りひんとこ、もう、待ちたないんです。', 'So I fired one of my own. It broke in the kiln, and one part went to powder. I used glue; well, look at it. ...I do not want to go on waiting for what is missing.')],
      asks: [{ q: l('足りない所には、何が入ると思う？', 'What do you think belongs in the gap?'), a: l('……これ、更地の隅で拾たんです。あの茶碗の欠片やない。全然ちがう、青い皿の。', '...I found this in a corner of the site. Not from that bowl. From something else entirely, a blue dish.') }, { q: l('あの茶碗は、どうしてる？', 'What became of that bowl?'), a: l('割れたまま、箱に入れてます。開けるたび、ごめんなて言うてる。', 'It is in a box, still broken. I apologise whenever I open it.') }, { q: l('捨てようとは、思わなかった？', 'Did you think of throwing it out?'), a: l('昔やったら、捨ててました。', 'I would have, before.') }],
      ends: {
        yobi: end(98, 2, l('入った……。更地の子ぉが、うちの壺に、入った。下駄屋さん、ここに、いてはる。', 'It fits... The piece from the bare ground is in my pot. The clog maker is here.'), l('あの茶碗も、箱から出しました。足りひんとこに、次は何を迎えよか、て考えてます。', 'I took that bowl out of its box as well. I am wondering what to welcome into the gap.')),
        red: end(72, 1, l('朱で、埋まった。……うん。前には、進んでる。', 'Filled with red. ...Yes. It is moving forward.'), l('朱いとこを、友達が「傷跡みたい」て。うちは「道みたい」て言いました。', 'A friend said the red looks like a scar. I said it looks like a road.')),
        gold: end(68, 1, l('足りひんとこが、いちばん高そう……。ええんかな。', 'The missing part looks the most expensive... Is that all right?'), l('学園祭に出したら、みんな金のとこばっかり見はります。足りひんとこやのに。', 'At the college festival everyone looked only at the gold. And that is the part that is missing.')),
        silver: end(66, 1, l('銀や。静かに、空いてる。', 'Silver. A quiet sort of gap.'), l('空いてるとこに、月が映るみたいで。夜に見るのが、好きです。', 'It is as though the moon were in the gap. I like to look at it at night.')),
        tomo: end(38, -1, l('……初めから、足りてたみたい。', '...As if nothing had ever been missing.'), l('きれいです。きれいやけど、更地も、無かったことになってしもた。', 'It is neat. Neat, but now it is as though the bare ground had never been, either.')),
        leave: end(32, -1, l('……また、待つんですか。', '...Am I to wait again?'), l('箱が、二つになりました。', 'I have two boxes now.')),
      },
      night: l('師匠！　夏休み、ここで働かせてください。町じゅうの更地で、欠片、拾てきます。迎える先が、いるでしょ。', 'Master! Let me work here over the summer. I will gather pieces from every empty lot in town. They need somewhere to go.'),
    },
  ],
  okami2: [
    {
      when: ['gold', 'red', 'yobi'],
      open: [l('あのお皿、お客様がみなさん、話してはります。「どこで直さはったんどす」て。……うちは、目に立たんように、とお頼みしたつもりどしたけどなあ。', 'Every guest talks about that dish. "Where did you have it mended?" ...I did ask, I believe, for something that would not be noticed.'), l('それがな、明日の宵山に、外国のお客様が「直したものを、もっと見たい」言わはって。雨の山水どす。どうせなら、よう見えるようにしとくれやす。……これは、ほんまに、そのままの意味どっせ。', 'And now a guest from abroad says, "I want to see more mended things," tomorrow, on Yoiyama. It is a landscape in rain. This time do let it be seen. ...And I mean that exactly as I say it.')],
      asks: [{ q: l('どんなお客様です？', 'Who is the guest?'), a: l('戦争で、お家を焼かれた方やそうどす。「直したものが飾ってある家は、いい家だ」て。', 'Someone whose home was burned in the war. "A house that puts mended things on show is a good house," I was told.') }, { q: l('軸先のお好みは？', 'And the roller knobs?'), a: l('お祭どす。灯りの下で、ぱっと目に入るのが、よろし。', 'It is a festival. Something that catches the eye at once, under the lamps.') }, { q: l('このテープは？', 'And this tape?'), a: l('……板場の若い子が、親切で。叱れしませんでしたわ。', '...A boy from the kitchen, being kind. I could not scold him.') }],
      ends: {
        vermilion: end(96, 2, l('雨の中に、お祭の灯りが、ぽつんと。……負けましたわ。よう似合うてはる。', 'A single festival lamp in the rain. ...You win. It suits it well.'), l('お客様が「この赤いのは、直した印か」て。へえ、そうどす、て答えときました。', '"Is the red the mark of the mending?" our guest asked. Yes, I said. It is.')),
        bone: end(76, 1, l('白も、灯りの下では、よう見えますなあ。', 'White shows well under the lamps, too.'), l('お客様が、軸先に触ってもええか、て。どうぞ、て言いました。', 'Our guest asked to touch the knobs. Please do, I said.')),
        ebony: end(56, 0, l('まあ、今度は、えらい控えめに。……こっちが前のお皿で、よろしおしたのに。', 'My, how modest, this time. ...I could have done with this for the dish.'), l('お客様が「どこを直したのか」て、長いこと探してはりました。', 'Our guest spent a long while looking for the mend.')),
        leave: end(34, -1, l('……楽しみにしてはったんどすけどなあ。', '...And our guest was so looking forward to it.'), l('お皿を、もういっぺん、お見せしました。', 'I showed the dish one more time.')),
      },
      night: l('このお客様がな、どうしても、直した人に会いたい言わはって。……うち、あのお皿、好きになってしまいましたわ。悔しいけど。', 'This guest simply had to meet the one who mends. ...And I have grown fond of that dish. I am sorry to say.'),
    },
    {
      when: ['leave'],
      open: [l('お皿をしまいに、久しぶりに蔵へ入りましてん。そしたら、奥から、このお軸が出てまいりました。', 'I went into the storehouse to put that dish away, for the first time in years. And at the back I found this scroll.'), l('主人が好きやった、雨の山水どす。明日の宵山に、掛けてやりとうて。……お皿のときは、休ませて正解どした。これは、もう、よう休みましたやろ。', 'A landscape in rain. My husband loved it. I should like to hang it tomorrow, for Yoiyama. ...You were right to let the dish rest. This one, I think, has rested enough.')],
      asks: [{ q: l('ご主人は、どんな方でした？', 'What was your husband like?'), a: l('雨が降ると、機嫌のええ人で。「明るい雨やなあ」て、縁側で。', 'Rain put him in good spirits. "What a bright rain," he would say, out on the veranda.') }, { q: l('軸先のお好みは？', 'And the roller knobs?'), a: l('重たいのは、もう、よろし。長いこと、暗いとこにいましたさかい。', 'Nothing heavy, now. It has been in the dark for so long.') }, { q: l('このテープは？', 'And this tape?'), a: l('……主人が、自分で貼ったんどす。器用な人や、なかったさかい。', '...My husband put it on himself. He was never good with his hands.') }],
      ends: {
        bone: end(96, 2, l('……明るい雨や。ほんまに、あの人の言うてたとおりや。', '...A bright rain. Just as he used to say.'), l('お床の前で、お茶を二つ淹れました。ひとつは、冷めるまで置いときました。', 'I made two cups of tea in front of the alcove. One I left until it was cold.')),
        ebony: end(72, 1, l('落ち着いて、よろしおすなあ。……ちょっと、しんみりしすぎやろか。', 'So composed. ...A touch too solemn, perhaps.'), l('お客様に「法事どすか」て聞かれました。ちゃいます、宵山どす。', '"Is it a memorial?" a guest asked. No, I said. It is Yoiyama.')),
        vermilion: end(54, 0, l('まあ、お祭や。……あの人、こんなん見たら、照れますわ。', 'My, a festival. ...He would blush to see it.'), l('派手やなあ、て笑いました。声を出して笑うたん、久しぶりどす。', 'How loud it is, I thought, and laughed. I had not laughed aloud for a long time.')),
        leave: end(28, -1, l('……まだ、早うおしたか。', '...It was too soon, then?'), l('また、蔵へ戻しました。戸ぉは、ちょっとだけ開けてあります。', 'I took it back to the storehouse. I have left the door open, just a little.')),
      },
      secret: l('巻いたままにしすぎた、て……。そうどす。主人が亡うなってから、よう掛けんかったんどす。このテープも、剥がせんかった。', 'Rolled up too long... Yes. After my husband died, I could not bring myself to hang it. Nor to take off this tape.'),
      night: l('今夜は、お客やのうて、うちが会いに来ましてん。……蔵の戸ぉを、開けてもろた気がしてます。おおきに。', 'Tonight I have brought no guest. I came myself. ...I feel you opened the storehouse door for me. Thank you.'),
    },
  ],
};
type Kept = readonly { story: CaseId; way: Way }[];
/** いまの控えから、この依頼に重なる札を選ぶ */
export function turnOf(keeps: Kept, id: CaseId): Turn | null {
  const first = CASES[id].needs?.done, way = first && keeps.find((k) => k.story === first)?.way;
  return (way && TURNS[id]?.find((t) => t.when.includes(way))) || null;
}
/** 控えをふまえた、いまの依頼の札。画面も採点も、これを通して読む */
export function caseOf(keeps: Kept, id: CaseId): Case {
  const c = CASES[id], t = turnOf(keeps, id);
  return t ? { ...c, open: t.open, asks: t.asks ?? c.asks, ends: t.ends, secret: t.secret ?? c.secret } : c;
}
export const endOf = (keeps: Kept, id: CaseId, w: Way): End => { const c = caseOf(keeps, id); return c.ends[w] ?? c.other; };
/** 続きの依頼なら、もとになった直し */
export const beforeOf = (keeps: Kept, id: CaseId) => { const first = CASES[id].needs?.done, k = first && keeps.find((q) => q.story === first); return k ? { case: CASES[k.story], way: k.way } : null; };
