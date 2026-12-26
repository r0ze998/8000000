/** 金継ぎの話。店を開く前の短い導入と、初めての節目に挟む一場面。絵は三次元の舞台（scene/TaleSet）が見せ、ここは時計と字と音を受け持つ */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { L } from '../engine';
import { say, t } from './i18n';
import { stir } from './scene/Beat';
import { DRAW, HIT, GUEST_IN, SEAT, SHINE, SNAP, TAPS, VERSES, brushAt, film, seenAt, verseAt } from './scene/film';
import { taleKit } from './scene/textures';
import { useSettings } from './settings';
import { hushKoto, pluck, rub, sfx } from './sound';
import { useStore, type TaleId } from './store';

const l = (ja: string, en: string): L => ({ ja, en });
/** ここに書く文化の話は、docs/SOURCES.md で裏づけの取れたものだけ。節の数は film の VERSES と揃える */
const WORDS: Record<TaleId, readonly L[]> = {
  intro: [l('器は、\nいつか割れる。', 'In time,\nevery vessel breaks.'), l('割れた器を捨てずに、\n割れ口に漆を塗って、\n合わせる。', 'Instead of throwing it away,\nthe broken edges are coated\nwith lacquer, and joined.'), l('細く引いた漆が\n乾く前に、金を蒔く。', 'A fine line of lacquer is drawn,\nand before it sets,\ngold is dusted on.'), l('乾いたら、磨く。\n金は、そこで初めて光る。', 'Once dry, it is burnished.\nOnly then does the gold shine.'), l('傷を隠さず、\n「景色」と呼んで楽しむ。', 'The scar is not hidden.\nIt is enjoyed as a landscape, keshiki.')],
  urushi: [l('漆は、水が抜けて乾くのではない。\n湿り気の中で、ゆっくり固まる。\n雨の日ほど、早い。', 'Lacquer does not dry by losing water.\nIt hardens slowly in damp air,\nand fastest on a rainy day.'), l('塗っては乾かし、乾かしては塗る。\nほんとうの金継ぎは、三か月ほどかかる。\nこの店の暦では、ほんの幾晩か。', 'Coat, wait, and coat again.\nReal kintsugi takes about three months.\nIn this shop, it is only a few nights.')],
  keshiki: [l('金の線を川の流れに見立て、\n茶人は、割れた器に\n新しい景色を見た。', 'Tea masters saw a flowing river\nin the golden line,\na new landscape in a broken bowl.')],
  yobi: [l('足りない所に、\nよその器のかけらを迎える。\n「呼継ぎ」という。', 'Where a piece is missing,\na shard of another vessel is welcomed in.\nThis is yobitsugi.')],
};
/** 導入の結びに出す題と、出る時刻 */
const NAME = l('金継ぎ', 'Kintsugi'), NAMED = 33;
type Cue = readonly [t: number, f: () => void];
const notes = (...n: readonly (readonly [number, number, number?])[]): Cue[] => n.map(([at, i, g]) => [at, () => pluck(i, g)]);
const CUES: Record<TaleId, readonly Cue[]> = {
  intro: [[0.25, () => sfx.hang()], [HIT, () => sfx.burst()], [SEAT - 0.04, () => sfx.peg()], ...SNAP.map((s): Cue => [s - 0.05, () => sfx.snap()]), [DRAW[0] - 0.15, () => sfx.dip()], ...TAPS.map((s): Cue => [s, () => sfx.flick()]), [SHINE[0] + 0.2, () => sfx.glint()], [SHINE[1] - 0.2, () => sfx.full()], [NAMED, () => sfx.done()],
    ...notes([0.5, 0], [1.6, 3], [7.1, 0], [7.9, 1], [9.55, 2], [10.05, 3], [10.55, 4], [11, 5], [11.5, 6], [12.5, 5], [13.3, 4], [14.1, 3], [15, 1], [16.9, 3], [17.75, 4], [18.6, 5], [19.45, 6], [20.3, 7], [23.1, 5], [23.7, 6], [24.3, 7], [25.5, 6], [26.7, 5], [28, 3], [29.2, 4], [29.8, 3], [31.3, 2], [NAMED, 0, 0.09], [NAMED + 0.12, 5, 0.08])],
  urushi: [[5.4, () => sfx.door()], [1.8, () => sfx.drop()], [4.1, () => sfx.drop()], ...notes([0.6, 4], [1.5, 3], [3, 1], [4.6, 0], [7.8, 2], [8.6, 0], [10, 1], [11.2, 3], [12.6, 2], [14, 0])],
  keshiki: [[0.3, () => sfx.glint()], [8.6, () => sfx.done()], ...notes([0.5, 5], [1.1, 6], [1.7, 5], [2.9, 3], [4.1, 4], [4.7, 3], [5.9, 2], [7.4, 3], [8.6, 0, 0.09], [8.7, 5])],
  yobi: [[GUEST_IN - 0.05, () => sfx.snap()], [GUEST_IN + 3.2, () => sfx.full()], ...notes([0.5, 1], [1.4, 2], [2.6, 3], [GUEST_IN, 5], [5, 4], [5.6, 5], [6.8, 6], [8.2, 5], [9.4, 3])],
};

