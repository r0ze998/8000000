/**
 * 日本語の一文を7ブロックに変換する。chrono（日付の自然文解析）と同じく、小さな規則を並べて順に当てる。
 * 読めた所と読めなかった所を両方返し、勝手な補完を隠さない。
 */
import { address, casino, crash, fund, insurance, loan, pact, relief } from './data';
import { invalid } from './vm';
import type { BlockId, Contract, Kind } from './types';

export interface Reading { contract: Contract; kind: Kind; read: { block: BlockId; text: string }[]; ignored: string[] }

const KANJI: Record<string, number> = { 〇: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const UNIT: Record<string, number> = { 十: 10, 百: 100, 千: 1000 };
/** 「千五百」「１．５」「2万」を算用数字にそろえる */
export function normalize(src: string): string {
  return src.normalize('NFKC').replace(/,(?=\d{3})/g, '')
    .replace(/[〇一二三四五六七八九十百千]+(?=\s*(?:CR|cr|円|倍|割|日|%|パーセント|まで|以上|以下|、|。|$|万|人|で|を))/g, (m) => {
      let sum = 0, n = 0;
      for (const ch of m) { if (ch in UNIT) { sum += (n || 1) * UNIT[ch]!; n = 0; } else n = n * 10 + KANJI[ch]!; }
      return String(sum + n);
    })
    .replace(/(\d+(?:\.\d+)?)\s*万/g, (_, n: string) => String(Number(n) * 10000))
    .replace(/(\d+(?:\.\d+)?)\s*割(?:(\d)分)?/g, (_, a: string, b?: string) => `${Number(a) * 10 + Number(b ?? 0)}%`)
    .replace(/半分|半額/g, '50%').replace(/パーセント/g, '%').replace(/全額/g, '100%').replace(/翌日|明日/g, '1日後');
}

export function kindOfText(t: string): Kind | 'crash' | null {
  if (/不戦|不可侵|条約|休戦|手を出さない|攻撃しない/.test(t)) return 'pact';
  if (/カルテル|組合|出資|共同|買収|ファンド/.test(t)) return 'fund';
  if (/貸[すしせ付]|融資|元金|利息|金利|借り/.test(t)) return 'loan';
  if (/(破産|破綻|倒産|潰れ|差し押さえ)/.test(t) && /\d倍|払/.test(t)) return 'crash';
  if (/見舞|負けた人|慰め/.test(t)) return 'relief';
  if (/保険|補償|補填|負けた分|損失|損した/.test(t)) return 'insurance';
  if (/勝率|確率|賭|当た|倍|くじ|ルーレット|カジノ/.test(t)) return 'casino';
  return null;
}

const N = '(\\d+(?:\\.\\d+)?)', CR = `${N}\\s*(?:CR|cr|円)?`;
type Rule = { on: Kind | 'crash' | 'any'; re: RegExp; block: BlockId; set: (c: Contract, m: RegExpExecArray) => string };
const n = (m: RegExpExecArray, i = 1) => Math.round(Number(m[i]));
const pct = (m: RegExpExecArray, i = 1) => Math.round(Number(m[i])) / 100;
const fixed = (c: Contract, v: number) => { c.entry.min = c.entry.max = v; return `参加費 ${v} CR`; };

/** 「C-4の保険に客を自動で入れる」のような、他の店の呼び出し */
const CALL = /(?:客[をにが][^、。]*?)?([A-Da-d])-?([1-4])[^、。]*(?:自動|組み込|組込|おまけ|つける|付ける)[^、。]*/;
/** 上から順に当て、使った文字は次の規則に見せない */
const RULES: Rule[] = [
  { on: 'any', re: new RegExp(`${CR}\\s*(?:から|〜|~|-)\\s*${CR}(?:\\s*まで)?(?:\\s*(?:の)?(?:賭け|掛け金|預け|出資))?`), block: 'entry', set: (c, m) => { c.entry.min = n(m); c.entry.max = Math.max(n(m), n(m, 2)); return `${c.entry.min}〜${c.entry.max} CR`; } },
  { on: 'casino', re: new RegExp(`(?:勝率|確率|当たり)[はが]?\\s*${N}\\s*%|${N}\\s*%\\s*(?:で|の確率で|の確率|当たる|勝)`), block: 'condition', set: (c, m) => { const p = Number(m[1] ?? m[2]) / 100; c.condition = { t: 'chance', p }; return `勝率 ${Math.round(p * 1000) / 10}%`; } },
  { on: 'casino', re: new RegExp(`${N}\\s*倍`), block: 'payout', set: (c, m) => { c.payout.mult = Number(m[1]); return `当たれば ${m[1]} 倍`; } },
  { on: 'crash', re: new RegExp(`${N}\\s*倍`), block: 'payout', set: (c, m) => { c.payout.mult = Number(m[1]); return `発動で ${m[1]} 倍`; } },
  { on: 'casino', re: new RegExp(`(?:オーナー|店|胴元|テラ銭|手数料)[^\\d、。]{0,8}${N}\\s*%`), block: 'payout', set: (c, m) => { c.payout.ownerCut = pct(m); return `オーナーが配当の ${n(m)}% を取る`; } },
  { on: 'fund', re: new RegExp(`(?:手数料|運営費)[^\\d、。]{0,6}${N}\\s*%`), block: 'payout', set: (c, m) => { c.payout.ownerCut = pct(m); return `主催者の手数料 ${n(m)}%`; } },
  { on: 'fund', re: new RegExp(`(?:分配|山分け|還元|配当|組合員|売上)[^\\d、。]{0,8}${N}\\s*%|${N}\\s*%\\s*(?:を)?(?:分配|山分け|還元)`), block: 'payout', set: (c, m) => { c.payout.memberShare = Number(m[1] ?? m[2]) / 100; return `売上の ${m[1] ?? m[2]}% を組合員に分配`; } },
  { on: 'casino', re: CALL, block: 'call', set: (c, m) => { const plot = 'ABCD'.indexOf(m[1]!.toUpperCase()) * 4 + Number(m[2]) - 1, holder = /客[をにが]/.test(m[0]) ? 'guest' : 'owner'; c.call = { plot, holder }; return `${address(plot)} を組み込む。受け取るのは${holder === 'guest' ? '客' : '店'}`; } },
  // 保険
  { on: 'insurance', re: /(?:自分の店|自作自演|自分の区画)[^、。]*(?:対象外|除く|除外|お断り|払わない)/, block: 'crossPlot', set: (c) => { c.crossPlot!.excludeOwn = true; return '自分の店での負けは対象外'; } },
  { on: 'insurance', re: /(?:上限(?:は|が)?(?:なし|無し|無制限)|無制限|青天井)/, block: 'payout', set: (c) => { c.payout.cap = null; return '支払いの上限なし'; } },
  { on: 'relief', re: /(?:上限(?:は|が)?(?:なし|無し|無制限)|無制限|青天井)/, block: 'payout', set: (c) => { c.payout.cap = null; return '支払いの上限なし'; } },
  { on: 'insurance', re: new RegExp(`(?:上限|最大|最高)[はが]?\\s*${CR}|${CR}\\s*(?:まで|を上限)`), block: 'payout', set: (c, m) => { c.payout.cap = Math.round(Number(m[1] ?? m[2])); return `支払いは最大 ${c.payout.cap} CR`; } },
  { on: 'relief', re: new RegExp(`(?:上限|最大|最高)[はが]?\\s*${CR}`), block: 'payout', set: (c, m) => { c.payout.cap = n(m); return `支払いは最大 ${c.payout.cap} CR`; } },
  { on: 'insurance', re: new RegExp(`${N}\\s*%`), block: 'payout', set: (c, m) => { c.payout.mult = pct(m); return `損失の ${n(m)}% を補償`; } },
  { on: 'insurance', re: new RegExp(`${N}\\s*倍`), block: 'payout', set: (c, m) => { c.payout.mult = Number(m[1]); return `損失の ${Math.round(Number(m[1]) * 100)}% を補償`; } },
  { on: 'relief', re: new RegExp(`${N}\\s*%`), block: 'payout', set: (c, m) => { c.payout.mult = pct(m); return `今日の損失の ${n(m)}% を支払う`; } },
  { on: 'relief', re: new RegExp(`${CR}\\s*以上[^、。]*負け|負け[^、。\\d]*${CR}\\s*以上`), block: 'condition', set: (c, m) => { const v = Math.round(Number(m[1] ?? m[2])); c.condition = { t: 'lossToday', min: v }; return `今日 ${v} CR 以上負けた人だけ`; } },
  { on: 'insurance', re: new RegExp(`${N}\\s*日`), block: 'crossPlot', set: (c, m) => { c.crossPlot!.term = Math.max(1, n(m)); return `${n(m)}日間有効`; } },
  { on: 'crash', re: new RegExp(`${N}\\s*日`), block: 'crossPlot', set: (c, m) => { c.crossPlot!.term = Math.max(1, n(m)); return `${n(m)}日以内`; } },
  { on: 'crash', re: /([A-Da-d])-?([1-4])/, block: 'crossPlot', set: (c, m) => { c.crossPlot!.plot = 'ABCD'.indexOf(m[1]!.toUpperCase()) * 4 + Number(m[2]) - 1; return `${m[1]!.toUpperCase()}-${m[2]} の破綻だけを見る`; } },
  // 貸出
  { on: 'loan', re: new RegExp(`(?:利息|利子|金利|利率)[はが]?\\s*${N}\\s*%|${N}\\s*%\\s*(?:の)?(?:利息|利子|金利|で)`), block: 'debt', set: (c, m) => { c.debt!.interest = Number(m[1] ?? m[2]) / 100; return `利息 ${m[1] ?? m[2]}%`; } },
  { on: 'loan', re: new RegExp(`${N}\\s*日`), block: 'debt', set: (c, m) => { c.debt!.term = Math.max(1, n(m)); return `${n(m)}日後に返済`; } },
  { on: 'loan', re: /(?:担保(?:は|が)?(?:なし|無し|不要)|無担保)/, block: 'collateral', set: (c) => { c.collateral = null; return '担保なし'; } },
  { on: 'loan', re: /(?:売上|売り上げ)[^、。]*(?:天引き|差し押さ|もらう|取る)|天引き/, block: 'collateral', set: (c) => { c.collateral = { take: 'sales', firstLien: false }; return '返せなければ売上の半分を天引き'; } },
  { on: 'loan', re: /(?:二重|多重)担保[^、。]*(?:断り|不可|禁止|認めない|だめ)/, block: 'collateral', set: (c) => { c.collateral = { take: c.collateral?.take ?? 'plot', firstLien: true }; return '二重担保はお断り'; } },
  { on: 'loan', re: /(?:区画|土地|店|権利)[^、。]*(?:没収|奪|もらう|取る|差し押さ|いただく|頂く)|(?:没収)/, block: 'collateral', set: (c) => { c.collateral = { take: 'plot', firstLien: c.collateral?.firstLien ?? true }; return '返せなければ区画を没収'; } },
  { on: 'loan', re: new RegExp(`(?:元金|貸出額)?[はが]?\\s*${CR}\\s*(?:を)?`), block: 'debt', set: (c, m) => { c.debt!.principal = n(m); return `${n(m)} CR を貸す`; } },
  { on: 'pact', re: new RegExp(`${N}\\s*日`), block: 'crossPlot', set: (c, m) => { c.crossPlot!.term = Math.max(1, n(m)); return `${n(m)}日間`; } },
  { on: 'pact', re: new RegExp(`${N}\\s*%\\s*(?:上乗せ|増|の利息|つけて)`), block: 'payout', set: (c, m) => { c.payout.mult = 1 + pct(m); return `満期に ${n(m)}% 上乗せ`; } },
  { on: 'any', re: new RegExp(`返済率[^\\d、。]*${N}\\s*%`), block: 'condition', set: (c, m) => { c.condition = { t: 'creditMin', min: pct(m) }; return `返済率 ${n(m)}% 以上だけ`; } },
  { on: 'any', re: new RegExp(`悪名(?:度)?[^\\d、。]*${N}\\s*(?:以下|まで|超|以上)?`), block: 'condition', set: (c, m) => { c.condition = { t: 'notorietyMax', max: n(m) }; return `悪名度 ${n(m)} 以下だけ`; } },
  { on: 'any', re: new RegExp(`(?:最大|上限|最高)[はが]?\\s*${CR}|(?:賭け金|掛け金|掛金|預け入れ)?[はが]?\\s*${CR}\\s*まで`), block: 'entry', set: (c, m) => { c.entry.max = Math.round(Number(m[1] ?? m[2])); c.entry.min = Math.min(c.entry.min, c.entry.max); return `最大 ${c.entry.max} CR`; } },
  { on: 'any', re: new RegExp(`(?:最低|最小|下限)[はが]?\\s*${CR}`), block: 'entry', set: (c, m) => { c.entry.min = n(m); c.entry.max = Math.max(c.entry.max, n(m)); return `最低 ${n(m)} CR`; } },
  { on: 'any', re: new RegExp(`(?:参加費|掛け金|掛金|賭け金|保険料|入場料|料金|会費|保証金|手数料)[はが]?\\s*${CR}`), block: 'entry', set: (c, m) => fixed(c, n(m)) },
];

const START: Record<Kind | 'crash', () => Contract> = {
  casino: () => casino('今夜だけ！夢の大当たり', 0.35, 2, 20, 80), loan: () => loan('誰でも即日！', 200, 0.3, 2, { take: 'plot', firstLien: true }),
  insurance: () => insurance('負けても安心！', 60, 0.5, 120, false), crash: () => crash('次に潰れるのは誰だ！', 20, 100, 2, 1),
  relief: () => relief('負けた人、集まれ', 20, 50, 0.4, 100), fund: () => fund('みんなで落とそう！', 20, 200, 0.1, 0.3), pact: () => pact('相互不可侵', 100, 1.05, 3),
};

export function parseContract(src: string): Reading | string {
  const quoted = /「([^」]{1,24})」/.exec(src);
  let t = normalize(src.replace(/「[^」]*」/g, '、'));
  const kind = kindOfText(t.replace(CALL, ''));
  if (!t.replace(/[、。\s]/g, '')) return '作りたい店のルールを、ふつうの文で書いてください。';
  if (!kind) return '何の店か読み取れません。「勝率」「貸す」「補償」「共同出資」「不戦条約」のどれかを入れてください。';
  const c = START[kind](), read: Reading['read'] = [];
  const order = t;
  for (const r of RULES) {
    if (r.on !== 'any' && r.on !== kind) continue;
    const m = r.re.exec(t);
    if (!m) continue;
    read.push({ block: r.block, text: r.set(c, m) });
    t = t.slice(0, m.index) + '\u0001'.repeat(m[0].length) + t.slice(m.index + m[0].length);
  }
  // 規則が一つも触れなかった節のうち、数字か否定を含むものは「読めなかった」と伝える
  const ignored: string[] = [];
  let at = 0;
  for (const part of order.split(/[、。\n]/)) {
    const left = t.slice(at, at + part.length);
    at += part.length + 1;
    if (/\d/.test(left) || (!left.includes('\u0001') && part.trim().length > 3 && !kindOfText(part))) ignored.push(part.trim());
  }
  if (quoted) c.sign = quoted[1]!;
  const no = invalid(c);
  return no ?? { contract: c, kind: kind === 'crash' ? 'insurance' : kind, read, ignored };
}

/** 入力欄のとなりに並べる例文 */
export const EXAMPLES = [
  '勝率34%で2倍。賭け金は20から250まで。',
  '200CRを2日、利息30%で貸す。返せなければ区画を没収。二重担保はお断り。',
  '掛金60で、負けた分の半分を補償。上限120。自分の店での負けは対象外。',
  '勝率40%で2倍。賭け金は50から200まで。C-4の保険に客を自動で入れる。',
  '共同出資で競売を落とす。20〜300まで。手数料25%、売上の3割を山分け。',
  'どこかが1日以内に破綻したら1.8倍払う。賭け金は20から100まで。',
  '不戦条約。保証金120を預けて4日間、満期に5%上乗せ。',
];
export const starter = (k: Kind) => START[k]();
