/** 画面の言葉。左が日本語、右が英語 */
import type { L } from '../engine';
import { settings, useSettings } from './settings';

const T = {
  title: ['蔵の修理屋', 'KURA REPAIR SHOP'], tagline: ['壊れたものほど、いい顔になる。', 'Broken things wear the best faces.'],
  resume: ['続きから', 'Continue'], fresh: ['店を開く', 'Open the Shop'], sandbox: ['稽古場', 'Practice Room'], showcase: ['撮影モード', 'Showcase'], options: ['設定', 'Settings'], back: ['戻る', 'Back'], close: ['閉じる', 'Close'],
  loading: ['土を練り、漆を濾しています', 'Kneading clay, straining lacquer'], overwrite: ['いまの店を閉じて、最初から始めますか。', 'Close your current shop and start again?'], yes: ['はい', 'Yes'], no: ['いいえ', 'No'],
  sandboxNote: ['好きな品を選んで、すぐに直せます。店の保存には影響しません。', 'Pick any piece and start mending. Your shop is not affected.'], shootIt: ['撮る', 'Film'],
  day: ['日目', 'Day'], morning: ['朝', 'Morning'], noon: ['昼', 'Midday'], evening: ['夕', 'Evening'], night: ['夜', 'Night'], rep: ['評判', 'Reputation'], hands: ['残りの手', 'Repairs left'], yen: ['手持ち', 'Purse'],
  toNoon: ['店を開ける', 'Open the shop'], toEvening: ['夕方まで待つ', 'Wait for evening'], toNight: ['店を閉める', 'Close up'], toMorning: ['灯りを消す', 'Put out the lamp'],
  goMarket: ['古物市の荷', 'Market goods'], goBench: ['作業台', 'Workbench'], goShelf: ['陳列棚', 'Shelves'], goCounter: ['帳場', 'Counter'], goGuest: ['来客', 'Visitor'],
  marketNote: ['ルーペを当てると、隠れた銘が見つかることがある。', 'Hold the loupe close. Some pieces hide a mark.'], buy: ['仕入れる', 'Buy'], sold: ['仕入れ済み', 'Bought'], est: ['直せば', 'Mended, about'], found: ['銘あり', 'Signed'], loupe: ['ルーペ', 'Loupe'], loupeOn: ['ルーペを当てる', 'Use the loupe'], loupeOff: ['ルーペを置く', 'Put it down'],
  benchHead: ['どれを直しますか', 'What shall we mend?'], benchNone: ['いま直す品がない。朝の市で仕入れるか、依頼を引き受けよう。', 'Nothing to mend. Buy at the morning market, or accept an order.'], noHands: ['今日はもう手が回らない。', 'No strength left today.'], continueIt: ['続きから', 'Resume'], order: ['依頼品', 'Order'], own: ['店の品', 'Shop piece'], due: ['{n}日目まで', 'by day {n}'], 
  next: ['次の工程へ', 'Next step'], finish: ['仕上げる', 'Finish'], chooseFinish: ['仕上げを選ぶ', 'Choose the finish'], wish: ['客の望み', "Client's wish"], suits: ['品に合う', 'Suits the piece'], spill: ['はみ出し', 'Spill'], wearing: ['削りすぎ', 'Overworked'], 
  cert: ['鑑定書', 'Appraisal'], clean: ['清潔度', 'Cleanliness'], precise: ['継ぎ目の正確さ', 'Precision'], patina: ['風合いの維持', 'Patina kept'], taste: ['好みとの一致', 'Taste'], worth: ['見立て', 'Valued at'], deliver: ['客に納める', 'Deliver'], toShelf: ['棚に並べる', 'Place on the shelf'], later: ['あとで', 'Later'], again: ['もう一度', 'Again'], another: ['別の品を選ぶ', 'Pick another'],
  shelfHead: ['陳列棚', 'Display Shelves'], shelfNone: ['まだ何も並んでいない。直した仕入れ品を並べよう。', 'Empty for now. Mend a market find and place it here.'], price: ['値札', 'Price tag'], odds: ['売れる見込み', 'Chance to sell'], take: ['棚から下ろす', 'Take down'], place: ['並べる', 'Place'], stock: ['蔵の中', 'In storage'], full: ['棚がいっぱい', 'Shelf is full'],
  accept: ['お預かりします', 'I will take it'], decline: ['今回はお断りする', 'Not this time'], fee: ['修理代', 'Fee'], until: ['お渡し', 'Due'], wantsFinish: ['お望みの仕上げ', 'Wished finish'], valuesMost: ['大切にすること', 'Values most'], noGuest: ['いまは客がいない。', 'No one is here just now.'],
  eveHead: ['夕暮れの客', 'Evening Visitors'], eveNone: ['今日は誰も足を止めなかった。棚に品を並べておこう。', 'No one stopped today. Try placing something on the shelf.'], bought: ['お買い上げ', 'Sold'], passed: ['見送り', 'Passed'], nextGuest: ['次の客', 'Next'],
  ledger: ['大福帳', 'Ledger'], today: ['本日の勘定', "Today's Accounts"], sum: ['差引', 'Balance'], upgrades: ['道具を揃える', 'Improve the Shop'], owned: ['済', 'Owned'], noEntry: ['動きなし', 'No entries'],
  kura: ['蔵開き', 'The Opening of the Kura'], kuraOk: ['七日のあいだに、町の人がこの店の名を覚えた。蔵の戸が、いま開く。', 'In seven days the town has learned your name. The storehouse doors swing open.'], kuraNo: ['蔵の戸は、まだ少し重い。それでも明日、また店を開けよう。', 'The storehouse doors are still a little heavy. Open the shop again tomorrow.'], keep: ['店を続ける', 'Keep the shop open'], repaired: ['直した品', 'Mended'], delivered: ['納めた依頼', 'Orders delivered'], soldN: ['売れた品', 'Pieces sold'], best: ['最高値', 'Best sale'], marksN: ['見つけた銘', 'Marks found'], sN: ['S の仕上げ', 'S grades'], goal: ['七日目の夜までに評判を', 'By the seventh night, reach reputation'],
  shotTurn: ['回転', 'Turntable'], shotDrift: ['寄り', 'Slow push-in'], shotMacro: ['接写', 'Macro glide'], hideHud: ['表示を消す', 'Hide HUD'], hudBack: ['H キーか画面のクリックで戻る', 'Press H or click to return'], rec: ['録画する', 'Record'], recStop: ['止めて保存', 'Stop & save'], sec: ['秒', 's'], recNo: ['この環境では録画できない。画面収録を使ってください。', 'Recording is not supported here. Please use a screen recorder.'], light: ['光', 'Light'], lightWarm: ['行灯', 'Lantern'], lightCool: ['月', 'Moon'], lightRim: ['縁取り', 'Rim'], recSaved: ['動画を保存した', 'Video saved'],
  sfx: ['効果音', 'Effects'], ambient: ['環境音', 'Ambience'], ambientOn: ['町家の環境音', 'Machiya ambience'], on: ['入', 'On'], off: ['切', 'Off'], quality: ['画質', 'Graphics'], high: ['高', 'High'], medium: ['中', 'Medium'], low: ['軽い', 'Light'], motion: ['揺れと動き', 'Camera motion'], lang: ['言語', 'Language'], toTitle: ['タイトルへ', 'Title screen'], textSize: ['文字', 'Text size'], normal: ['標準', 'Normal'], large: ['大きめ', 'Large'], fullscreen: ['全画面', 'Full screen'], saved: ['店は自動で保存されます', 'Your shop saves automatically'],
  noGl: ['この端末では3Dを表示できません。WebGL2 に対応したブラウザで開いてください。', 'This device cannot show 3D. Please open the game in a browser with WebGL2.'],
  brush: ['馬毛ブラシ', 'Horsehair brush'], cloth: ['濡れ布巾', 'Damp cloth'], fude: ['面相筆', 'Menso brush'], stone: ['砥石', 'Whetstone'], powder: ['粉筒', 'Powder tube'],
  // 工程ごとのひと言
  h_dust: ['ブラシで埃を掃き、残った汚れを布巾で拭う', 'Sweep the dust, then wipe what stays with the cloth'], h_fit: ['破片をドラッグして、割れ口に合わせる', 'Drag each shard home to its break'], h_urushi: ['光る割れ目を、筆でゆっくりなぞる', 'Trace the glowing crack slowly with the brush'], h_togi: ['継ぎ目を砥石で均す。はみ出した漆も落ちる', 'Smooth the seam with the stone. It also trims spills'], h_maki: ['粉筒を継ぎ目にかざして、粉を蒔く', 'Hold the tube over the seam and dust it on'],
  h_stain: ['濡れ布巾で染みだけを吸わせる。こすりすぎると墨が薄れる', 'Lift only the stains. Rub too long and the ink fades'], h_lining: ['裏から、破れに沿って糊と和紙を当てる', 'From behind, lay paste and washi along the tears'], h_press: ['刷毛で撫でて、皺を伸ばす', 'Stroke with the brush to smooth the creases'], h_jiku: ['軸先をドラッグして、軸棒の両端に差す', 'Drag the knobs onto both ends of the roller'],
  h_polish: ['砥石で曇りを取る。木地が見えたら磨きすぎ', 'Polish away the haze. If wood shows, you went too far'], h_coat: ['漆は粘る。ゆっくり引くほど鏡になる', 'Lacquer drags. The slower the stroke, the finer the mirror'], h_makie: ['下絵をなぞって、金を置く', 'Follow the sketch and lay the metal'],
  h_rust: ['赤錆だけを落とす。黒や緑の古色は残す', 'Take only the red rust. Leave the black and green'], h_tea: ['布巾で全体に擦り込む', 'Rub it in all over with the cloth'],
  benchShut: ['修理は、店を開けてから。', 'Mending begins once the shop is open.'], ready2: ['直し終えた品', 'Finished pieces'], cost: ['仕入れ', 'Paid'], bench2: ['直す', 'Mend'], piece: ['点', ''], length: ['長さ', 'Length'], subject: ['品', 'Piece'], move: ['動き', 'Move'], finish2: ['仕上げ', 'Finish'], step: ['工程', 'Step'], menu: ['設定', 'Settings'], g_start: ['まずは朝市へ。直して売る品を一つ選ぶ', 'Start at the market. Choose one piece to mend and sell'], g_open: ['仕入れたら、店を開ける', 'When you have your piece, open the shop'], g_accept: ['客が待っている。話を聞こう', 'A visitor is waiting. Hear them out'], g_work: ['作業台で、預かった品を直す', 'Mend the piece at the workbench'], g_shelve: ['直した品は棚に並べると、夕方に売れる', 'Place finished pieces on the shelf to sell at evening'], g_close: ['今日の手は使い切った。夕方まで待とう', 'Your hands are done for today. Wait for evening'],
  g_market: ['気になる品を選ぶ', 'Pick a piece you like'], 
} as const satisfies Record<string, readonly [string, string]>;
export type Key = keyof typeof T;
export const t = (k: Key): string => T[k][settings().lang === 'ja' ? 0 : 1];
export const say = (l: L): string => l[settings().lang];
/** 言葉が切り替わったら描き直す */
export const useLang = () => useSettings().lang;
export const yen = (n: number) => `¥${n.toLocaleString('ja-JP')}`;
