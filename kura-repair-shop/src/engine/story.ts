/**
 * 七月の物語。依頼を一枚の札として持ち、出る条件・話・尋ねごと・直し方ごとの結びを書く。
 * 正解は置かない。直し方によって、客の言葉と、のちの便りと、宵山の夜が変わる。
 */
import type { CaseId, ClientId, FormId, L, Truth, Way } from './types';

const l = (ja: string, en: string): L => ({ ja, en });
/** 便りの舞台 */
export type Place = 'kitchen' | 'tea' | 'inn' | 'studio' | 'parlour' | 'shop';
export interface End { /** 客の気持ちとの近さ（0〜100） */ taste: number; bond: number; /** 納めたとき */ line: L; /** 後日の便り */ after: L }
export interface Case {
  client: ClientId; form: FormId; seed: number; name: number; truth: Truth; from: number; until: number; /** 日限までの日数 */ days: number; fee: number; place: Place;
  /** 出る条件 */ needs?: { done?: CaseId; rep?: number };
  open: readonly L[]; asks: readonly { q: L; a: L }[]; ends: Partial<Record<Way, End>>; /** ここにない直し方の結び */ other: End;
  /** 見立てが三つとも当たったときに、客が明かすこと */ secret: L;
}
export const CASES: Record<CaseId, Case> = {
  osumi1: {
    client: 'osumi', form: 'raku', seed: 42, name: 1, truth: { origin: 'true', cause: 'blow', past: 'urushi' }, from: 1, until: 1, days: 2, fee: 1850, place: 'kitchen',
    open: [l('隣の豆腐屋の、澄です。……おばあちゃんのお茶碗、割ってしもて。', "I'm Sumi, from the tofu shop next door. ...I broke my grandmother's tea bowl."), l('春に亡くならはってから、毎朝これでお茶を供えてたんです。お母ちゃんは、割れたんが分からんように直してもらい、て言わはるんやけど。', 'Since she passed in spring, I have offered her tea in it every morning. Mother says to have it mended so nobody can tell it broke.')],
    asks: [{ q: l('あなたは、どう直したい？', 'How would you like it mended?'), a: l('……隠さんでも、ええんちゃうかな、て。割ったんは、うちやし。', '...I wonder if it needs hiding at all. I was the one who broke it.') }, { q: l('おばあさんは、どんな方？', 'What was your grandmother like?'), a: l('始末のええ人でした。欠けたお皿も、割れたお鍋も、自分で直して。捨てるとこ、見たことないんです。', 'She wasted nothing. Chipped plates, cracked pots, she mended them all herself. I never once saw her throw anything out.') }, { q: l('お母さんは、なぜ隠したいと？', 'Why does your mother want it hidden?'), a: l('見るたびに、うちが気にするから、て。やさしいんです。ちょっとだけ、さみしいけど。', 'So I will not feel bad each time I see it. She is kind. It is just a little lonely.') }],
    ends: {
      gold: { taste: 92, bond: 2, line: l('うわ……きれい。おばあちゃん、こんな派手なん、笑わはるわ。', 'Oh... it is lovely. Grandmother would laugh at something so grand.'), after: l('お茶碗の金の線を、お母ちゃんが毎朝、指でなぞってはります。「ここがあんたの割ったとこや」て。もう怒ってるんやないんです。', 'Every morning Mother traces the golden line with a finger. "This is where you broke it," she says. She is not angry any more.') },
      silver: { taste: 96, bond: 2, line: l('銀なんや……。おばあちゃんの髪の色や。', 'Silver... It is the colour of her hair.'), after: l('銀の線が、ちょっとずつ黒うなってきました。お母ちゃんが「おばあちゃんと逆やな」て。二人で笑いました。', 'The silver is slowly turning dark. "The opposite of your grandmother," Mother said, and we both laughed.') },
      red: { taste: 84, bond: 2, line: l('赤い線。……お豆腐屋の、のれんの字ぃとおんなじ色。', 'A red line. ...The same colour as the letters on our shop curtain.'), after: l('朱い線のお茶碗、お店の帳場に置いてます。お客さんが「ええ器やね」て。うちが割りました、て言うてます。', 'The bowl with the red line sits at our counter. When customers praise it, I tell them I am the one who broke it.') },
      tomo: { taste: 70, bond: 0, line: l('ほんまや、どこが割れたんか、わからへん。……お母ちゃん、喜びます。', 'You are right, I cannot see where it broke. ...Mother will be pleased.'), after: l('お母ちゃんは、割ったことを忘れてしまわはったみたいです。うちだけが、どこやったか覚えてます。', 'Mother seems to have forgotten it ever broke. I am the only one who still knows where.') },
      yobi: { taste: 46, bond: 0, line: l('よその欠片……。おばあちゃんの割れたとこは、どこ行ったんやろ。', "A piece from elsewhere... Then where did Grandmother's piece go?"), after: l('お友達が「おしゃれやね」て。うん、おしゃれです。お供えには、別の湯呑みを使てます。', 'A friend called it stylish. It is. For the offering, I use a different cup now.') },
      leave: { taste: 60, bond: 1, line: l('割れたまま……。そやね。急がんでも、ええのかもしれへん。', 'Still broken... Yes. Perhaps there is no need to hurry.'), after: l('欠片は、布に包んで仏壇に置いてます。いつか、自分で継げるようになりたいです。教えてくれはりますか。', 'The pieces are wrapped in cloth on the altar. One day I want to mend it myself. Would you teach me?') },
    },
    other: { taste: 60, bond: 0, line: l('おおきに。大事にします。', 'Thank you. I will take care of it.'), after: l('お茶碗、毎朝使てます。', 'We use the bowl every morning.') },
    secret: l('え……前にも継いである？　この飴色の線……おばあちゃんや。おばあちゃんが、自分で直さはったんや。', 'Mended before? This amber line... That was her. She mended it with her own hands.'),
  },
  soan1: {
    client: 'soan', form: 'tetsubin', seed: 311, name: 0, truth: { origin: 'true', cause: 'time', past: 'glue' }, from: 2, until: 3, days: 2, fee: 2150, place: 'tea',
    open: [l('宗庵と申します。釜座で吹いた鉄瓶ですが、人に貸しましたら、この姿で戻りまして。', 'I am Soan. This kettle was cast in Kamanza. I lent it out, and this is how it came home.'), l('見たままを、直していただければ結構。……見えたものは、のちほど伺いましょう。', 'Mend what you see. ...As for what you have seen, I shall ask you later.')],
    asks: [{ q: l('どなたに貸されました？', 'Who borrowed it?'), a: l('若い弟子です。錆を出したことを、言うてきませんでな。手は加えたようですが。', 'A young pupil, who never told me it had rusted. It seems something was done about it, though.') }, { q: l('仕上げのお好みは？', 'How do you like it finished?'), a: l('光る鉄は、夏には暑苦しい。……と、昔の人は申しました。', 'Shining iron is oppressive in summer. ...So people used to say.') }, { q: l('湯の音は、いかがでした？', 'How did it sound on the boil?'), a: l('松風と申します。松の梢を渡る風。あれを聞かずに飲む茶は、少し寂しい。', 'We call it matsukaze, wind in the pine tops. Tea without it is a little lonely.') }],
    ends: {
      tannin: { taste: 96, bond: 2, line: l('……黒が、奥へ引いた。結構。湯が沸くのが待ち遠しい。', '...The black has drawn inward. Splendid. I can hardly wait for the boil.'), after: l('鉄瓶が、また松風を鳴らしております。例の弟子に茶を点てさせました。湯気の向こうで、泣いておりましたな。', 'The kettle sings again. I had that pupil make the tea. There were tears behind the steam.') },
      oil: { taste: 48, bond: -1, line: l('ほう。よう光っておりますな。……よそさんへの、お土産によろしい。', 'My. How it shines. ...It would make a fine souvenir for someone from out of town.'), after: l('椿油の匂いが、湯に少うし。半年もすれば抜けましょう。待つのも、茶のうちです。', 'A trace of camellia in the water. Half a year and it will fade. Waiting, too, is part of tea.') },
      leave: { taste: 62, bond: 0, line: l('直さぬ、と。……ふむ。弟子に直させよ、ということですかな。', 'You did not mend it. ...Hm. You mean the pupil should?'), after: l('弟子が、錆を落としております。下手ですが、逃げなくなりました。', 'The pupil is scrubbing off the rust. Clumsily. But no longer hiding.') },
    },
    other: { taste: 60, bond: 0, line: l('お世話になりました。', 'I am obliged to you.'), after: l('鉄瓶、使うております。', 'The kettle is in use.') },
    secret: l('黒ペンキ、と見抜かれましたか。……あの弟子、塗って隠しておったのです。黙っていた私も、同じことですな。', 'So you saw the black paint. ...The pupil painted over the rust to hide it. And I, who said nothing, did the same.'),
  },
  mio1: {
    client: 'mio', form: 'shino', seed: 907, name: 1, truth: { origin: 'copy', cause: 'blow', past: 'none' }, from: 3, until: 4, days: 3, fee: 950, place: 'studio',
    open: [l('美大で陶芸やってる、澪いいます。これ、河原町の取り壊しの現場で拾たんです。', 'I am Mio. I do ceramics at the art college. I found this at a demolition site on Kawaramachi.'), l('古い家がどんどんビルになるでしょ。捨てるんやったらください、言うて。破片が一枚、どうしても見つからへんくて。', 'All the old houses are turning into office blocks. I said, if you are throwing it out, let me have it. One piece I could never find.')],
    asks: [{ q: l('足りない所を、どうしたい？', 'What about the missing part?'), a: l('そこなんです。きれいに埋めたら、嘘みたいで。別のもんが入ってもええと思いません？', 'That is the thing. Fill it neatly and it feels like a lie. Could something else go there, do you think?') }, { q: l('値打ちものやと思う？', 'Do you think it is valuable?'), a: l('ぜんぜん。普段使いやと思います。でも、誰かが毎日使てたんですよ。', 'Not at all. Everyday ware, I would guess. But somebody used it every single day.') }, { q: l('誰の家やった？', 'Whose house was it?'), a: l('下駄屋さん。もう越さはって。表札だけ、残ってました。', "A clog maker's. They had already moved. Only the nameplate was left.") }],
    ends: {
      yobi: { taste: 98, bond: 2, line: l('うわあ、よその子が入ってる！　喧嘩してへん。……すごい、町みたい。', 'Oh! A stranger has moved in, and they are not even fighting. ...It is like a town.'), after: l('呼継ぎの茶碗、講評に出しました。先生は「直しは作品か」て。うちは「町は作品ですか」て言い返しました。', 'I put the yobitsugi bowl in for critique. "Is a repair a work?" the professor asked. "Is a town?" I said.') },
      red: { taste: 82, bond: 1, line: l('朱や！　かっこええ。やっぱり線は、見えたほうがええ。', 'Vermilion! So good. A line ought to be seen.'), after: l('朱い線、みんなに真似されてます。学校で、わざとお皿割る子まで出てきて。……それは、ちゃうと思う。', 'Everyone is copying the red line. Someone at school even broke a dish on purpose. ...I do not think that is it.') },
      gold: { taste: 66, bond: 1, line: l('金……ええんかな、普段使いやったのに。急に偉なったみたい。', 'Gold... Is it all right? It was only everyday ware. It looks suddenly important.'), after: l('金継ぎの茶碗、下宿のおばちゃんが棚に飾ってしまいました。使わせてもらえません。', 'My landlady put the bowl up on a shelf. I am not allowed to use it.') },
      tomo: { taste: 40, bond: -1, line: l('……きれいやけど、あそこが無くなったことまで、消えてしもた。', '...It is neat, but now even the fact that something was lost is gone.'), after: l('きれいな茶碗です。どこで拾たか、言わなわからへん。それがちょっと、いやで。', 'It is a nice bowl. Nobody knows where it came from unless I tell them. I do not quite like that.') },
      leave: { taste: 55, bond: 0, line: l('やっぱり、揃わへんと無理かぁ。もうちょっと探してみます。', 'So it cannot be done without the piece. I will keep looking.'), after: l('現場、もう更地でした。欠片は、土の下です。', 'The site is bare ground now. The piece is somewhere under it.') },
    },
    other: { taste: 64, bond: 1, line: l('おおきに！　これで毎日お茶飲みます。', 'Thanks! I will drink from it every day.'), after: l('あの茶碗で、毎日番茶を飲んでます。', 'I drink bancha from it daily.') },
    secret: l('えっ、写しやって一目で？　……よかった。値打ちもんやったら、使えへんとこやった。', 'You could tell it was a later copy? ...Good. If it were precious, I could never have used it.'),
  },
  okami1: {
    client: 'okami', form: 'kenzan', seed: 128, name: 0, truth: { origin: 'true', cause: 'blow', past: 'urushi' }, from: 4, until: 5, days: 2, fee: 2450, place: 'inn',
    open: [l('祇園で旅館をしております、千鶴と申します。先代からの銹絵のお皿が、このとおりで。', "I am Chizuru. I keep an inn in Gion. This rust-painted dish has been with us since my mother-in-law's day."), l('秋にはオリンピックで、外国のお客様もようけ来はりますやろ。お客様が、お気を遣わはらへんように、しとおくれやす。', 'With the Olympics this autumn we shall have so many guests from abroad. Do see that none of them need feel awkward.')],
    asks: [{ q: l('気を遣う、というと？', 'Awkward in what way?'), a: l('割れたお皿をお出しして、「大事なもんやろうに」て思わはったら、お料理の味がせえしませんやろ。', 'If a guest sees it was broken and thinks, "this must be precious", they will not taste the food, will they?') }, { q: l('金で継ぐと、華やかですよ。', 'Gold would look splendid.'), a: l('まあ、よろしおすなあ。……お皿が主役にならはりますなあ。', 'Oh, how nice that would be. ...The dish would quite become the star.') }, { q: l('先代は、どう使われました？', 'How did your mother-in-law use it?'), a: l('鱧の落としを、三切れだけ。余白がご馳走や、いうのが口癖で。', 'Three slices of pike conger, no more. "The empty space is the feast," she used to say.') }],
    ends: {
      tomo: { taste: 98, bond: 2, line: l('……まあ。どこをどうしはったんか、うちにもわかりまへん。おおきに。', '...My. Even I cannot tell what you did, or where. Thank you.'), after: l('あのお皿で、鱧をお出ししました。どなたも、お皿のことは何も言わはりません。それが、いちばんどす。', 'We served pike conger on it. Not one guest mentioned the dish. That is the best there is.') },
      silver: { taste: 74, bond: 1, line: l('銀どすか。日ぃが経ったら、馴染んでくれますやろ。', 'Silver. With time it will settle in, I am sure.'), after: l('銀の筋が、器の景色になってまいりました。先代やったら、何て言わはりますやろ。', 'The silver has become part of the scenery. I wonder what my mother-in-law would say.') },
      gold: { taste: 42, bond: -1, line: l('まあ、えらい立派にならはって。よそ行きどすなあ。', 'My, how grand it has become. Dressed to go out, is it not?'), after: l('立派なお皿どすさかい、床の間に飾らせてもろてます。お料理は、別のお皿で。', 'Such a grand dish belongs in the alcove. The food goes on another one.') },
      red: { taste: 38, bond: -1, line: l('朱が、よう目立って。……お若いお仕事どすなあ。', 'The red does stand out. ...Such youthful work.'), after: l('朱い線の分だけ、鱧が小そう見えますのん。気ぃのせいどすやろか。', 'Next to that red line the fish looks smaller. Perhaps I imagine it.') },
      yobi: { taste: 30, bond: -1, line: l('よそさんのお皿が、混じってはる。……にぎやかで、よろしおすなあ。', "A piece of someone else's dish has joined in. ...How lively."), after: l('お客様がみなさん、お皿の話をしはります。……板場が、すねております。', 'Every guest talks about the dish. ...The kitchen is sulking.') },
      leave: { taste: 40, bond: 0, line: l('そうどすか。ほな、しもときます。長いこと、よう働いてくれました。', 'I see. Then I shall put it away. It has worked hard for us, for a long time.'), after: l('お皿は、蔵で休んでもろてます。', 'The dish is resting in the storehouse.') },
    },
    other: { taste: 55, bond: 0, line: l('おおきに、お世話さんどした。', 'Thank you for your trouble.'), after: l('お皿、使わせてもろてます。', 'The dish is in use.') },
    secret: l('前にも漆で継いで……？　先代や。割らはったん、黙ってはったんやわ。うちに、よう言わんかったんやなあ。', 'It had been mended before? ...Then she broke it once herself, and never could bring herself to tell me.'),
  },
  byobu: {
    client: 'matsui', form: 'byobu', seed: 1864, name: 0, truth: { origin: 'true', cause: 'fire', past: 'urushi' }, from: 5, until: 8, days: 7, fee: 10100, place: 'parlour', needs: { rep: 8 },
    open: [l('新町の、松居と申します。白生地の問屋でございます。……ご紹介がありましたので、お寄りしました。', 'Matsui, of Shinmachi. We deal in white silk. ...You were recommended to us.'), l('（当主・徳次郎）宵山に飾る祭礼図でしてな。右の端に、焦げがある。今年はよそからも仰山見に来はる。金を置いて、きれいに隠してもらいたい。', '(Tokujiro, head of the house) This is the festival screen we show on Yoiyama. There are scorch marks on the right. Crowds will come this year. Lay gold over them. Hide them well.'), l('（隠居・ふさ）……隠したら、あきまへん。', '(Fusa, his mother) ...They must not be hidden.')],
    asks: [{ q: l('ふささん、なぜ隠したらあかんのです？', 'Fusa-san, why must they not be hidden?'), a: l('うちが嫁に来た年、姑さんに言われましたんや。「この焦げは、家の年や」て。それきり、何も言わはりませなんだ。', 'The year I married in, my mother-in-law told me, "These burns are the age of this house." She never said another word about it.') }, { q: l('徳次郎さん、なぜ今年は？', 'Tokujiro-san, why this year?'), a: l('……来年は、この家にはおらんかもしれませんのや。ビルにする話が来てましてな。最後くらい、一番ええ姿で。', '...Next year we may not be in this house. There is talk of an office block. If it is the last time, let it look its best.') }, { q: l('描かれているのは、いつの祭です？', 'Which year of the festival is it?'), a: l('（ふさ）さあ……。ただな、右の端の山だけは、うち、いっぺんも見たことがおへん。', '(Fusa) Who can say... Only, that float at the right end: I have never seen it. Not once.') }],
    ends: {
      leaf: { taste: 82, bond: 1, line: l('（徳次郎）……見事や。焦げなんぞ、初めから無かったようや。（ふさ）……ほんまに、きれいになって。', '(Tokujiro) ...Superb. As if there had never been a burn. (Fusa) ...So very clean now.'), after: l('', '') },
      scar: { taste: 82, bond: 1, line: l('（ふさ）……おおきに。（徳次郎）……お袋がそう言うなら。しかし、笑われますやろな。', '(Fusa) ...Thank you. (Tokujiro) ...If Mother says so. But people will laugh.'), after: l('', '') },
      toned: { taste: 90, bond: 2, line: l('（徳次郎）離れて見たら、わからん。（ふさ）寄って見たら、わかる。……よう考えはったなあ。', '(Tokujiro) From a distance you cannot tell. (Fusa) Come close, and you can. ...You thought hard about this.'), after: l('', '') },
      leave: { taste: 40, bond: -1, line: l('（徳次郎）……そうですか。今年は、出さんとこか。', '(Tokujiro) ...I see. Then perhaps we will not show it this year.'), after: l('', '') },
    },
    other: { taste: 60, bond: 0, line: l('お世話さまでした。', 'Thank you for your work.'), after: l('', '') },
    secret: l('破れの奥の下張りに、日付がありました。元治元年、七月。……百年前の、大火の年や。', 'The paper beneath the tear bears a date: Genji 1, seventh month. ...The year of the great fire, a hundred years ago.'),
  },
  osumi2: {
    client: 'osumi', form: 'wan', seed: 655, name: 0, truth: { origin: 'copy', cause: 'time', past: 'none' }, from: 6, until: 7, days: 3, fee: 1100, place: 'kitchen', needs: { done: 'osumi1' },
    open: [l('こんにちは。……あの、うちのお店、秋で閉めることになって。', 'Hello. ...Our shop, it is going to close this autumn.'), l('大きい工場のお豆腐が、うちの半分の値ぇで。このお椀、お祭の日にお揚げさんの炊いたん入れてたんです。どう直したらええんか、うちもわからへん。', 'The big factories sell tofu at half our price. We used to serve simmered tofu in this bowl on festival days. I do not even know how I want it mended.')],
    asks: [{ q: l('まだ、使いますか？', 'Will you go on using it?'), a: l('……使いたい。飾るお椀やないもん。', '...I want to. It was never a bowl for show.') }, { q: l('売ることも考えている？', 'Are you thinking of selling it?'), a: l('お父ちゃんが、ちょっとでも足しになるかて。でも、値打ちなんかないですよね。', 'Father wondered if it might bring in a little. But it cannot be worth anything, can it?') }, { q: l('お店のあとは？', 'And after the shop?'), a: l('うち、錦の漬物屋さんに声かけてもろてて。まだ誰にも言うてへんのやけど。', 'A pickle shop in Nishiki has asked for me. I have not told anyone yet.') }],
    ends: {
      red: { taste: 96, bond: 2, line: l('朱で、朱を直さはったん？　……元のまんまや。明日から、また使えます。', 'You mended red with red? ...It is just as it was. We can use it from tomorrow.'), after: l('十六日に、お揚げさん炊きます。お店、最後の宵山やから。このお椀で、いっぱい出します。', 'I will simmer tofu on the sixteenth. It is our last Yoiyama. I will serve it in this bowl, over and over.') },
      gold: { taste: 60, bond: 0, line: l('金の波や。……きれいすぎて、お揚げさん入れるの、もったいないな。', 'Golden waves. ...Too pretty for simmered tofu.'), after: l('お父ちゃんが、道具屋さんに見せに行きました。ええ値ぇ、付いたそうです。……うん。よかったです。', 'Father took it to a dealer. It fetched a good price. ...Yes. I am glad.') },
      silver: { taste: 70, bond: 1, line: l('銀の水や。涼しいな。お祭の日だけ、出そかな。', 'Silver water. How cool it looks. Perhaps just for festival days.'), after: l('銀のお椀、お祭の日だけ使うことにしました。どこへ行っても、お祭はありますもんね。', 'We decided to use it only on festival days. Wherever we go, there will be festivals.') },
      leave: { taste: 58, bond: 1, line: l('このままで、ええ？　……そっか。減ったんも、うちの味か。', 'As it is? ...I see. Even the worn parts taste of home.'), after: l('磨り減ったお椀に、磨り減ったお父ちゃんが、お茶漬け入れてます。', 'My worn-out father is eating tea on rice from the worn-out bowl.') },
    },
    other: { taste: 60, bond: 0, line: l('おおきに。', 'Thank you.'), after: l('お椀、使てます。', 'We use the bowl.') },
    secret: l('古いもんやない、て……うん、知ってました。はっきり言うてくれはって、おおきに。これで、よう売らんとすみます。', 'Not an old piece... Yes, I knew. Thank you for saying so plainly. Now I need not sell it.'),
  },
  soan2: {
    client: 'soan', form: 'ninsei', seed: 733, name: 0, truth: { origin: 'fake', cause: 'blow', past: 'glue' }, from: 7, until: 8, days: 2, fee: 3450, place: 'tea', needs: { done: 'soan1' },
    open: [l('色絵の茶碗です。底に「仁清」の印。……人から、譲られましてな。', 'A bowl in overglaze enamels. The base bears the seal of Ninsei. ...It was passed on to me.'), l('さて。どう見はります。どう直しはります。', 'Well. What do you see? And how will you mend it?')],
    asks: [{ q: l('どなたから譲られました？', 'Who passed it on to you?'), a: l('昔の友です。暮らしに困って、置いていきました。「仁清や」と、最後まで言い張って。', 'An old friend, in hard times. He insisted to the last that it was a Ninsei.') }, { q: l('ご自分では、どう見立てを？', 'And what is your own reading?'), a: l('それを申しては、試すことになりませんでしょう。', 'If I told you that, it would hardly be a test.') }, { q: l('この茶碗で、茶を点てましたか。', 'Have you made tea in it?'), a: l('毎年、その友の命日に。……今年は、手が滑りました。', 'Every year, on the day he died. ...This year my hand slipped.') }],
    ends: {
      leave: { taste: 90, bond: 2, line: l('直さず、返す。……そうですか。贋物に、手は貸さぬと。よう言うてくださった。', 'You return it unmended. ...So you will not lend your hand to a forgery. Well said.'), after: l('割れた茶碗は、割れたまま供えました。友も、もう嘘をつかんですみますやろ。', 'I offered the bowl broken, as it was. Now my friend need not go on lying.') },
      tomo: { taste: 44, bond: -1, line: l('傷が消えて、いよいよ仁清らしい。……お上手ですな。', 'With its wound gone, it looks more like a Ninsei than ever. ...How skilled you are.'), after: l('欲しいという方がおられましたが、断りました。きれいすぎて、怖うなりましてな。', 'Someone wished to buy it. I refused. It had grown so perfect that it frightened me.') },
      gold: { taste: 72, bond: 1, line: l('贋物に、本金を。……ふふ。友が聞いたら、腰を抜かしますな。', 'Real gold on a false bowl. ...Ha. My friend would have fallen over.'), after: l('本物は、金の線だけ。それでも、この茶碗で飲む茶は、あの男の味がいたします。', 'Only the golden line is real. And yet tea from this bowl tastes of him.') },
      silver: { taste: 78, bond: 1, line: l('銀は、いずれ曇る。……嘘も、曇るくらいが、ちょうどよろしい。', 'Silver will cloud in time. ...A lie, too, is best a little clouded.'), after: l('銀が曇ってまいりました。命日には、これで。', 'The silver is clouding. This one, for his day.') },
      red: { taste: 66, bond: 0, line: l('朱で留めた。隠さず、飾らず。', 'Held with vermilion. Neither hidden nor adorned.'), after: l('命日に、朱い線の茶碗で一服。', 'On his day, one bowl of tea across the red line.') },
      yobi: { taste: 70, bond: 1, line: l('よその欠片を入れて、これでもう仁清とは言えませんな。……救われました。', 'With a stranger in it, no one can call it Ninsei now. ...That is a relief.'), after: l('もう、誰も騙せぬ茶碗です。気楽に使うております。', 'A bowl that can no longer deceive anyone. I use it freely.') },
    },
    other: { taste: 60, bond: 0, line: l('結構です。', 'It will do.'), after: l('使うております。', 'It is in use.') },
    secret: l('……お見事。私も、三十年前から存じておりました。贋物だと言うてくださる方を、待っておったのかもしれません。', '...Well read. I have known for thirty years. Perhaps I was waiting for someone to say it aloud.'),
  },
  kura1: {
    client: 'kuramochi', form: 'kodo', seed: 519, name: 1, truth: { origin: 'copy', cause: 'time', past: 'none' }, from: 8, until: 9, days: 2, fee: 6500, place: 'shop',
    open: [l('寺町の蔵持や。市で会うたな。今日は客として来た。', "Kuramochi, of Teramachi. We met at the fair. Today I'm a customer."), l('この花入、もうちょっと古う見えたら、ええ値になる。茶汁で黒う沈めてくれるだけでええ。修理代は、いつもの倍出す。……あとは、わしが売る。', 'Make this vase look a bit older and it will fetch a price. Just sink it dark with tannin. Double the usual fee. ...The selling is my affair.')],
    asks: [{ q: l('誰に売るんです？', 'Who will you sell it to?'), a: l('外人さんや。喜んで買うてくれはる。誰も困らへん。', 'A foreigner. Happy to buy. Nobody gets hurt.') }, { q: l('なぜ、うちに頼むんです？', 'Why bring it to me?'), a: l('腕がええからや。……下手がやったら、ばれるやろ。', 'Because you are good. ...A clumsy hand would give it away.') }, { q: l('商売は、苦しいんですか。', 'Is business hard?'), a: l('……団地の床の間には、花入は置けへん。床の間が、ないんやからな。', '...You cannot put a vase in the alcove of a new flat. There is no alcove.') }],
    ends: {
      tannin: { taste: 90, bond: 1, line: l('ええ仕事や。二百年は経って見える。……ほな、これで共犯やな。', 'Good work. Looks two hundred years old. ...So now we are in it together.'), after: l('あの花入、港へ行ったで。ええ値やった。……夢見が悪いんは、年のせいやろか。', 'That vase has gone to the port. A good price. ...I sleep badly. Must be my age.') },
      oil: { taste: 58, bond: 1, line: l('……油で、きれいにしただけか。若い品は、若いまま売れ、いうことやな。', '...Just cleaned and oiled. Sell a young piece as young, you mean.'), after: l('「新しいけど、ええ形でっせ」言うたら、近所の先生が買うてくれた。値は、三分の一。……よう眠れるわ。', '"It is new, but the shape is good," I said, and a teacher down the road bought it. A third of the price. ...I sleep fine.') },
      leave: { taste: 40, bond: 0, line: l('……断られるとは思てた。思てたけどな。', '...I thought you would refuse. I did think so.'), after: l('あの花入、店の隅に置いて、花を挿してる。売り物やのうて。', 'That vase is in the corner of my shop with a flower in it. Not for sale.') },
    },
    other: { taste: 50, bond: 0, line: l('ま、ええわ。', 'Well, fine.'), after: l('花入、まだ店にあるで。', 'The vase is still in my shop.') },
    secret: l('写しやと、とうに見抜いとったんか。……わしも昔は、偽物を見たら腹が立ったもんや。', 'So you knew it was a copy. ...There was a time when a fake would have made me angry too.'),
  },
  mio2: {
    client: 'mio', form: 'bizen', seed: 288, name: 1, truth: { origin: 'copy', cause: 'fire', past: 'glue' }, from: 9, until: 10, days: 2, fee: 650, place: 'studio', needs: { done: 'mio1' },
    open: [l('これ、うちが焼いたんです。窯の中で割れてしもて。', 'I fired this one myself. It broke in the kiln.'), l('あの茶碗見てから、自分でも直したなって。接着剤でくっつけたら……えらいことに。先生、直してください。', 'After seeing that bowl I wanted to mend something too. I used glue and... well, look at it. Please, fix it.')],
    asks: [{ q: l('なぜ、自分で直したかった？', 'Why did you want to mend it yourself?'), a: l('割れるんが、怖うなくなるかなって。', 'I thought I might stop being afraid of things breaking.') }, { q: l('先生と呼ばなくていい。', 'You need not call me sensei.'), a: l('ほな、師匠。……あかん？', 'Then, master. ...No?') }, { q: l('捨てようとは、思わなかった？', 'Did you think of throwing it out?'), a: l('昔やったら、捨ててました。', 'I would have, before.') }],
    ends: {
      leave: { taste: 98, bond: 2, line: l('「自分で直し」……？　……はい。接着剤、剥がすとこから、やります。', '"Mend it yourself"...? ...Yes. I will start by getting the glue off.'), after: l('三回失敗して、四回目で継げました。線、ぐにゃぐにゃです。見せに行っていいですか。', 'Failed three times, and the fourth one held. The line is all wobbly. May I come and show you?') },
      red: { taste: 84, bond: 1, line: l('朱の線……。どうやったら、こんなに息の長い線が引けるんやろ。', 'A red line... How do you draw one that goes on breathing so long?'), after: l('線をずっと見てます。筆の始まりが、どこかわからへん。毎晩、紙に描いて練習してます。', 'I keep looking at the line. I cannot find where the brush began. I practise on paper every night.') },
      gold: { taste: 70, bond: 1, line: l('学生の壺に、金……。出世払いで、お願いします。', "Gold, on a student's pot... I will pay you when I am famous."), after: l('壺、学園祭に出しました。割れたから出せたんやと思う。', 'I showed the pot at the college festival. I could only show it because it broke.') },
      yobi: { taste: 76, bond: 1, line: l('よその欠片と、うちの土。仲ようしてる。', 'A stranger and my own clay, getting along.'), after: l('呼継ぎに入ってた欠片、誰のかなって考えてます。', 'I keep wondering whose piece that was.') },
    },
    other: { taste: 66, bond: 1, line: l('ありがとうございます。', 'Thank you.'), after: l('壺に、笹を活けました。', 'I put bamboo grass in the pot.') },
    secret: l('窯の火で割れたって、わかるんですか。……温度、上げすぎたんです。先生には「落とした」て言うてました。', 'You can tell it was the kiln? ...I fired it too hot. I told my professor I dropped it.'),
  },
  okami2: {
    client: 'okami', form: 'sansui', seed: 404, name: 0, truth: { origin: 'true', cause: 'time', past: 'glue' }, from: 10, until: 10, days: 1, fee: 3750, place: 'inn', needs: { done: 'okami1' },
    open: [l('急なことで、すんまへん。明日の宵山のお客様に、このお軸をお掛けしたいんどす。', 'Forgive me for the short notice. I would like to hang this for our guests tomorrow, on Yoiyama.'), l('雨の山水で。……お祭の晩は、賑やかなんは表だけで、よろしおすさかい。', 'A landscape in rain. ...On a festival night, the noise can stay out in the street.')],
    asks: [{ q: l('どんなお客様です？', 'Who are the guests?'), a: l('昔からのご夫婦連れで。去年まで、お二人どした。', 'A couple who have come for years. Until last year, the two of them.') }, { q: l('軸先のお好みは？', 'And the roller knobs?'), a: l('目に立たんのが、よろし。', 'Whatever does not catch the eye.') }, { q: l('このテープは？', 'And this tape?'), a: l('……板場の若い子が、親切で。叱れしませんでしたわ。', '...A boy from the kitchen, being kind. I could not scold him.') }],
    ends: {
      ebony: { taste: 95, bond: 2, line: l('雨の匂いが、してまいりました。……おおきに。', 'I can smell the rain. ...Thank you.'), after: l('お一人のお客様が、長いこと、お軸の前に座ってはりました。', 'The guest who came alone sat before the scroll for a long while.') },
      bone: { taste: 80, bond: 1, line: l('白が、涼しおすなあ。', 'The white is so cool.'), after: l('お客様が「雨やのに、明るい」て、言うてはりました。', '"It is raining, and yet bright," our guest said.') },
      vermilion: { taste: 44, bond: 0, line: l('まあ、お祭らしい。……あちらさんの、お部屋に掛けまひょか。', 'My, how festive. ...Perhaps in the other room.'), after: l('朱の軸先は、帳場でよう働いてくれてます。', 'The red knobs are doing good work at our front desk.') },
      leave: { taste: 40, bond: 0, line: l('さようどすか。ほな、花だけにしときます。', 'I see. Then only flowers.'), after: l('花だけのお床も、よろしおした。', 'The alcove with only flowers was lovely too.') },
    },
    other: { taste: 60, bond: 0, line: l('おおきに。', 'Thank you.'), after: l('お軸、掛けさせてもろてます。', 'The scroll is hanging.') },
    secret: l('巻いたままにしすぎた、て……。そうどす。主人が亡うなってから、よう掛けんかったんどす。', 'Rolled up too long... Yes. After my husband died, I could not bring myself to hang it.'),
  },
};
export const CASE_IDS = Object.keys(CASES) as CaseId[];
export const endOf = (c: CaseId, w: Way) => CASES[c].ends[w] ?? CASES[c].other;

