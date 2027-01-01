import { kei, type Prop, type Wish } from '../core/kei';
import { DOORS } from '../core/land';
import type { Ending } from './App';
import { INK } from './ashi';
import { End, Head, Say, Shelf } from './bits';
import type { KeiPlay } from './kei';
import type { Play } from './play';

const WHO = ['菓子屋の隠居', '写真好きの学生', '散歩の老夫婦'] as const;
const WISH: Record<Wish, [string, string]> = { hush: ['ふっと現れる', '三間ほどに近づくまで、社は見えんほうがええ'], clear: ['ずっと見えている', '七足は、社が見えてると安心や'], gate: ['鳥居におさまる', '鳥居の中に、社がおさまって見えたい'], hill: ['山が重なる', '社のうしろに、山が重なる所が二足ほしい'], turn: ['折れて進む', '三度は折れて、景色が変わってほしい'], lamps: ['灯りをたどる', 'どこに居ても、次の灯籠が見えてほしい'] };
const PROP: Record<Prop, [string, string]> = { sapling: ['若木', '道も目も山も塞ぐ'], hedge: ['生け垣', '道と目を塞ぐ'], gate: ['鳥居', 'くぐれる。人を寄せる'], lamp: ['石灯籠', '四間先から見える'] };
function Folk({ g, seen, live }: { g: KeiPlay; seen: readonly (readonly boolean[])[]; live: boolean }) { return (<ul className="folk">{g.now.folk.map((f, k) => <li key={k}><div><i className="dot" style={{ background: INK[k] }}>{'鳥路川'[k]}</i><span><b>{WHO[k]}</b><small>{DOORS[k]}から</small></span>{live && <button data-walk={k} onClick={() => g.preview(k)}>この目で歩く</button>}</div>{f.wishes.map((w, i) => <p key={w} className={seen[k]?.[i] ? 'ok' : ''}><b>{seen[k]?.[i] ? '◎' : '・'}{WISH[w][0]}</b><small>{live ? WISH[w][1] : g.because(k, w)}</small></p>)}</li>)}</ul>); }
export function KeiHud({ g, close }: { g: KeiPlay; close: (score: number) => Ending }) {
  const top = <Head name="景を組む" step={g.phase === 'result' ? g.last.length - 1 : g.dawn.round} of={3} unit={['一日目', '二日目', '三日目']} />;
  if (g.phase === 'end') return <>{top}<End title={g.score >= 5 ? '歩くたび、ええ景色やと言われた' : g.score >= 3 ? '足を止める所が、できてきた' : '道は、まだ読みはじめたところ'} score={g.score} top={kei.top} unit="かなった眺め" end={close(g.score)} rows={g.last.map((s, i) => [`${'一二三'[i]}日目`, `${s.flat().filter(Boolean).length}つ`] as const)} /></>;
  if (g.who !== null) { const v = g.views[g.who]!, q = g.sight!; return <>{top}<footer className="walk"><Say>{WHO[g.who]}の目。{q.shrine ? (q.gate ? '鳥居の中に、社がある。' : q.hill ? '社のうしろに、山。' : '社が見える。') : '社は、まだ見えない。'}</Say><ol className="steps" aria-hidden="true">{v.map((s, i) => <li key={i} className={`${s.shrine ? 'see' : ''} ${i === Math.min(v.length - 1, Math.floor(g.u)) ? 'now' : ''}`} />)}</ol><div className="tools"><button data-go="skip" onClick={() => g.leave()}>{g.phase === 'show' ? '次へ' : '見下ろしに戻る'}</button></div></footer></>; }
  if (g.phase === 'show') return <>{top}<footer><Say>夕方になる。三人が、歩き出す。</Say></footer></>;
  if (g.phase === 'result') return <>{top}<aside className="panel done"><h2>三人の、歩いたあと</h2><div className="scroll"><Folk g={g} seen={g.seen} live={false} /></div></aside><footer><div className="tools"><button className="go big" data-go="next" onClick={() => g.next()}>{g.last.length >= 3 ? '三日をふり返る' : '次の朝へ'}</button></div></footer></>;
  return <>{top}<aside className="panel"><h2>三人の見たい眺め</h2><div className="scroll"><Folk g={g} seen={g.seen} live /></div></aside><footer><Say>{g.note || (g.hold ? `${PROP[g.hold][0]}を据える升に触れてください。` : g.spare ? `今日据えられるのは、あと${g.spare}つ。印と点線は、朝の姿のまま。` : '据え終わりました。')}</Say><Shelf g={g as unknown as Play<Prop, never>} names={PROP} /><div className="tools">{g.laid > 0 && <button data-go="undo" onClick={() => g.undo()}>一つ戻す</button>}<button className={g.spare ? '' : 'go big'} data-go="light" onClick={() => g.light()}>三人を迎える</button></div></footer></>;
}
