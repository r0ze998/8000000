import { useEffect, useMemo, useRef, useState } from 'react';
import type { Card } from '../engine';
import { sfx } from './audio';
import { CardView, useAdvance } from './bits';
import MARKS from './marks.json';
import { ITEM_OPTICS, newAim, Relit, type Frame } from './Relit';
import { itemLayers } from './rooms';
import { ITEMS } from './scene';
import { L } from './lang';

const KIND: Record<Card['kind'], React.ReactNode> = {
  sighting: L(<>朱の下線は、<b>本人しか残さない痕跡</b>。誰のものかは香典帳で確かめられる。</>, <>The red underline marks <b>a trace only one person leaves</b>. Check the Ledger to see whose it is.</>),
  empty: L(<>その刻、その場所には<b>誰もいなかった</b>。いたと言い張る者がいれば、嘘だ。</>, <><b>No one was there</b> at that hour. Anyone who insists they were is lying.</>),
  slip: L(<>昨夜、<b>本当に起きたこと</b>。体験したふりをする者を、これで斬れる。</>, <><b>What really happened</b> last night. Use it to cut down anyone who only pretends to have been there.</>),
  body: L(<>人間の体なら、<b>必ず残るはずのもの</b>。残さなかった者がいる。</>, <>Something <b>every human body leaves behind</b>. Someone did not.</>),
  word: L(<>その者が、<b>自分の口で言ったこと</b>。ほかの者の言葉と、食い違うかもしれない。</>, <><b>Something they said themselves</b>. It may not agree with what someone else says.</>),
};
const W = 1200, H = 900;

/** 見つけた物を手に取り、灯りを近づけて決め手を探す */
export function Inspect({ card, onClose }: { card: Card; onClose: () => void }) {
  const [step, setStep] = useState<'seek' | 'found' | 'card'>('seek');
  const [ready, setReady] = useState(false);
  const mark = (MARKS as unknown as Record<string, [number, number]>)[card.art] ?? [0.5, 0.5];
  const info = ITEMS[card.art]!;
  const layers = useMemo(() => itemLayers(card.art), [card.art]);
  const aim = useRef({ ...newAim(), light: [mark[0] > 0.5 ? 0.16 : 0.84, 0.3] as [number, number], bright: 1.05 });
  const ring = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const heat = useRef(0);
  const auto = useRef(false);
  const now = useRef(step); now.current = step;
  const view = useRef<Frame | null>(null);

  const find = () => {
    if (now.current !== 'seek') return;
    now.current = 'found'; setStep('found'); sfx.find();
    aim.current.zoom = 1.42; aim.current.focus = mark; aim.current.light = mark; aim.current.bright = 1.12; aim.current.look = [0, 0];
  };
  useEffect(() => {
    if (step !== 'found') return;
    const id = setTimeout(() => {
      setStep('card'); sfx.card();
      aim.current.zoom = 1.1; aim.current.focus = [0.5, 0.5]; aim.current.bright = 0.62;
    }, 1350);
    return () => clearTimeout(id);
  }, [step]);
  const frame = (f: Frame) => {
    view.current = f;
    const d = Math.hypot(f.light[0] - mark[0], (f.light[1] - mark[1]) * 0.75);
    const near = d < 0.062;
    if (now.current === 'seek') {
      const was = heat.current;
      heat.current = Math.max(0, Math.min(1, was + (near ? f.dt / 460 : -f.dt / 300)));
      if (was === 0 && near) sfx.near();
      if (heat.current >= 1) find();
    }
    const [x, y] = f.place(mark[0], mark[1]);
    const r = ring.current;
    if (r) { r.style.transform = `translate(${x * W}px,${y * H}px)`; r.style.setProperty('--p', String(heat.current)); }
  };
  const move = (e: React.PointerEvent) => {
    if (step !== 'seek' || auto.current || !box.current || !view.current) return;
    const b = box.current.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
    aim.current.light = view.current.pick(Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, y)));
    aim.current.look = [x - 0.5, y - 0.5];
  };
  // 決定キーなら、灯りがひとりでに決め手へ向かう
  useAdvance(() => {
    if (step === 'seek') { auto.current = true; aim.current.light = mark; }
    if (step === 'card') onClose();
  }, ready);

  return (
    <div className={`inspect ${step}`} onPointerMove={move} onPointerDown={move} onClick={() => { if (step === 'card') onClose(); }}>
      <div className="obj" ref={box}>
        <Relit layers={layers} optics={ITEM_OPTICS} width={W} height={H} aim={aim.current} onFrame={frame} onReady={() => setReady(true)} />
        <div className="mark" ref={ring}><i /><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" pathLength={1} /></svg></div>
      </div>
      {step === 'seek' && <div className="seekhint"><small>{info.place}</small><h3>{card.name}</h3><p>{L('灯りを近づけ、決め手を探す', 'Bring the light closer and find the telling detail')}</p></div>}
      {step === 'found' && <div className={`markname ${mark[1] > 0.6 ? 'up' : ''}`}><i className="brush" /><b>{info.mark}</b></div>}
      {step === 'card' && <div className="gain"><CardView card={card} big /><div><h3>{L('札を得た', 'Card obtained')}</h3><p className="n">{KIND[card.kind]}</p></div></div>}
    </div>
  );
}
