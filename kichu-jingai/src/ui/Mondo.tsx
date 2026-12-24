import { useEffect, useMemo, useRef, useState } from 'react';
import { mondoRank, PEOPLE, type MondoRank, type PersonId } from '../engine';
import { setMusic, sfx, voice } from './audio';
import { VOICE } from './banter';
import { Portrait } from './bits';
import { useSettings } from './settings';
import { L } from './lang';

/** 拍の長さと、言い逃れが飛んでくる拍の並び。最後は間を置いて一つ */
const BEAT = 440, LEAD = 5, NOTES = [0, 2, 4, 5, 7, 8, 9, 12];
/** 打ち返せる幅（ミリ秒）。前後どちらにも同じだけ */
const GOOD = 165, PERFECT = 75, FLY = 3;

/**
 * 木魚問答。最後の嘘を剥がされた者が、言い逃れを拍に乗せて投げてくる。
 * 輪が札に重なる拍で打てば、言葉が割れる。読み上げの速さではなく、間合いの勝負にする。
 */
export function Mondo({ who, onDone }: { who: PersonId; onDone: (r: MondoRank) => void }) {
  const { relaxed } = useSettings();
  const k = relaxed ? 1.45 : 1, beat = BEAT * k, good = GOOD * k;
  const words = VOICE[who].excuse;
  const t0 = useRef(performance.now() + 700);
  const [, frame] = useState(0);
  const [res, setRes] = useState<(null | 'perfect' | 'good' | 'miss')[]>(() => NOTES.map(() => null));
  const live = useRef(res);
  const [end, setEnd] = useState<MondoRank | null>(null);
  const [jolt, setJolt] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  const due = useMemo(() => NOTES.map((n) => (n + LEAD) * beat), [beat]);

  const mark = (i: number, v: 'perfect' | 'good' | 'miss') => {
    live.current = live.current.map((x, j) => (j === i ? v : x));
    setRes(live.current);
    if (v === 'miss') sfx.clang(); else { sfx.parry(v === 'perfect'); setJolt((x) => x + 1); }
  };
  useEffect(() => {
    setMusic('off');
    let id = 0, last = -1, over = false;
    const tick = (now: number) => {
      const t = now - t0.current, b = Math.floor(t / beat);
      if (b > last && t >= 0) { last = b; sfx.beat(b % 4 === 0); const n = NOTES.indexOf(b - LEAD + FLY); if (n >= 0) voice(who); }
      due.forEach((d, i) => { if (!live.current[i] && t > d + good) mark(i, 'miss'); });
      if (!over && live.current.every(Boolean)) {
        over = true;
        setTimeout(() => {
          const r = mondoRank(live.current.filter((x) => x !== 'miss').length, NOTES.length);
          setEnd(r); if (r === 'fail') sfx.miss(); else sfx.slam();
          setTimeout(() => done.current(r), 1500);
        }, 420);
      }
      frame((x) => x + 1);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const hit = () => {
    if (end) return;
    const t = performance.now() - t0.current;
    const i = due.findIndex((d, j) => !live.current[j] && Math.abs(t - d) <= good);
    if (i < 0) { sfx.swing(); return; }
    mark(i, Math.abs(t - due[i]!) <= PERFECT * k ? 'perfect' : 'good');
  };
  const cb = useRef(hit);
  cb.current = hit;
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); cb.current(); } };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, []);

  const t = performance.now() - t0.current, hits = res.filter((x) => x && x !== 'miss').length;
  const next = due.findIndex((_, i) => !res[i]);
  const ring = next < 0 ? 0 : Math.max(0, Math.min(1, (due[next]! - t) / (FLY * beat)));
  return (
    <div className={`mondo ${end ? `ended r-${end}` : ''}`} onPointerDown={() => cb.current()} data-due={next < 0 ? '' : t0.current + due[next]!}>
      <div className="lines" /><div className="cam" key={jolt}><Portrait id={who} expr={end && end !== 'fail' ? 'panic' : hits >= 5 ? 'shaken' : 'angry'} talking={!end && next >= 0} /></div>
      <h3>{L('木魚問答', 'LAST EXCUSES')}<small>{L('輪が重なる拍で、打ち返せ', 'Strike when the ring closes')}</small></h3>
      <div className="gate"><i className="rim" /><i className="ring" style={{ scale: 1 + ring * 2.6, opacity: next < 0 || end ? 0 : 1 - ring * 0.7 }} /></div>
      {due.map((d, i) => {
        const p = 1 - (d - t) / (FLY * beat), r = res[i];
        if (p < 0 || (r && t > d + 700)) return null;
        // 口元から打点へ。奥から手前へ迫る
        const q = Math.min(1.12, p), x = 1010 - 610 * q, y = 330 + 150 * q - Math.sin(Math.PI * Math.min(1, q)) * (i % 2 ? 130 : -60), s = 0.25 + 0.75 * q;
        return <div key={i} className={`word ${r ?? ''}`} style={r ? { left: 400, top: 480 } : { left: x, top: y, scale: s, rotate: `${(1 - q) * (i % 2 ? 30 : -30) - 5}deg` }}><b>{words[i]}</b>{r && r !== 'miss' && <em>{r === 'perfect' ? L('喝', 'PERFECT') : L('斬', 'HIT')}</em>}</div>;
      })}
      <div className="tallyb">{res.map((x, i) => <i key={i} className={x ?? ''} />)}</div>
      <div className="who">{PEOPLE[who].name}</div>
      {end && <div className="over"><b>{end === 'all' ? L('総打ち', 'ALL HIT') : end === 'pass' ? L('論破', 'BROKEN') : L('押された', 'PUSHED BACK')}</b><span>{end === 'all' ? L('数珠がひとつ、戻った', 'One bead returns') : end === 'pass' ? L('言い逃れは尽きた', 'No excuses left') : L('数珠がひとつ、弾けた', 'One bead bursts')}</span></div>}
    </div>
  );
}
