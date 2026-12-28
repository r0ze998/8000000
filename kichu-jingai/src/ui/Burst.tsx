import { memo, type CSSProperties } from 'react';
import type { PersonId } from '../engine';
import { Portrait } from './bits';
import type { Expr } from './portraits';
import type { Shock as Kind } from './story';
import './burst.css';

/** 登場と衝撃の、一度きりの仕掛け。すべて飾りで、入力は受けない */

const v = (o: Record<string, string | number>) => o as CSSProperties;
/** 毎回同じ形になる乱数。絵の検証がしやすいように */
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** 中心から枝分かれして走るひび */
function cracks(seed: number, arms: number, reach: number): string[] {
  const r = dice(seed), out: string[] = [];
  for (let i = 0; i < arms; i++) {
    let a = (i / arms) * Math.PI * 2 + (r() - 0.5) * 0.4, x = 0, y = 0, d = `M0 0`;
    const n = 5 + Math.floor(r() * 3), len = reach * (0.6 + r() * 0.5);
    for (let k = 0; k < n; k++) {
      a += (r() - 0.5) * 0.55; x += Math.cos(a) * len / n; y += Math.sin(a) * len / n; d += `L${x.toFixed(0)} ${y.toFixed(0)}`;
      if (k > 0 && r() < 0.55) { const b = a + (r() < 0.5 ? 0.8 : -0.8), l = len / n * (0.6 + r()); out.push(`M${x.toFixed(0)} ${y.toFixed(0)}l${(Math.cos(b) * l).toFixed(0)} ${(Math.sin(b) * l).toFixed(0)}`); }
    }
    out.push(d);
  }
  return out;
}
const FLOOR = cracks(11, 11, 760), GLASS = cracks(29, 13, 1150), FACE = cracks(5, 9, 520);
const web = (() => { // 蜘蛛の巣。縦糸と、たるんだ横糸
  const R = 620, spokes = 12, at = (i: number, r: number) => [Math.cos((i / spokes) * Math.PI * 2 + 0.2) * r, Math.sin((i / spokes) * Math.PI * 2 + 0.2) * r] as const, out: string[] = [];
  for (let i = 0; i < spokes; i++) { const [x, y] = at(i, R); out.push(`M0 0L${x.toFixed(0)} ${y.toFixed(0)}`); }
  for (const r of [90, 175, 270, 375, 490]) { let d = ''; for (let i = 0; i <= spokes; i++) { const [x, y] = at(i, r), [cx, cy] = at(i - 0.5, r * 0.84); d += i ? `Q${cx.toFixed(0)} ${cy.toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)}` : `M${x.toFixed(0)} ${y.toFixed(0)}`; } out.push(d); }
  return out;
})();
const Lines = ({ d, className, step = 0.012 }: { d: string[]; className: string; step?: number }) => (
  <svg className={className} viewBox="-800 -450 1600 900">{d.map((p, i) => <path key={i} d={p} pathLength={1} style={{ animationDelay: `${i * step}s` }} />)}</svg>
);
const many = (n: number, seed: number, f: (r: () => number, i: number) => CSSProperties) => { const r = dice(seed); return Array.from({ length: n }, (_, i) => <i key={i} style={f(r, i)} />); };

