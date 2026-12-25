import { useState } from 'react';
import type { GameState } from '../../engine';
import { sfx } from '../audio';
import { L } from '../lang';
import { sentence } from './Theory';

export type Trial = 'a' | 'b';
/** 遊ぶ人に先入観を与えないよう、新旧ではなく甲乙で呼ぶ */
export const trialName = (t: Trial) => (t === 'a' ? L('甲', 'A') : L('乙', 'B'));
/** ?trial を付けて開いたときだけ、二つの一幕を選べる */
export const TRIAL = new URLSearchParams(location.search).has('trial');

const QS: { id: string; q: string; opts?: string[] }[] = [
  { id: 'who', q: L('いま、いちばん怪しいのは誰ですか。なぜですか', 'Who do you suspect most right now, and why?') },
  { id: 'turn', q: L('途中で考えが変わった所はありましたか。きっかけは何でしたか', 'Did you change your mind along the way? What changed it?') },
  { id: 'fair', q: L('理不尽だと感じた所はありましたか', 'Did anything feel unfair?'), opts: [L('なかった', 'No'), L('少しあった', 'A little'), L('あった', 'Yes')] },
  { id: 'more', q: L('続きを遊びたいですか', 'Do you want to keep playing?'), opts: [L('すぐ遊びたい', 'Right away'), L('いつかは', 'Someday'), L('もういい', 'No thanks')] },
];

/** 一幕の終わり。答えはどこにも送らず、写して渡してもらう */
export function TrialEnd({ g, which, ms, onNext, onTitle }: { g: GameState; which: Trial; ms: number; onNext: () => void; onTitle: () => void }) {
  const [a, setA] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState<'' | 'ok' | 'no'>('');
  const min = Math.max(1, Math.round(ms / 60000));
  const report = [
    `GUILTY IS HUMAN  ${L(`一幕・${trialName(which)}`, `Act 1: ${trialName(which)}`)}`,
    L(`かかった時間 約${min}分　札の間違い ${g.misses}回　残りの数珠 ${g.beads}`, `Time: about ${min} min. Wrong cards: ${g.misses}. Beads left: ${g.beads}`),
    ...g.guesses.map((x, i) => L(`見立て${i + 1}：${sentence(g, x)}`, `Theory ${i + 1}: ${sentence(g, x)}`)),
    ...QS.map((q) => `${q.q}\n→ ${a[q.id] || L('（空欄）', '(blank)')}`),
  ].join('\n');
  const copy = () => { navigator.clipboard.writeText(report).then(() => { sfx.bell(); setCopied('ok'); }, () => setCopied('no')); };
  return (
    <div className="panel trialend" role="dialog" aria-label={L('一幕、終わり', 'End of Act 1')}>
      <div className="book" onKeyDown={(e) => e.stopPropagation()}>
        <header><h3>{L(`一幕・${trialName(which)}　ここまで`, `Act 1, Version ${trialName(which)}: The End`)}</h3>
          <p>{L(`約${min}分　／　札の間違い ${g.misses}回　／　残りの数珠 ${g.beads}`, `About ${min} min / Wrong cards: ${g.misses} / Beads left: ${g.beads}`)}</p></header>
        {g.guesses.length > 0 && <ol className="trail">{g.guesses.map((x, i) => <li key={i} className={i < g.guesses.length - 1 ? 'old' : ''}>{sentence(g, x)}</li>)}</ol>}
        <div className="qs">{QS.map((q) => (
          <div key={q.id} className="q3"><label htmlFor={`q-${q.id}`}>{q.q}</label>
            {q.opts ? <div className="why5">{q.opts.map((o) => <button key={o} type="button" aria-pressed={a[q.id] === o} className={a[q.id] === o ? 'on' : ''} onClick={() => { sfx.pick(); setA({ ...a, [q.id]: o }); }}>{o}</button>)}</div>
              : <textarea id={`q-${q.id}`} rows={2} value={a[q.id] ?? ''} onChange={(e) => setA({ ...a, [q.id]: e.target.value })} />}
          </div>
        ))}</div>
        {copied === 'no' && <textarea className="raw" readOnly value={report} onFocus={(e) => e.target.select()} />}
        <footer><small>{copied === 'ok' ? L('写しました。貼り付けて渡してください。', 'Copied. Paste it to whoever invited you.') : copied === 'no' ? L('自動で写せませんでした。上の文を選んで写してください。', 'Couldn’t copy automatically. Select the text above and copy it.') : L('答えは、どこにも送られません。', 'Your answers are not sent anywhere.')}</small>
          <button type="button" className="btn red" onClick={copy}>{L('答えを写す', 'Copy Answers')}</button>
          <button type="button" className="btn" onClick={onNext}>{L('続きを遊ぶ', 'Keep Playing')}</button>
          <button type="button" className="btn" onClick={onTitle}>{L('題字へ', 'Title')}</button></footer>
      </div>
    </div>
  );
}