/** 松居家へ、店を引き合わせてくれた人 */
export const INTRO: Partial<Record<ClientId, L>> = {
  osumi: l('豆腐屋の娘はんが、毎朝お豆腐と一緒に、おたくの話を置いていきますのや。', 'The girl from the tofu shop leaves us a story about you every morning, along with the tofu.'),
  soan: l('宗庵先生が、「あの店は、よう見る」と。あの方が人を褒めはるのは、珍しい。', 'Master Soan said, "That shop knows how to look." He rarely praises anyone.'),
  okami: l('千鶴さんのご紹介です。あの人の紹介やったら、間違いない。', 'Chizuru sent us. If she says so, there is no mistake.'),
  mio: l('うちの孫が、学校の友達から聞いてきましてな。「割れたもんの味方がいてる」と。', 'My grandchild heard from a friend at college: "There is someone on the side of broken things."'),
};

/* ---- 宵山の夜 ---- */
export type Scene = 'street' | 'hoko' | 'screen' | 'letter' | 'shop';
export interface Page { scene: Scene; who?: ClientId; text: L }
const NIGHT = {
  open: l('日が落ちて、駒形提灯に灯が入った。鉾の上から、コンチキチンが降ってくる。旧家は格子を外し、通りから座敷が丸ごと見える。', 'The sun is down and the lanterns are lit. Kon-chiki-chin falls from the floats. The old houses have taken off their lattices, and from the street you see straight into the parlours.'),
  hoko: l('近くで見上げる。柱も筋交いも、荒縄だけで締めてある。その上に、織物と金具と漆。ここにも、直しながら伝えてきた手がある。', 'Up close, posts and braces are bound with nothing but straw rope. Above them hang weavings, gilt and lacquer. Here too are hands that mended, and passed it on.'),
  none: l('松居の家の前は、格子が閉まったままだった。中で、誰かが灯りを消した。', "The lattice of the Matsui house was still shut. Inside, someone put out a light."),
  away: l('新町の家々に屏風が並ぶ。どれも、この店の知らない屏風だった。いつか、紹介してもらえる店になろう。', 'Screens stand in house after house along Shinmachi. None of them are known to you. One day, become a shop that people introduce.'),
  under: l('下張りの紙には、こうあった。「七月十九日、町内残らず焼け申し候。屏風のみ、濡れ布団にて守り候。右端の山、焼け落ち候。いつか戻り候折、これを手本にいたすべく候。」', 'The paper beneath read: "On the nineteenth of the seventh month our whole block burned. Only this screen we saved, under wet quilts. The float at the right was lost. Should it ever return, let this be its pattern."'),
  blind: l('破れの奥には、字の書かれた紙が透けていた。何と書いてあったのか、確かめないまま、裏を閉じてしまった。', 'There had been writing on the paper deep in the tear. You closed the back without ever finding out what it said.'),
};
const SCREEN: Partial<Record<Way, readonly [L, L]>> = {
  leaf: [l('松居の座敷で、屏風が金に光っている。人が足を止め、ため息をつく。徳次郎は、一人ずつに頭を下げていた。', 'In the Matsui parlour the screen blazes with gold. People stop and sigh. Tokujiro bows to every one of them.'), l('（ふさ）きれいやなあ、て、みんな言うてくれはる。……うちだけが、知ってたらええことどすな。あの下に、百年前の晩があるて。', '(Fusa) Everyone says how lovely it is. ...It is enough that I know. That under the gold there is a night, a hundred years old.')],
  scar: [l('松居の座敷の屏風には、焦げがそのまま残っている。子どもが指をさした。「なんで焼けてるん？」', 'On the Matsui screen the scorches are still there. A child points. "Why is it burnt?"'), l('（徳次郎）……これはな、百年前の火事や。それでも、焼け残ったんや。……その子に話してるうちに、わし、ビルの判子、よう押さんようになってしもた。', '(Tokujiro) ...This is from the fire, a hundred years ago. But it came through. ...While I was telling that child, I found I could no longer put my seal to the office block.')],
  toned: [l('松居の屏風は、通りからはただ美しい。縁側まで寄った人だけが、箔の下の焦げに気づいて、黙る。', 'From the street the Matsui screen is simply beautiful. Only those who come up to the veranda notice the scorch beneath the leaf, and fall silent.'), l('（徳次郎）表には見せて、寄った人には話す。……家も、そういう残し方があるかもしれまへんな。表だけ残して、中を貸すとか。（ふさ）あんた、ええこと言うやないの。', '(Tokujiro) Show it to the street, and tell those who come close. ...Perhaps a house can be kept that way too. Keep the front, let out the rooms. (Fusa) Now that is a sensible thing to say.')],
};
const CALL: Partial<Record<ClientId, L>> = {
  osumi: l('お揚げさん、炊けました！　お店の前で、みんなに出してるんです。先生も、早よ来てください。', 'The tofu is ready! We are serving everyone in front of the shop. Come quickly.'),
  soan: l('ふらりと寄りました。……鉾の松の音が、よう聞こえますな、この店は。', 'I happened to be passing. ...One hears the pines on the floats so well from this shop.'),
  okami: l('お客様を、おひとりお連れしましてん。「直した人に会いたい」言わはって。', 'I have brought a guest. She said she wished to meet the one who mended it.'),
  mio: l('師匠！　夏休み、ここで働かせてください。お給料は、割れたお茶碗でええです。', 'Master! Let me work here over the summer. You can pay me in broken bowls.'),
  kuramochi: l('……ええ晩やな。売り物の話は、なしや。一杯だけ、付き合え。', '...Fine night. No business. Just have one drink with me.'),
};
const CLOSE = [
  l('灯りを落とすと、囃子だけが残った。蔵の戸は、まだ少し重い。それでも、明日もまた、誰かが割れたものを抱えて来る。', 'With the lamp out, only the hayashi is left. The storehouse door is still heavy. Even so, tomorrow someone will come again, carrying something broken.'),
  l('灯りを落とすと、囃子だけが残った。この町で、店の名を呼んでくれる人が増えた。七月が、ゆっくり終わっていく。', 'With the lamp out, only the hayashi is left. More people in this town now know the shop by name. July draws slowly to its end.'),
  l('灯りを落とす手を、少し待った。表で、知っている声がいくつも笑っている。割れたものが、人を連れてきた。蔵の戸は、開けたままにしておこう。', 'You wait a little before putting out the lamp. Outside, voices you know are laughing. Broken things brought these people here. Tonight, leave the storehouse door open.'),
];
/** 宵山の夜を、ここまでの縁と直し方から組み立てる */
export function yoiyama(s: { bond: Partial<Record<ClientId, number>>; keeps: { story: CaseId; way: Way }[]; under: boolean }): Page[] {
  const p: Page[] = [{ scene: 'street', text: NIGHT.open }, { scene: 'hoko', text: NIGHT.hoko }], b = s.keeps.find((k) => k.story === 'byobu'), pair = b && SCREEN[b.way];
  if (pair) p.push({ scene: 'screen', text: pair[0] }, { scene: 'letter', text: s.under ? NIGHT.under : NIGHT.blind }, { scene: 'screen', who: 'matsui', text: pair[1] });
  else p.push({ scene: 'street', text: b ? NIGHT.none : NIGHT.away });
  const near = (Object.keys(CALL) as ClientId[]).filter((c) => (s.bond[c] ?? 0) >= 2); near.forEach((who) => p.push({ scene: 'shop', who, text: CALL[who]! }));
  p.push({ scene: 'shop', text: CLOSE[near.length >= 3 ? 2 : near.length ? 1 : 0]! });
  return p;
}