export function Tale() {
  const st = useStore(), id = st.tale, [gone, set] = useState(false), was = useRef(id);
  // 終わった後もしばらく暗幕を残し、店をゆっくり見せる
  useEffect(() => { const w = was.current; was.current = id; if (!w || id) return; set(true); const k = setTimeout(() => set(false), 1300); return () => clearTimeout(k); }, [id]);
  return id ? <Play key={id} id={id} /> : gone ? <div className="tale-veil" aria-hidden="true" /> : null;
}
/** 字を一つずつ灯す。読み上げには、まとまった文を渡す */
function Words({ text, wait = 0 }: { text: string; wait?: number }) {
  const { lang } = useSettings(); let n = 0;
  return <>{text.split('\n').map((line, k) => <span key={k} className="line">{(lang === 'ja' ? [...line] : line.split(/(?<= )/)).map((c, i) => <span key={i} style={{ animationDelay: `${wait + (lang === 'ja' ? 0.085 : 0.16) * n++ + k * 0.3}s` }}>{c}</span>)}</span>)}</>;
}
function Play({ id }: { id: TaleId }) {
  const st = useStore(), { motion, lang } = useSettings(), list = VERSES[id], [n, setN] = useState(0), [dark, setDark] = useState(true), [named, setNamed] = useState(false), box = useRef<HTMLDivElement>(null), busy = useRef(0), cue = useRef(0), last = n === list.length - 1, text = say(WORDS[id][n]!), cues = useRef<Cue[]>([]);
  const seek = useCallback((k: number) => { film.t = motion ? list[k]!.at : list[k]!.still; const q = cues.current.findIndex((c) => c[0] >= film.t); cue.current = q < 0 ? cues.current.length : q; setN(k); setNamed(film.t >= NAMED); stir(1500); }, [list, motion]);
  const leave = useCallback(() => { if (busy.current) return; setDark(true); busy.current = window.setTimeout(() => st.endTale(), motion ? 460 : 60); }, [st, motion]);
  // 次の節へ。暗幕を一息だけ下ろして、続きの頭から見せる
  const next = useRef(() => undefined as void); next.current = () => { if (busy.current) return; if (last) { leave(); return; } if (!film.ready) return; sfx.page(); if (!motion) { seek(n + 1); return; } setDark(true); busy.current = window.setTimeout(() => { busy.current = 0; seek(n + 1); setDark(false); }, 300); };
  useEffect(() => { box.current?.focus({ preventScroll: true }); const key = (e: KeyboardEvent) => { e.stopImmediatePropagation(); if (e.key === 'Escape') { e.preventDefault(); leave(); } else if ((e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); if (!e.repeat) next.current(); } }; addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true); }, [leave]);
  useEffect(() => {
    film.still = !motion; hushKoto(true); let raf = 0, was = performance.now(), open = false, tick = 0; const list2 = [...CUES[id]]; if (id === 'intro') void taleKit().then((k) => { for (const h of k.tumble.hits.slice(2)) list2.push([seenAt(h.t), () => sfx.clink(h.power / 12)]); list2.sort((a, b) => a[0] - b[0]); }); list2.sort((a, b) => a[0] - b[0]); cues.current = list2; seek(0);
    const step = (now: number) => {
      raf = requestAnimationFrame(step); const d = (now - was) / 1000; was = now; if (!film.ready) return; if (!open) { open = true; setDark(false); } if (!motion || busy.current) return;
      // 重い時に場面が飛ばないよう、一枚で進む時間に上限を置く
      film.t += Math.min(0.1, d); const q = cues.current; while (cue.current < q.length && film.t >= q[cue.current]![0]) q[cue.current++]![1](); setN(verseAt(id, film.t)); if (film.t >= NAMED) setNamed(true);
      if (now - tick > 60) { tick = now; const b = brushAt(id, film.t); if (b && b.at > 0.001 && b.at < 0.999) rub('urushi', 1.5, 0.8); }
    };
    raf = requestAnimationFrame(step); return () => { cancelAnimationFrame(raf); clearTimeout(busy.current); hushKoto(false); film.still = false; };
  }, [id, motion, seek]);
  return (
    <div className={`tale is-${lang}${motion ? '' : ' is-still'}`} role="dialog" aria-modal="true" aria-label={t('taleHead')} tabIndex={-1} ref={box} onClick={() => next.current()}>
      <i className={`tale-dark${dark ? ' is-on' : ''}`} aria-hidden="true" /><i className="tale-bars" aria-hidden="true" />
      <div className="tale-words" key={n}><p className="tale-text" aria-live="polite" aria-label={text.replaceAll('\n', lang === 'ja' ? '' : ' ')}><span aria-hidden="true"><Words text={text} wait={n || id !== 'intro' ? 0.35 : 0.8} /></span></p>{id === 'intro' && last && named && <h2 className="tale-name">{say(NAME)}</h2>}</div>
      <footer onClick={(e) => e.stopPropagation()}>{list.length > 1 && <span aria-hidden="true">{list.map((_, i) => <i key={i} className={i <= n ? 'on' : ''} />)}</span>}{!last && <button type="button" className="plain" data-skip onClick={leave}>{t('skip')}</button>}<button type="button" className="go" data-tale onClick={() => next.current()}>{t(last ? (id === 'intro' && st.mode === 'play' ? 'taleOpen' : 'taleEnd') : 'taleNext')}</button></footer>
    </div>
  );
}
