import { tsuchi, type Lack, type Plant } from '../core/tsuchi';
import type { Ending } from './App';
import { End, Head, Say, Shelf } from './bits';
import type { Play } from './play';
import { NAME, SEASONS, type TsuchiPlay } from './tsuchi';

const PLANT: Record<Plant, [string, string]> = { moss: ['苔', '湿り・半分の影'], maple: ['楓', '湿り・一日の日なた'], iris: ['あやめ', '水の中・日なた'], stone: ['石', '水の向きを変える'] };
const LACK: Record<Lack, string> = { dry: '水が足りない', soaked: '水に浸かっている', shade: '影が多い', glare: '日が当たりすぎる', trod: '人に踏まれる' }, WET = ['乾いている', '湿っている', '水の中'] as const, SUN = ['一日じゅう影', '日なたは一刻', '日なたは二刻', '一日じゅう日なた'] as const;
const Grow = ({ n }: { n: number }) => <i className="grow" aria-label={`${n}段`}>{[0, 1, 2].map((k) => <u key={k} className={k < n ? 'on' : ''} />)}</i>;
const Asks = ({ g }: { g: TsuchiPlay }) => <ul className="plots">{g.asks.map((a, i) => <li key={i} className={a.kind}><i>{'一二三'[i]}</i><span><b>囲みの中に、{NAME[a.kind]}</b><small>{PLANT[a.kind][1]}</small></span><Grow n={a.size} /></li>)}</ul>;
export function TsuchiHud({ g, close }: { g: TsuchiPlay; close: (score: number) => Ending }) {
  const top = <Head name="土地を読む" step={g.phase === 'result' ? g.log.length - 1 : g.dawn.round} of={4} unit={SEASONS} />, lens = <><button aria-pressed={g.lens === 'wet'} data-lens="wet" onClick={() => g.see('wet')}>湿り</button><button aria-pressed={g.lens === 'sun'} data-lens="sun" onClick={() => g.see('sun')}>日あたり</button></>, q = g.look === null ? null : g.info(g.look);
  if (g.phase === 'end') return <>{top}<End title={g.score >= 7 ? '水も影も、思うたところへ' : g.score >= 3 ? '土地が、少し応えてくれた' : '土地は、まだ読みはじめたところ'} score={g.score} top={tsuchi.top} unit="頼まれた草木の育ち" end={close(g.score)} rows={g.asks.map((a, i) => [`${'一二三'[i]}・${NAME[a.kind]}`, `${a.size} / 3`] as const)} /></>;
  if (g.phase === 'show') return <>{top}<footer><Say>{SEASONS[g.dawn.round]}が過ぎていく。</Say></footer></>;
  if (g.phase === 'result') return <>{top}<aside className="panel done"><h2>{SEASONS[g.log.length - 1]}のあと</h2><Asks g={g} /><div className="scroll"><ul className="rows">{g.rows.filter((r) => r.kind !== 'stone').map((r, i) => <li key={i} className={r.well ? 'ok' : ''}><b>{NAME[r.kind]}</b><Grow n={r.size} /><small>{r.well ? '根づいた' : LACK[r.lack!]}</small></li>)}</ul></div></aside><footer><div className="tools">{lens}<button className="go big" data-go="next" onClick={() => g.next()}>{g.log.length >= 4 ? '一年をふり返る' : `${SEASONS[g.log.length]}へ`}</button></div></footer></>;
  return <>{top}<aside className="panel"><h2>頼まれごと</h2><Asks g={g} /></aside><footer><Say>{g.note || (g.hold ? `${PLANT[g.hold][0]}を据える升に触れてください。` : q ? `その升は、${WET[q.wet]}。${SUN[q.sun]}。${q.trod ? '人が通る。' : ''}` : g.spare ? `この季節の手は、あと${g.spare}つ。升に触れると、日と水が分かります。` : '据え終わりました。')}</Say><Shelf g={g as unknown as Play<Plant, never>} names={PLANT} /><div className="tools">{lens}{g.laid > 0 && <button data-go="undo" onClick={() => g.undo()}>一つ戻す</button>}<button className={g.spare ? '' : 'go'} data-go="light" onClick={() => g.light()}>季節をすすめる</button></div></footer></>;
}
