/**
 * 見立て。素性・壊れたわけ・前の人の手を、品に残った跡から読む。
 * 手がかりの文は「見えたもの・応えたこと」だけを書く。何を意味するかは、遊ぶ人が決める。
 */
import type { Cause, Kind, L, Origin, Past, Relic, Row, Truth } from './types';

const l = (ja: string, en: string): L => ({ ja, en });
export const ROWS: readonly Row[] = ['origin', 'cause', 'past'];
export const ROW_NAME: Record<Row, L> = { origin: l('素性', 'Origin'), cause: l('壊れたわけ', 'How it broke'), past: l('前の人の手', 'Earlier hands') };
export const READS: { origin: readonly Origin[]; cause: readonly Cause[]; past: readonly Past[] } = { origin: ['true', 'copy', 'fake'], cause: ['blow', 'fire', 'time'], past: ['none', 'urushi', 'glue'] };

type Names = Record<Origin | Cause | Past, L>;
const COMMON = { true: l('時代の品', 'Of its time'), copy: l('後の写し', 'A later copy'), fake: l('古う見せた偽物', 'Aged to deceive') };
export const READ_NAME: Record<Kind, Names> = {
  ceramic: { ...COMMON, blow: l('落とした・当てた', 'Dropped or struck'), fire: l('火をかぶった', 'Through a fire'), time: l('古い入が広がった', 'An old crack grew'), none: l('誰も直していない', 'Never mended'), urushi: l('漆で継いである', 'Mended with urushi'), glue: l('膠や接着剤で付けてある', 'Stuck with glue') },
  scroll: { ...COMMON, blow: l('引っかけて裂いた', 'Caught and torn'), fire: l('煙と熱にあたった', 'Smoke and heat'), time: l('巻いた癖で折れた', 'Cracked from rolling'), none: l('仕立てたまま', 'As first mounted'), urushi: l('古い裏打ちがある', 'Backed once before'), glue: l('セロハンテープで留めてある', 'Held with cellophane tape') },
  lacquer: { ...COMMON, blow: l('落とした・当てた', 'Dropped or struck'), fire: l('熱いものを載せた', 'Something hot set on it'), time: l('乾いて痩せた', 'Dried and shrank'), none: l('塗ったまま', 'As first lacquered'), urushi: l('漆で塗り直してある', 'Re-lacquered'), glue: l('ニスが塗ってある', 'Varnished over') },
  metal: { ...COMMON, blow: l('落とした・当てた', 'Dropped or struck'), fire: l('空焚きした', 'Boiled dry'), time: l('水を残して錆びた', 'Left wet, and rusted'), none: l('鋳たまま', 'As first cast'), urushi: l('漆を焼き付けてある', 'Urushi baked on'), glue: l('黒いペンキが塗ってある', 'Painted black') },
  screen: { ...COMMON, blow: l('倒して裂いた', 'Toppled and torn'), fire: l('火の粉をかぶった', 'Showered with sparks'), time: l('湿気で浮いた', 'Lifted by damp'), none: l('仕立てたまま', 'As first made'), urushi: l('張り替えてある', 'Re-papered once'), glue: l('紙を貼って隠してある', 'Patched to hide it') },
};
/**
 * 証拠は、どれも一つでは決まらない。三つの読みのうち「これだけは違う」と言えるだけ。
 * 目で見た跡と、手や耳や水で試したことを突き合わせると、一つに絞れる。
 * 並びは READS の順で、[それだけは違う読み] を引く。
 */
