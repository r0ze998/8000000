/**
 * 見立て。素性・壊れたわけ・前の人の手を、品に残った跡から読む。
 * 手がかりの文は「見えたもの」だけを書く。何を意味するかは、遊ぶ人が決める。
 */
import type { Cause, Kind, L, Origin, Past, Relic, Row, Truth } from './types';

const l = (ja: string, en: string): L => ({ ja, en });
export const ROWS: readonly Row[] = ['origin', 'cause', 'past'];
export const ROW_NAME: Record<Row, L> = { origin: l('素性', 'Origin'), cause: l('壊れたわけ', 'How it broke'), past: l('前の人の手', 'Earlier hands') };
export const READS: { origin: readonly Origin[]; cause: readonly Cause[]; past: readonly Past[] } = { origin: ['true', 'copy', 'fake'], cause: ['blow', 'fire', 'time'], past: ['none', 'urushi', 'glue'] };

type Names = Record<Origin | Cause | Past, L>;
const COMMON = { true: l('時代の品', 'Of its time'), copy: l('後の写し', 'A later copy'), fake: l('古う見せた偽物', 'Aged to deceive') };
export const READ_NAME: Record<Kind, Names> = {
  ceramic: { ...COMMON, blow: l('落とした・当てた', 'Dropped or struck'), fire: l('火をかぶった', 'Through a fire'), time: l('古い入が広がった', 'An old crack grew'), none: l('誰も直していない', 'Never mended'), urushi: l('漆で継いである', 'Mended with urushi'), glue: l('接着剤で付けてある', 'Stuck with glue') },
  scroll: { ...COMMON, blow: l('引っかけて裂いた', 'Caught and torn'), fire: l('煙と熱にあたった', 'Smoke and heat'), time: l('巻いた癖で折れた', 'Cracked from rolling'), none: l('仕立てたまま', 'As first mounted'), urushi: l('古い裏打ちがある', 'Backed once before'), glue: l('セロハンテープで留めてある', 'Held with cellophane tape') },
  lacquer: { ...COMMON, blow: l('落とした・当てた', 'Dropped or struck'), fire: l('熱いものを載せた', 'Something hot set on it'), time: l('乾いて痩せた', 'Dried and shrank'), none: l('塗ったまま', 'As first lacquered'), urushi: l('漆で塗り直してある', 'Re-lacquered'), glue: l('ニスが塗ってある', 'Varnished over') },
  metal: { ...COMMON, blow: l('落とした・当てた', 'Dropped or struck'), fire: l('空焚きした', 'Boiled dry'), time: l('水を残して錆びた', 'Left wet, and rusted'), none: l('鋳たまま', 'As first cast'), urushi: l('漆を焼き付けてある', 'Urushi baked on'), glue: l('黒いペンキが塗ってある', 'Painted black') },
  screen: { ...COMMON, blow: l('倒して裂いた', 'Toppled and torn'), fire: l('火の粉をかぶった', 'Showered with sparks'), time: l('湿気で浮いた', 'Lifted by damp'), none: l('仕立てたまま', 'As first made'), urushi: l('張り替えてある', 'Re-papered once'), glue: l('紙を貼って隠してある', 'Patched to hide it') },
};
const SIGN: Record<Kind, Names> = {
  ceramic: {
    true: l('高台の縁が、丸う減っている。指の腹に、どこも引っかからない。', 'The foot rim is worn round. Nothing catches the fingertip.'), copy: l('高台を削った篦の跡が、まだ立っている。土の色も若い。', 'The trimming marks on the foot still stand sharp. The clay looks young.'), fake: l('溝の奥の黒ずみが、濡れた布に色を移す。よその所は白いまま。', 'The black in the grooves comes off on a wet cloth. Everywhere else is clean.'),
    blow: l('一点から、割れが放射に走っている。当たった所だけ、釉が粉になっている。', 'Cracks run out from a single point, where the glaze has gone to powder.'), fire: l('釉が細かく泡立ち、割れ口の土に煤が入っている。', 'The glaze has blistered, and soot sits inside the broken clay.'), time: l('割れの端が、茶色う染みている。長いこと茶が通うた筋や。', 'The crack edges are stained brown. Tea has travelled this line for years.'),
    none: l('割れ口は乾いて白い。何も付いていない。', 'The broken edge is dry and pale. Nothing clings to it.'), urushi: l('割れ口に、飴色の細い筋。爪を立てても剥がれない。', 'A thin amber line along the break. A fingernail will not lift it.'), glue: l('黄ばんだ透き通る膜。爪で押すと、わずかに凹む。', 'A yellowed, see-through skin. It dents a little under the nail.'),
  },
  scroll: {
    true: l('墨が、紙の繊維の奥まで沈んでいる。', 'The ink has sunk deep into the fibres.'), copy: l('墨は紙の上に乗ったまま。裂の色も褪せていない。', 'The ink still sits on the surface. The silk has not faded.'), fake: l('茶色い染みに、刷毛で引いた筋がある。', 'The brown stain shows brush strokes.'),
    blow: l('裂け目が真っ直ぐで、繊維が片側へ倒れている。', 'The tear is straight, its fibres all leaning one way.'), fire: l('端へ行くほど煤けて、紙が脆うなっている。', 'Sootier toward the edge, where the paper turns brittle.'), time: l('同じ間隔で、横に折れ筋が並んでいる。', 'Creases lie across it at even distances.'),
    none: l('裏の紙は一枚。継ぎも糊跡もない。', 'One sheet behind it. No joins, no paste marks.'), urushi: l('裏に、色の違う古い紙がもう一枚。', 'Behind it, a second, older paper of another colour.'), glue: l('飴色になった帯。縁に、べたつく埃。', 'An amber strip, its edges sticky with dust.'),
  },
  lacquer: {
    true: l('角の塗りが、手の触れる所だけ薄うなっている。', 'The lacquer has thinned only where hands would touch.'), copy: l('隅まで塗りが均しい。轆轤の目も新しい。', 'Even lacquer right into the corners. Fresh turning marks.'), fake: l('擦れた跡が、手の届かん隅にまで付いている。', 'Scuffs even in corners no hand could reach.'),
    blow: l('一か所だけ、塗りが星の形に割れている。', 'In one place the lacquer has cracked into a star.'), fire: l('白い輪が、ぼんやり浮いている。', 'A pale ring floats in the black.'), time: l('木目に沿うて、髪の毛ほどの筋が何本も。', 'Hair-thin lines, many of them, follow the grain.'),
    none: l('下地まで一続き。段がない。', 'One continuous skin down to the ground. No step.'), urushi: l('縁に、塗りの段が二つ。下の色が違う。', 'Two steps at the edge. The colour beneath is different.'), glue: l('艶が黄色い。刷毛の泡が残っている。', 'A yellow shine, with bubbles from the brush.'),
  },
  metal: {
    true: l('底の煤が、鉄の肌と一つになっている。', 'The soot on the base has become one with the iron.'), copy: l('鋳型の合わせ目が、削られずに残っている。', 'The mould seam was never filed away.'), fake: l('緑の粉が、爪で剥がれる。下は光る地金。', 'Green powder flakes under the nail. Bright metal beneath.'),
    blow: l('角が一つ、内へ凹んでいる。', 'One corner is dented inward.'), fire: l('底の一部だけ、肌が赤紫に荒れている。', 'Part of the base is roughened to a reddish purple.'), time: l('水の高さに、赤い輪が一本。', 'One red ring, at the height the water stood.'),
    none: l('鋳肌の粒が、そのまま見える。', 'The grain of the casting shows plainly.'), urushi: l('窪みに、薄う焼けた飴色の膜。', 'In the hollows, a thin baked amber film.'), glue: l('窪みに溜まった黒が、厚うて艶がある。', 'The black pooled in the hollows is thick and shiny.'),
  },
  screen: {
    true: l('金箔の継ぎ目が、少しずつ擦れて、下の紙が透けている。', 'The gold-leaf seams have rubbed away until the paper shows.'), copy: l('箔の四角が、どれも同じ大きさで揃っている。', 'Every square of leaf is exactly the same size.'), fake: l('箔に見えるのは、真鍮の粉。角が緑になっている。', 'What looks like leaf is brass powder, gone green at the corners.'),
    blow: l('裂け目が、縁の角から始まっている。', 'The tear begins at the corner of the frame.'), fire: l('小さな丸い焦げが、右上から降るように散っている。', 'Small round scorches scatter down from the upper right.'), time: l('紙が、下からふくらんで浮いている。', 'The paper has swelled and lifted from below.'),
    none: l('紙の継ぎ目は、描いた人の手のまま。', 'The joins are as the painter left them.'), urushi: l('破れの奥に、もう一枚。字の書かれた古い紙が透けている。', 'Deep in the tear, another sheet: old paper, with writing on it.'), glue: l('色の違う紙が、上から貼ってある。', 'A patch of another colour is pasted over it.'),
  },
};
export const signOf = (kind: Kind, row: Row, t: Truth): L => SIGN[kind][t[row]];
export const readName = (kind: Kind, v: Origin | Cause | Past): L => READ_NAME[kind][v];
/** 見立ての点。白紙なら40点、当たるごとに上がり、外すと下がる */
export function insightOf(r: Relic & { read: Partial<Truth> }): number {
  let n = 40; for (const k of ROWS) if (r.read[k]) n += r.read[k] === r.truth[k] ? 20 : -12; return n;
}
/** 素性ごとの値打ち */
export const ORIGIN_RATE: Record<Origin, number> = { true: 1, copy: 0.5, fake: 0.16 };
