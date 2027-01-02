/** 別の土地の課題。十二面、どれも三晩。使える物と材が面ごとに決まっている。頼みと刻は scripts/kadai.ts が機械に選ばせ、叶う手（key）も一緒に書き込んである */
import { begin, type Book, type Day, type Op, type Toshi } from '../toshi';
import { nights, type Game, type Season } from './asobi';
import { RULES, THINGS, type Thing } from './hito';
import { KADAI, pull, push } from './hozon';
import data from './kadai.json';
export interface Plot { name: string; line: string; season: Season; look: number; kinds: readonly Thing[]; start: number; sky: readonly Day['sky'][]; say: readonly string[] }
export const PLOTS: readonly Plot[] = [
  { name: '角の空き地', line: '縁台一つで、何が変わるか。', season: 0, look: 0, kinds: ['bench', 'basin', 'stones'], start: 10, sky: ['fine', 'fine', 'fine'], say: ['家が一軒なくなって、角に空き地ができた。町内で、祠を一つ移してきたという。', '三晩だけ、灯りを入れてみたい。座る所と、水の所と、飛び石がある。'] },
  { name: '桜の堤', line: '雨の夜は、傘の下。', season: 0, look: 1, kinds: ['bench', 'kasa', 'hedge', 'flowers'], start: 12, sky: ['fine', 'rain', 'fine'], say: ['川の堤に、桜が並んでいる。花の下では、誰もが少し遅れる。', '二晩めは、雨になる。'] },
  { name: '竹やぶの奥', line: '暗がりを、どこから明るくするか。', season: 0, look: 2, kinds: ['andon', 'lamp', 'bench', 'board'], start: 14, sky: ['fine', 'early', 'fine'], say: ['昼でも暗い道の、奥の切り株。', '行灯なら近くだけ、石灯籠なら広く。材は、両方には足りない。'] },
  { name: '陰のない庭', line: '日陰が、足を止める。', season: 1, look: 0, kinds: ['yoshizu', 'sapling', 'bench', 'basin', 'furin'], start: 14, sky: ['hot', 'hot', 'hot'], say: ['木の少ない庭に、三日つづけて暑い日が来る。', '座る所があっても、陰がなければ、誰も座らない。'] },
  { name: '夕立の川', line: '屋根が要る夜、要らない夜。', season: 1, look: 1, kinds: ['kasa', 'board', 'sapling', 'plank', 'suiren'], start: 20, sky: ['shower', 'hot', 'shower'], say: ['夕立と、暑い日と、また夕立。', '同じ若木が、雨の夜にも、暑い日にも役に立つ。'] },
  { name: '水の来る森', line: '来しなか、帰りしなか。', season: 1, look: 2, kinds: ['basin', 'suiren', 'andon', 'tsuitate', 'kettle'], start: 14, sky: ['fine', 'hot', 'fine'], say: ['森の奥に、水の音だけがしている。', '水に寄るのは、来しな。茶に寄るのは、帰りしな。その間を、どう埋めるか。'] },
  { name: '早い日暮れ', line: '灯りの中でだけ、足が止まる。', season: 2, look: 0, kinds: ['andon', 'lamp', 'bench', 'michi', 'retsu'], start: 22, sky: ['early', 'early', 'early'], say: ['日暮れが早い。灯りの外では、誰も立ち止まらない。', '座る所が先か、灯りが先か。'] },
  { name: '落ち葉の岸', line: '掃いた道が、いちばんの道。', season: 2, look: 1, kinds: ['kago', 'naga', 'momiji', 'gate', 'andon'], start: 15, sky: ['early', 'fine', 'early'], say: ['岸に、葉が深く積もっている。朝に掃けるのは、ほんの六か所。', '掃いた所だけが、道になる。'] },
  { name: '二つの灯り', line: '会わせる二人と、離す二人。', season: 2, look: 2, kinds: ['lamp', 'tsuri', 'bench', 'board', 'hedge'], start: 24, sky: ['early', 'rain', 'early'], say: ['同じ夜に、会いたい二人と、今夜だけは離れていたい二人が来る。', '灯りは、寄せるのにも、離すのにも使える。'] },
  { name: '火のそば', line: '寒い夜は、火だけが頼り。', season: 3, look: 0, kinds: ['hibachi', 'bench', 'amazake', 'yukiakari'], start: 20, sky: ['fine', 'early', 'fine'], say: ['霜の降りた庭。火から三升離れたら、もう誰も足を止めない。', '火を先に置いて、そのまわりを考える。'] },
  { name: '雪の橋', line: '雪をかいた所が、道になる。', season: 3, look: 1, kinds: ['hibachi', 'takibi', 'yane', 'bench', 'plank'], start: 22, sky: ['snow', 'snow', 'fine'], say: ['二晩つづけて、雪。掃ける数は、いつもの倍。', 'どこを掃くかで、誰がどこを通るかが決まる。'] },
  { name: '皆の集まる夜', line: '最後の面。頼みが、いちばん多い。', season: 3, look: 2, kinds: ['takibi', 'amazake', 'lamp', 'bench', 'board', 'gate', 'hedge'], start: 26, sky: ['early', 'snow', 'fine'], say: ['森の奥の、いちばん古い切り株に、大勢が集まる。', '三晩で、できるだけ多くの二人を。'] },
];
export const NIGHTS = 3;
export interface Found { land: number; days: readonly Day[]; /** 叶う手 */ key: readonly { swept: readonly number[]; ops: readonly Op[] }[] }
export const FOUND = data as unknown as readonly Found[];
/** 材は稼げず、一晩に一つだけ戻る。三段も人手の稼ぎも無い */
export const bookOf = (p: Plot, land: number, days: readonly Day[]): Book => ({ ...RULES, things: Object.fromEntries(p.kinds.map((k) => [k, THINGS[k]])), lands: [land], days, start: p.start, cap: p.start, stages: 9, prize: 0, hand: 99, helpers: 1, pay: { guest: 99, talk: 1 } });
export const need = (season: Season, sky: Day['sky']): Day['need'] => (season === 3 ? 'warm' : season === 2 && sky === 'early' ? 'light' : sky === 'hot' ? 'shade' : undefined);
export function plot(n: number): Game { const p = PLOTS[n]!, f = FOUND[n]!, book = bookOf(p, f.land, f.days); return { id: 'kadai', book, store: `${KADAI}.${n}`, name: p.name, season: () => p.season, label: (d) => `${p.name} ${nights(Math.min(NIGHTS, d + 1))}`, look: () => p.look, letters: [{ who: '帳面', text: p.say }, { who: '帳面', text: ['二晩め。ゆうべの踏み跡が、草に残っている。'] }, { who: '帳面', text: ['三晩め。今夜で、しまい。'] }], begin: () => start(book, p.look) }; }
/** 社の景色の面だけ、祠が初めから建っている */
export const start = (b: Book, look: number): Toshi => ({ ...begin(b), lean: look ? null : 0, moss: 1 });
/** 叶えた頼みの数 */
export const kept = (s: Pick<Toshi, 'past'>) => s.past.reduce((a, p) => a + p.got.filter((v) => v === 2).length, 0), asked = (n: number) => FOUND[n]!.days.reduce((a, d) => a + d.asks.length, 0);
/** 面ごとの、いちばん多く叶えた数 */
export const best = (): Readonly<Record<string, number>> => { const v = pull(KADAI); return typeof v === 'object' && v !== null ? Object.fromEntries(Object.entries(v).filter((q): q is [string, number] => Number.isInteger(q[1]) && (q[1] as number) >= 0 && Number(q[0]) < PLOTS.length)) : {}; };
export const note = (n: number, v: number) => { const b = best(); if (v > (b[n] ?? -1)) push(KADAI, { ...b, [n]: v }); };