type Three = readonly [L, L, L];
interface Proof { /** ルーペで見える跡 */ eye: Three; /** 試したときの応え */ test: Three; /** 試し方 */ how: L; /** 帳面の「心得」。跡と読みを結ぶ手がかり */ lore: L }
const TRUE_LORE = l('古びた品は、手の触れた所だけが古い。写しは若いまま、若さを隠さない。若いのに古びて見えるなら、誰かが古びさせた。', 'A piece of its time is worn only where hands have been. A copy is young and does not hide it. If it is young yet looks old, someone made it look so.');
export const PROOF: Record<Kind, Record<Row, Proof>> = {
  ceramic: {
    origin: {
      eye: [l('高台の隅に、篦の跡がまだ立っている。土の色も若い。', 'In the corner of the foot the trimming marks still stand sharp. The clay looks young.'), l('高台の縁が丸う減って、溝の奥が黒う沈んでいる。', 'The foot rim is worn round, and the grooves have sunk to black.'), l('溝を覗いても、塗った色や、わざと擦った筋は見当たらない。', 'Nothing in the grooves looks painted on, and nothing has been scuffed on purpose.')],
      test: [l('持つと、湿った重さがある。土が、まだ枯れていない。', 'There is a damp weight to it. The clay has not dried out with age.'), l('掌に、長う使うた品の丸みが当たる。引っかかる所がない。', 'It sits in the palm with the roundness of long use. Nothing catches.'), l('濡らした指で高台を撫でても、指に色は移らない。', 'A wet finger along the foot comes away clean.')],
      how: l('手に取る', 'Take It in Hand'), lore: TRUE_LORE,
    },
    cause: {
      eye: [l('割れの端が、茶色う染みている。割れた口の土の色が、もとと違う。', 'The crack edges are stained brown. The broken clay is not its own colour any more.'), l('割れ口の土は、もとの色のまま。煤も、釉の泡もない。', 'The broken clay keeps its own colour. No soot, no blisters in the glaze.'), l('割れのそばの釉が、粉になって飛んでいる。一度に割れた口や。', 'Glaze beside the break has gone to powder. It went all at once.')],
      test: [l('弾くと、音がすぐに止む。土の奥まで、傷みが回っている。', 'Tapped, the sound dies at once. The damage runs deep in the clay.'), l('弾くと、高う澄んだ音。土は締まったまま。', 'Tapped, it gives a high clear note. The clay is still tight.'), l('弾くと、割れの所で音がぴたりと切れる。古い入のような濁りは混じらない。', 'Tapped, the note is cut clean at the break, without the blur of an old hairline.')],
      how: l('指で弾く', 'Tap It'), lore: l('一度に割れたか、じわじわ伸びたか。熱を浴びたか、浴びていないか。落とした品は一度に割れて、土は元の色。火に遭うた品は一度に割れて、土まで変わる。古い入は、熱を知らんまま染みていく。', 'Did it go all at once, or creep? Did it meet heat, or not? A dropped piece goes at once and its clay keeps its colour. Fire goes at once and changes the clay. An old crack never knew heat; it only stains.'),
    },
    past: {
      eye: [l('割れ口に、何か薄いもんが一枚、乗っている。', 'Something thin lies over the broken edge.'), l('割れ口の縁を、研いだ跡はない。飴色の筋も見えない。', 'The edge was never polished down. No amber line shows.'), l('黄ばんだ膜や、糸を引いたような跡は見えない。', 'No yellowed skin, nothing that looks pulled into threads.')],
      test: [l('水を落としても、すぐには吸わない。土との間に、何かある。', 'A drop of water is not taken up at once. Something lies between it and the clay.'), l('水を落として待つと、割れ口が水を含んで色を変える。', 'Leave a drop and wait: the broken edge drinks it and darkens.'), l('水を落として指で撫でても、ぬめりは出ない。', 'Wet it and rub: no slipperiness comes up.')],
      how: l('水を一滴落とす', 'A Drop of Water'), lore: l('素の土は、すぐに水を吸う。付けた膠は、待てば水を含んで、ぬめる。漆は、いつまで待っても水を通さん。', 'Bare clay drinks at once. Glue drinks if you wait, and turns slippery. Urushi never lets water through, however long you wait.'),
    },
  },
  scroll: {
    origin: {
      eye: [l('墨が、紙の上に乗ったまま。裂の色も褪せていない。', 'The ink still sits on the paper. The silk has not faded.'), l('紙も裂も、茶色う沈んだ色をしている。', 'Paper and silk have both sunk to brown.'), l('茶色い所にも、刷毛で引いたような筋はない。', 'Even where it is brown, there are no brush strokes in the stain.')],
      test: [l('光に透かすと、紙の繊維がまだ白う立っている。', 'Against the light the fibres still stand white.'), l('光に透かすと、端ほど薄う擦れている。', 'Against the light, it is rubbed thinner toward the edges.'), l('光に透かすと、色の濃い所と薄い所の境が、ゆるやかに溶けている。', 'Against the light, dark melts slowly into pale. No hard edges.')],
      how: l('光に透かす', 'Hold It to the Light'), lore: TRUE_LORE,
    },
    cause: {
      eye: [l('傷みのまわりだけ、紙がしなやかさを失うて、波を打っている。', 'Around the damage the paper has lost its give, and ripples.'), l('紙の色は、端まで変わらない。煤けた所はない。', 'The paper keeps its colour right to the edge. No soot.'), l('傷みは一か所に寄っている。同じ間隔の折れ筋は見えない。', 'The damage is gathered in one place. No creases at even distances.')],
      test: [l('そっと広げると、ぱりぱりと乾いた音がする。', 'Opened gently, it crackles, dry.'), l('そっと広げても、紙の匂いだけ。焦げた匂いはしない。', 'Opened gently, it smells only of paper. Nothing burnt.'), l('そっと広げると、傷みの所だけが引っかかる。ほかは素直に開く。', 'Opened gently, it snags only at the damage. The rest unrolls freely.')],
      how: l('そっと広げる', 'Unroll It Gently'), lore: l('引っかけた裂けは一か所で、紙はしなやかなまま。煙と熱は、一か所に寄って紙を脆うする。巻き癖の折れは、匂いも煤もなく、同じ間隔で並んで乾いている。', 'A snag tears in one place and leaves the paper supple. Smoke and heat gather in one place and turn it brittle. Rolling cracks it dry at even distances, with no soot and no smell.'),
    },
    past: {
      eye: [l('裂け目の裏に、もとの紙とは別のもんが覗いている。', 'Behind the tear, something shows that is not the original paper.'), l('裂け目の裏に、色の違う古い紙は重なっていない。', 'No older sheet of another colour lies behind the tear.'), l('裂け目の縁は、さらりとしている。埃を噛んだ所はない。', 'The edges of the tear are clean and dry. No trapped dust.')],
      test: [l('裏から霧を吹くと、裂け目の所だけ、湿り方が遅い。', 'Misted from behind, the tear is slower to take the damp.'), l('裏から霧を吹くと、光が一重の紙を通ってくる。', 'Misted from behind, light comes through a single sheet.'), l('裏から霧を吹いても、指にべたつきは残らない。', 'Misted from behind, nothing sticks to the finger.')],
      how: l('裏から霧を吹く', 'Mist the Back'), lore: l('仕立てたままなら、紙は一重で、さらりとしている。古い裏打ちは、もう一枚あるが、べたつかん。テープは、紙は一重のまま、べたつく。', 'As first mounted, it is one clean sheet. An old backing is a second sheet, but never sticky. Tape leaves the paper single, and sticky.'),
    },
  },
  lacquer: {
    origin: {
      eye: [l('隅まで塗りが厚い。轆轤の目も、まだ若い。', 'The lacquer is thick right into the corners, the turning marks still young.'), l('角の塗りが薄うなって、下の色が覗いている。', 'At the corners the lacquer has thinned until the colour beneath shows.'), l('手の届かん隅まで見ても、わざと擦った跡はない。', 'Even in corners no hand could reach, there is nothing scuffed on purpose.')],
      test: [l('持つと、木がまだ湿りを含んで重い。', 'In the hand, the wood is still heavy with damp.'), l('持つと、角が掌に馴染む。よう使われた丸みや。', 'In the hand, the edges settle into the palm. A roundness from much use.'), l('掌で包んで温めても、塗りから新しい匂いは立たない。減り方も、手の形と合う。', 'Warmed between the palms, no strange smell rises, and what is worn fits the hand.')],
      how: l('手に取る', 'Take It in Hand'), lore: TRUE_LORE,
    },
    cause: {
      eye: [l('打った跡はない。塗りの肌そのものが、変わっている。', 'No mark of a blow. The skin of the lacquer itself has changed.'), l('どこにも、白う曇った所はない。黒は黒のまま。', 'Nowhere has it clouded white. The black is still black.'), l('傷みは一か所だけ。木目に沿うた細い筋は、出ていない。', 'The damage keeps to one place. No fine lines follow the grain.')],
      test: [l('指で弾くと、鈍い。塗りが木から離れかけている。', 'Tapped, it sounds dull. The lacquer is letting go of the wood.'), l('指で弾くと、軽う乾いた音。熱を持った品の、こもった音ではない。', 'Tapped, it is light and dry, not the muffled sound that heat leaves.'), l('指で弾くと、傷みから離れた所はよう鳴る。木は痩せていない。', 'Tapped away from the damage, it rings well. The wood has not shrunk.')],
      how: l('指で弾く', 'Tap It'), lore: l('当てた傷は一か所で、塗りの肌は変わらん。熱いもんを載せたら、一か所が白う曇る。乾いて痩せた品は、曇らんまま、木目に沿うて広うに筋が出る。', 'A blow marks one place and leaves the skin as it was. Something hot clouds one place white. A piece that has dried does not cloud; lines open widely along the grain.'),
    },
    past: {
      eye: [l('もとの塗りの上に、もう一枚、別の艶が乗っている。', 'Over the first lacquer lies another layer, with a shine of its own.'), l('縁を見ても、塗りの段はない。下から別の色も覗かない。', 'At the edge there is no step in the lacquer, no other colour beneath.'), l('艶に黄色みはない。泡の跡も見えない。', 'The shine has no yellow in it, and no trace of bubbles.')],
      test: [l('息を吹きかけると、曇りが引くのに間がある。肌が二重になっている。', 'Breathe on it, and the mist is slow to clear. The skin is double.'), l('息を吹きかけても、朱や飴の下地は浮いてこない。', 'Breathe on it: no red or amber ground rises.'), l('息を吹きかけても、薬くさい匂いは返ってこない。', 'Breathe on it: no chemical smell comes back.')],
      how: l('息を吹きかける', 'Breathe on It'), lore: l('塗ったままなら、肌は一重で、匂いも段もない。塗り直しは、縁に段がある。ニスは段がなく、黄色うて、薬の匂いがする。', 'As first lacquered, the skin is single, without smell or step. Re-lacquering leaves a step at the edge. Varnish has no step, but it is yellow and smells of chemicals.'),
    },
  },
  metal: {
    origin: {
      eye: [l('鋳型の合わせ目が、削られずに残っている。地金も若い。', 'The mould seam was never filed away. The metal looks young.'), l('底が黒う沈んで、肌に色が付いている。', 'The base has sunk to black, and the skin has taken colour.'), l('窪みの色が、肌と一つになっている。上から乗せた粉は見えない。', 'The colour in the hollows is one with the skin. No powder laid on top.')],
      test: [l('持つと、見た目より重い。近ごろの鋳物の厚さや。', 'Heavier than it looks. That is how thick castings are made these days.'), l('持つと、手の当たる所だけ、角が取れている。', 'In the hand, the edges have gone only where it is held.'), l('撫でても、掌に粉は付かない。', 'Stroked, it leaves no powder on the palm.')],
      how: l('手に取る', 'Take It in Hand'), lore: TRUE_LORE,
    },
    cause: {
      eye: [l('凹んだ所はない。肌のほうが、荒れて色を変えている。', 'Nothing is dented. It is the skin that has roughened and changed colour.'), l('底の肌に、赤紫に焼けた所はない。', 'The base shows none of the reddish purple of burning.'), l('水の高さに付くような、赤い輪は見えない。', 'There is no red ring at the height where water would stand.')],
      test: [l('軽う叩くと、音が濁る。肌の下まで荒れている。', 'Tapped lightly, the sound is muddy. It is rough beneath the skin.'), l('軽う叩くと、鉄らしい冷たい音。焼けて緩んだ響きではない。', 'Tapped lightly, it rings cold as iron should, not slack from burning.'), l('軽う叩くと、傷んだ所だけ音が変わる。ほかはよう響く。', 'Tapped lightly, only the damaged spot sounds different. The rest rings well.')],
      how: l('軽く叩く', 'Tap It Lightly'), lore: l('当てた品は、凹んで、肌は変わらん。空焚きは、底の一か所だけが焼けて荒れる。水を残した品は、焼けた色がないのに、ぐるりと錆が回る。', 'A blow dents and leaves the skin alone. Boiling dry burns and roughens one part of the base. Left wet, it has no burnt colour, but rust runs all the way round.'),
    },
    past: {
      eye: [l('窪みに、鋳肌とは別のもんが溜まっている。', 'Something other than the casting has gathered in the hollows.'), l('窪みに、薄う焼けた飴色の膜は見えない。', 'No thin, baked amber film in the hollows.'), l('窪みの黒に、厚みや、てかりはない。', 'The black in the hollows has no thickness and no gloss.')],
      test: [l('水を落とすと、玉になって転がる。肌に、何か敷いてある。', 'A drop of water beads and rolls. Something has been laid on the skin.'), l('水を落として見ても、下から飴色は透けてこない。', 'Under a drop of water, no amber shows through.'), l('水を落として爪で押しても、剥がれてくるもんはない。', 'Wet it and press with a nail: nothing peels.')],
      how: l('水を一滴落とす', 'A Drop of Water'), lore: l('鋳たままの肌は、水をはじかん。漆の焼き付けは、薄い飴色で、剥がれん。ペンキは、厚うて、爪で剥がれる。', 'Bare cast metal does not bead water. Baked urushi is thin and amber and will not peel. Paint is thick, and comes off under a nail.'),
    },
  },
  screen: {
    origin: {
      eye: [l('箔の四角が、どれも同じ大きさで、角が立っている。', 'The squares of leaf are all of a size, their corners sharp.'), l('金の継ぎ目が擦れて、下の紙が透けている。', 'The seams in the gold have rubbed away until the paper shows.'), l('角のどこにも、真鍮の青い錆は出ていない。', 'Nowhere at the corners is there the green of brass.')],
      test: [l('斜めから灯りを当てると、金がまだ硬う光る。', 'Lit from the side, the gold still shines hard.'), l('斜めから灯りを当てると、金が鈍う沈む。長う座敷にあった色や。', 'Lit from the side, the gold sinks dull. The colour of long years in a parlour.'), l('斜めから灯りを当てると、箔の重なりが薄う見える。粉ではない。', 'Lit from the side, you can see where leaf overlaps leaf. It is not powder.')],
      how: l('斜めから灯りを当てる', 'Light It from the Side'), lore: TRUE_LORE,
    },
    cause: {
      eye: [l('裂けた所のほかに、紙の色そのものが変わった所がある。', 'Beyond the tears, the colour of the paper itself has changed in places.'), l('丸い焦げは、どこにもない。', 'There are no round scorches anywhere.'), l('傷みが、右の上へ寄っている。下から湿気の上がった跡はない。', 'The damage gathers at the upper right. No damp has risen from below.')],
      test: [l('指の腹で押すと、紙が脆うて、戻ってこない。', 'Pressed with a fingertip, the paper is brittle and does not spring back.'), l('指の腹で撫でても、炭は付かない。', 'Stroked with a fingertip, it leaves no charcoal.'), l('指の腹で押しても、浮いた所はない。下地に、よう付いている。', 'Pressed with a fingertip, nothing has lifted. It holds to its ground.')],
      how: l('指の腹で押す', 'Press with a Fingertip'), lore: l('倒した裂けは、紙の色を変えん。火の粉は、一か所に寄って紙を脆うする。湿気は、焦げずに、下から浮かせる。', 'A fall tears without changing the paper. Sparks gather in one place and turn it brittle. Damp lifts it from below, without scorching.'),
    },
    past: {
      eye: [l('破れの奥に、もう一枚。字の書かれた古い紙が透けている。', 'Deep in the tear, another sheet: old paper, with writing on it.'), l('破れの奥の、字の書かれた古い紙は、描いた人の頃のもんに見える。', "Deep in the tear is old paper with writing on it. It looks to be of the painter's own time."), l('破れの奥に、字の書かれた古い紙。上から隠すように貼った紙は、見当たらない。', 'Deep in the tear is old paper with writing on it. Nothing has been pasted over to hide it.')],
      test: [l('霧を吹くと、破れのまわりだけ、紙が二重に締まる。', 'Misted, the paper round the tear draws tight in two layers.'), l('霧を吹いても、下から別の糊の筋は浮いてこない。', 'Misted, no second set of paste lines rises.'), l('霧を吹いても、色の違う継ぎは浮いてこない。', 'Misted, no patch of another colour comes up.')],
      how: l('霧を吹く', 'Mist It'), lore: l('仕立てたままなら、糊は一度きり。張り替えは、紙が二重で、色は揃うている。隠した紙は、色が違う。', 'As first made, it was pasted once. Re-papering is double, but the colour agrees. A patch that hides something is a different colour.'),
    },
  },
};
/** 目と試しが、それぞれどの読みを退けるか。品の種で決まり、二つは必ず食い違う */
export function proofOf(row: Row, t: Truth, seed: number): { eye: number; test: number } {
  const at = (READS[row] as readonly string[]).indexOf(t[row]), rest = [0, 1, 2].filter((k) => k !== at), odd = (Math.imul(seed ^ (ROWS.indexOf(row) * 0x9e37), 0x2c1b3c6d) >>> 16) & 1;
  return { eye: rest[odd]!, test: rest[1 - odd]! };
}
/** ルーペで見えたもの */
export const signOf = (kind: Kind, row: Row, t: Truth, seed: number): L => PROOF[kind][row].eye[proofOf(row, t, seed).eye]!;
/** 試して分かったこと */
export const testOf = (kind: Kind, row: Row, t: Truth, seed: number): L => PROOF[kind][row].test[proofOf(row, t, seed).test]!;
export const howOf = (kind: Kind, row: Row): L => PROOF[kind][row].how;
export const loreOf = (kind: Kind, row: Row): L => PROOF[kind][row].lore;
export const readName = (kind: Kind, v: Origin | Cause | Past): L => READ_NAME[kind][v];
/** 見立ての点。白紙なら40点、当たるごとに上がり、外すと下がる */
export function insightOf(r: Pick<Relic, 'truth'> & { read: Partial<Truth> }): number {
  let n = 40; for (const k of ROWS) if (r.read[k]) n += r.read[k] === r.truth[k] ? 20 : -12; return n;
}
/** 素性ごとの値打ち */
export const ORIGIN_RATE: Record<Origin, number> = { true: 1, copy: 0.5, fake: 0.16 };
