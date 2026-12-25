/** 金継ぎの話。店を開く前の短い導入と、初めての節目に挟む一場面。どれも押せば進み、飛ばせる */
import { useEffect, useRef, useState } from 'react';
import type { L } from '../engine';
import { say, t } from './i18n';
import { SPAN, draw, type Beat } from './kintsugi';
import { useSettings } from './settings';
import { sfx } from './sound';
import { useStore, type TaleId } from './store';

const l = (ja: string, en: string): L => ({ ja, en });
/** ここに書く文化の話は、docs/SOURCES.md で裏づけの取れたものだけ */
const TALES: Record<TaleId, { beat: Beat; text: L }[]> = {
  intro: [
    { beat: 'fall', text: l('器は、\nいつか割れる。', 'In time,\nevery vessel breaks.') },
    { beat: 'join', text: l('割れた器を捨てずに、\n漆で継ぐ。', 'Instead of throwing it away,\nit is joined with lacquer.') },
    { beat: 'gold', text: l('継ぎ目に、\n金を蒔く。', 'Gold is dusted\nalong the seams.') },
    { beat: 'view', text: l('傷を隠さず、\n「景色」と呼んで楽しむ。\n――金継ぎ。', 'The scar is not hidden.\nIt is enjoyed as a landscape, keshiki.\nThis is kintsugi.') },
  ],
  urushi: [{ beat: 'cure', text: l('漆は、水が抜けて乾くのではない。\n湿り気の中で、ゆっくり固まる。\n雨の日ほど、早い。', 'Lacquer does not dry by losing water.\nIt hardens slowly in damp air,\nand fastest on a rainy day.') }],
  keshiki: [{ beat: 'view', text: l('金の線を川の流れに見立て、\n茶人は、割れた器に\n新しい景色を見た。', 'Tea masters saw a flowing river\nin the golden line,\na new landscape in a broken bowl.') }],
  yobi: [{ beat: 'yobi', text: l('足りない所に、\nよその器のかけらを迎える。\n「呼継ぎ」という。', 'Where a piece is missing,\na shard of another vessel is welcomed in.\nThis is yobitsugi.') }],
};
const CUES: Record<Beat, readonly (readonly [number, () => void])[]> = { fall: [[1.72, () => sfx.shatter()]], join: [[1.6, () => sfx.snap()], [2.6, () => sfx.snap()], [3.7, () => sfx.snap()], [4, () => sfx.dip()]], cure: [[0.9, () => sfx.door()]], gold: [[0.9, () => sfx.pick()], [1.9, () => sfx.pick()], [2.9, () => sfx.pick()], [4.8, () => sfx.full()]], view: [[0.5, () => sfx.done()]], yobi: [[2.9, () => sfx.snap()], [4.9, () => sfx.full()]] };

export function Tale() { const st = useStore(); return st.tale ? <Play key={st.tale} id={st.tale} /> : null; }
function Play({ id }: { id: TaleId }) {
  const st = useStore(), { motion, lang } = useSettings(), list = TALES[id], [n, setN] = useState(0), pad = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), { beat, text } = list[n]!, last = n === list.length - 1, next = useRef(() => undefined as void);
  next.current = () => { if (last) st.endTale(); else { sfx.page(); setN(n + 1); } };
  useEffect(() => { box.current?.focus({ preventScroll: true }); const key = (e: KeyboardEvent) => { e.stopImmediatePropagation(); if (e.key === 'Escape') { e.preventDefault(); st.endTale(); } else if ((e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); if (!e.repeat) next.current(); } }; addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true); }, [st]);
  useEffect(() => {
    const c = pad.current!, g = c.getContext('2d')!; let raf = 0, was = performance.now(), at = 0, cue = 0;
    const size = () => { const d = Math.min(1.5, devicePixelRatio || 1); c.width = Math.round(innerWidth * d); c.height = Math.round(innerHeight * d); draw(g, c.width, c.height, beat, at, !motion); };
    // 重い時に場面が飛ばないよう、一枚で進む時間に上限を置く
    const step = (now: number) => { at += Math.min(0.06, (now - was) / 1000); was = now; const q = CUES[beat]; while (cue < q.length && at >= q[cue]![0]) q[cue++]![1](); draw(g, c.width, c.height, beat, at, false); if (at >= SPAN[beat] && !last) { next.current(); return; } raf = requestAnimationFrame(step); };
    size(); addEventListener('resize', size); if (motion) raf = requestAnimationFrame(step); return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); };
  }, [beat, motion, last]);
  return (
    <div className={`tale is-${lang}`} role="dialog" aria-modal="true" aria-label={t('taleHead')} tabIndex={-1} ref={box} onClick={() => next.current()}>
      <canvas ref={pad} aria-hidden="true" /><p key={n} className="tale-text" aria-live="polite">{say(text)}</p>
      <footer onClick={(e) => e.stopPropagation()}>{list.length > 1 && <span aria-hidden="true">{list.map((_, i) => <i key={i} className={i <= n ? 'on' : ''} />)}</span>}{!last && <button type="button" className="plain" data-skip onClick={() => st.endTale()}>{t('skip')}</button>}<button type="button" className="go" data-tale onClick={() => next.current()}>{t(last ? (id === 'intro' && st.mode === 'play' ? 'taleOpen' : 'taleEnd') : 'taleNext')}</button></footer>
    </div>
  );
}