/** 立ち絵の後ろ（back）と前（front）に置く、その人だけの登場の仕掛け */
export const Entrance = memo(function Entrance({ who, left, layer }: { who: PersonId; left?: boolean; layer: 'back' | 'front' }) {
  const back = layer === 'back';
  const body = {
    soichi: back ? <><Lines d={FLOOR} className="floor" step={0.003} /><b className="ringo" /><b className="ringo two" /></> : <div className="dust">{many(16, 3, (r) => v({ '--x': `${(r() - 0.5) * 1100}px`, '--y': `${-60 - r() * 330}px`, '--s': 0.5 + r() * 1.3, animationDelay: `${0.12 + r() * 0.1}s` }))}</div>,
    renji: <div className={`cards ${layer}`}>{many(back ? 9 : 5, back ? 7 : 13, (r, i) => v({ '--x': `${-300 - r() * 900}px`, '--y': `${-330 + r() * 520}px`, '--r': `${(r() - 0.5) * 1400}deg`, '--s': back ? 0.6 + r() * 0.3 : 1 + r() * 0.5, '--h': i % 3, animationDelay: `${r() * 0.35}s` }))}</div>,
    hisako: back ? <Lines d={web} className="web" step={0.045} /> : <div className="veils"><i /><i /></div>,
    chiyo: back ? <><div className="loom"><Portrait id="chiyo" /></div><div className="reek">{many(6, 9, (r, i) => v({ left: `${8 + i * 15 + r() * 6}%`, animationDelay: `${r() * 0.5}s` }))}</div></> : null,
    makabe: back ? null : <><div className="slats">{many(9, 2, (_, i) => v({ '--d': i % 2 ? 1 : -1, animationDelay: `${0.16 + i * 0.028}s` }))}</div><b className="glint" /></>,
    haitani: back ? <div className="lampglow" /> : <div className="fusuma"><i /><i /></div>,
    hina: back ? <div className="pops">{many(10, 21, (r) => v({ '--x': `${(r() - 0.5) * 900}px`, '--y': `${(r() - 0.5) * 640}px`, '--s': 0.5 + r(), animationDelay: `${0.12 + r() * 0.2}s` }))}</div> : <><div className="finder"><i /><i /><i /><i /></div><b className="shutter" /></>,
  }[who];
  return body && <div className={`ent ent-${who} ${left ? 'left' : ''}`} aria-hidden>{body}</div>;
});

/** 名前を一字ずつ打ち込む。読み上げと検証のため、文字の並びは変えない */
export const Stamped = ({ text, from = 0.32, step = 0.055 }: { text: string; from?: number; step?: number }) => <>{[...text].map((c, i) => (c.trim() ? <span key={i} className="stamped" style={{ animationDelay: `${from + i * step}s` }}>{c}</span> : c))}</>;

/** 場面を揺るがす一撃。story の shock で指定する */
export function Shock({ kind }: { kind: Kind }) {
  return (
    <div className={`shock s-${kind}`} aria-hidden>
      {kind === 'crack' && <><Lines d={GLASS} className="glass" step={0.0012} /><b className="ringo" /></>}
      {kind === 'tear' && many(11, 17, (r, i) => v({ top: `${i * 9 + r() * 3}%`, height: `${2 + r() * 6}%`, '--x': `${(r() - 0.5) * 420}px`, animationDelay: `${r() * 0.22}s` }))}
      {kind === 'drain' && <><u /><s /></>}
      {kind === 'pulse' && <><u /></>}
      {kind === 'point' && <><u /><b className="ringo" /><b className="ringo two" /></>}
    </div>
  );
}

/** 正体が割れる。顔が帯に裂けてずれ、目もとからひびが走る */
export function Shatter({ who, expr, left, deep }: { who: PersonId; expr?: Expr; left?: boolean; deep?: boolean }) {
  return <>
    <div className={`shatter of-${who} ${left ? 'left' : ''} ${deep ? 'deep' : ''}`} aria-hidden>
      {Array.from({ length: 7 }, (_, i) => <div key={i} className="band" style={v({ '--a': `${i * 14.3}%`, '--b': `${100 - (i + 1) * 14.3}%`, '--x': `${(i % 2 ? 1 : -1) * (70 + ((i * 37) % 90))}px`, animationDelay: `${(i * 3) % 7 * 0.018}s` })}><Portrait id={who} expr={expr} /></div>)}
      <Lines d={FACE} className="facecrack" step={0.012} />
    </div>
    <Shock kind="tear" />
  </>;
}

/** 数珠が切れて弾け飛ぶ */
export const BeadBurst = () => <div className="beadburst" aria-hidden>{many(26, 31, (r) => { const a = r() * Math.PI * 2, d = 360 + r() * 720; return v({ '--x': `${Math.cos(a) * d}px`, '--y': `${Math.sin(a) * d * 0.6 - 160}px`, '--s': 0.6 + r() * 1.3, animationDelay: `${r() * 0.05}s` }); })}</div>;
