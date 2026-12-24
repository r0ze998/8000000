import { useState } from 'react';
import type { PersonId } from '../engine';
import { sfx, unlockAudio } from './audio';
import { Portrait, useAdvance, useTypewriter } from './bits';
import { Motes } from './fx';
import { SettingsPanel } from './Panels';
import { portraitUrl } from './portraits';
import { roomUrl, stageUrl } from './rooms';

const CAST: [PersonId, number, number, number][] = [
  ['makabe', 70, 255, 560], ['haitani', 770, 176, 590], ['soichi', 330, 170, 640], ['chiyo', 775, -60, 560],
  ['renji', -2, -6, 600], ['hisako', 470, 10, 640], ['hina', 235, -44, 590],
];

/** 題字。HUMAN だけを斬り、裂け目からAIの色を覗かせる */
function Logo() {
  const human = (fill: string) => <text x="0" y="488" fontSize="236" textLength="500" lengthAdjust="spacingAndGlyphs" fill={fill}>HUMAN</text>;
  return (
    <svg viewBox="0 0 500 500" aria-hidden>
      <defs>
        <linearGradient id="lgR" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stopColor="#ff4a44" /><stop offset=".5" stopColor="#d00f2a" /><stop offset="1" stopColor="#74031a" /></linearGradient>
        <linearGradient id="lgK" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stopColor="#3a2433" /><stop offset=".45" stopColor="#120a10" /><stop offset="1" stopColor="#050204" /></linearGradient>
        <clipPath id="up"><path d="M-40 260H540V350L-40 420Z" /></clipPath><clipPath id="dn"><path d="M-40 420L540 350V520H-40Z" /></clipPath>
        <clipPath id="gap"><path d="M-40 405L540 335V366L-40 436Z" /></clipPath>
      </defs>
      <text x="0" y="210" fontSize="236" textLength="500" lengthAdjust="spacingAndGlyphs" fill="url(#lgK)">GUILTY</text>
      <g className="slit" clipPath="url(#gap)">{human('#19f0ff')}</g>
      <g clipPath="url(#up)" transform="translate(-7 -5)">{human('url(#lgR)')}</g>
      <g clipPath="url(#dn)" transform="translate(9 6)">{human('url(#lgR)')}</g>
      <path d="M-26 424L528 356" stroke="#19f0ff" strokeWidth="2.5" className="slit" />
      <g transform="translate(250 250)"><path d="M-250 0H-58M58 0H250" stroke="#120a10" strokeWidth="5" /><text textAnchor="middle" y="21" fontSize="52" letterSpacing="8" x="4" fill="#120a10">IS</text></g>
    </svg>
  );
}

export function Title({ onStart, seed }: { onStart: () => void; seed: number | null }) {
  const [opt, setOpt] = useState(false);
  return (
    <div className="title">
      <div className="key" style={{ backgroundImage: `url("${stageUrl('title')}")` }} />
      <div className="cast" aria-hidden>
        {CAST.map(([p, x, b, h], i) => (
          <div key={p} style={{ left: x, bottom: b, height: h, filter: i < 4 ? 'brightness(.6)' : undefined, animationDelay: `${i * 0.07}s` }}><Portrait id={p} /></div>
        ))}
      </div>
      <div className="veil" /><Motes kind="petal" n={34} />
      <div className="paper"><h1 aria-label="GUILTY IS HUMAN"><Logo /></h1><i className="cord" /></div>
      <div className="tag">罪だけが、お前の人間証明。</div>
      <nav>
        <button type="button" className="btn red" autoFocus onClick={() => { unlockAudio(); sfx.bigBell(); onStart(); }}>通夜に参列する</button>
        <button type="button" className="btn sub" onClick={() => setOpt(true)}>設定</button>
      </nav>
      <div className="foot">{seed !== null ? `事件番号 ${seed}` : '1事件 約15分'}　／　音が出ます</div>
      {opt && <SettingsPanel onClose={() => setOpt(false)} />}
    </div>
  );
}

const WILL = [
  '……映っているか。黒椿玄蔵だ。これが流れているなら、わしは死んでおる。',
  'まずは祝いの言葉を。おめでとう。わしを殺した者が、その座敷にいる。',
  '残したのは八人。弁護士も執事も、先月わしの籍に入れた。全員が親族で、全員が相続人だ。',
  'ところが調べさせて分かった。親族のうち一人は、遺産のために人間になりすましたAIだ。',
  'わしが死んだ刻、他の者が何をしていたかは知っておる。悪事だ。この家の夜は、昔からそうだった。',
  'だから皆、嘘をつく。剥がしてみろ。罪の出てこぬ者が、人ではない。',
  '罪だけが、人間の証明だ。朝までに見抜けねば、屋敷ごと焼ける仕掛けにしてある。',
  '……さあ、泣け。通夜だろう。',
];

export function Will({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const tw = useTypewriter(WILL[i]!, 30);
  const next = () => {
    if (!tw.done) return tw.finish();
    sfx.ok();
    if (i + 1 < WILL.length) setI(i + 1); else onDone();
  };
  useAdvance(next);
  return (
    <div className="will" onClick={next}>
      <div className="room" style={{ backgroundImage: roomUrl('butsuma') }} />
      <div className="tv">
        <div className="scene" style={{ backgroundImage: roomUrl('hanare') }} /><img src={portraitUrl('genzo')} alt="黒椿玄蔵" draggable={false} />
        <div className="bar" /><div className="rec">遺言</div>
      </div>
      <div className="talkbox narr"><p aria-live="polite">{tw.shown}<span className="ghost">{WILL[i]!.slice(tw.shown.length)}</span></p><i className={`more ${tw.done ? 'on' : ''}`}>▼</i></div>
      <button type="button" className="btn sub skip" onClick={(e) => { e.stopPropagation(); onDone(); }}>飛ばす</button>
    </div>
  );
}
