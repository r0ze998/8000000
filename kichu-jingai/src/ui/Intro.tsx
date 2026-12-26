import { useState } from 'react';
import type { PersonId } from '../engine';
import { sfx, unlockAudio } from './audio';
import { Portrait } from './bits';
import { Motes } from './fx';
import { SettingsPanel } from './Panels';
import { stageUrl } from './rooms';
import { EN, L, setLang } from './lang';
import { SWAP, trialName, type Trial } from './main/TrialEnd';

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

export function Title({ onStart, onOther, onTrial, onResume, saved, seed }: { onStart: () => void; /** 前に閉じた所から */ onResume?: () => void; saved?: string; onTrial?: (t: Trial) => void; onOther?: () => void; seed: number | null }) {
  const [opt, setOpt] = useState(false);
  /** 続きがあるときは、もう一度押すまで始めない */
  const [sure, setSure] = useState<'' | 'new' | 'other'>('');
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
      <div className="tag">{L('罪だけが、お前の人間証明。', 'Only your sins prove you’re human.')}</div>
      <nav>
        {onTrial ? (SWAP ? ['dusk', 'dawn', 'top'] as const : ['a', 'b'] as const).map((t) => <button key={t} type="button" className={`btn ${t === 'dawn' || t === 'top' ? 'sub' : 'red'} trial-${t}`} onClick={() => { unlockAudio(); sfx.bigBell(); onTrial(t); }}>{SWAP ? trialName(t) : L(`試作・${trialName(t)}`, `Version ${trialName(t)}`)}</button>)
          : onResume ? <>
            <button type="button" className="btn red go" autoFocus onClick={() => { unlockAudio(); sfx.bigBell(); onResume(); }}>{L('続きから', 'Continue')}</button>
            <button type="button" className={`btn new ${sure === 'new' ? 'red' : 'sub'}`} onBlur={() => setSure('')} onClick={() => { if (sure !== 'new') { sfx.pick(); setSure('new'); return; } unlockAudio(); sfx.bigBell(); onStart(); }}>{sure === 'new' ? L('続きを消して、始める', 'Erase and start over') : L('はじめから', 'New Game')}</button></>
          : <button type="button" className="btn red" autoFocus onClick={() => { unlockAudio(); sfx.bigBell(); onStart(); }}>{L('通夜に参列する', 'Attend the Wake')}</button>}
        {onOther && <button type="button" className={`btn other ${sure === 'other' ? 'red' : 'sub'}`} onBlur={() => setSure('')} onClick={() => { if (onResume && sure !== 'other') { sfx.pick(); setSure('other'); return; } unlockAudio(); sfx.bigBell(); onOther(); }}>{sure === 'other' ? L('続きを消して、別の夜へ', 'Erase and begin') : L('別の夜', 'Another Night')}</button>}
        <button type="button" className="btn sub" onClick={() => setOpt(true)}>{L('設定', 'Settings')}</button>
        <button type="button" className="btn sub lang" lang={EN ? 'ja' : 'en'} onClick={() => setLang(EN ? 'ja' : 'en')}>{EN ? '日本語' : 'English'}</button>
      </nav>
      <div className="foot">{saved ? <><b>{L('続き　', 'Saved at: ')}{saved}</b></> : SWAP ? L('試遊版。蔵の決まりが、ひとつ違う', 'Playtest. One of the storehouse rules is different') : onTrial ? L('試遊版。一幕と二幕を、甲と乙の好きなほうから', 'Playtest. Two versions of Acts 1 and 2, in either order') : seed !== null ? L(`事件番号 ${seed}`, `Case no. ${seed}`) : onOther ? L('別の夜では、犯人も嘘も毎回変わる', 'On another night, the culprit and the lies change every time') : L('本編', 'The main story')}{L('　／　音が出ます', ' / Best with sound')}</div>
      {opt && <SettingsPanel onClose={() => setOpt(false)} />}
    </div>
  );
}
