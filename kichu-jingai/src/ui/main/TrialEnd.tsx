import { useState } from 'react';
import { PEOPLE, type GameState } from '../../engine';
import type { Said } from '../acts';
import { sfx } from '../audio';
import { L } from '../lang';
import { sentence } from './Theory';
import { turnRow } from './turn';

export type Trial = 'a' | 'b' | From;
/** ?trial=turn の、始める所。はじめから・二幕の終わりから・夜明け前から */
export type From = 'top' | 'dusk' | 'dawn';
/** 遊ぶ人に先入観を与えないよう、新旧ではなく甲乙で呼ぶ */
export const trialName = (t: Trial) => ({ a: L('甲', 'A'), b: L('乙', 'B'), top: L('はじめから', 'From the Start'), dusk: L('二幕の終わりから', 'From the End of Act 2'), dawn: L('夜明け前から', 'From Before Dawn') })[t];
/** ?trial を付けて開いたときだけ、二つの一幕を選べる */
export const TRIAL = new URLSearchParams(location.search).has('trial');
/** ?trial=turn。「出した者が、代わりに入れ」の試作（docs/TURN.md） */
export const SWAP = new URLSearchParams(location.search).get('trial') === 'turn';

interface Q { id: string; q: string; opts?: string[] }
const WHO: Q = { id: 'who', q: L('いま、いちばん怪しいのは誰ですか。なぜですか', 'Who do you suspect most right now, and why?') };
const LAST: Q[] = [
  { id: 'fair', q: L('理不尽だと感じた所はありましたか', 'Did anything feel unfair?'), opts: [L('なかった', 'No'), L('少しあった', 'A little'), L('あった', 'Yes')] },
  { id: 'more', q: L('続きを遊びたいですか', 'Do you want to keep playing?'), opts: [L('すぐ遊びたい', 'Right away'), L('いつかは', 'Someday'), L('もういい', 'No thanks')] },
];
const TURN: Q = { id: 'turn', q: L('途中で考えが変わった所はありましたか。きっかけは何でしたか', 'Did you change your mind along the way? What changed it?') };
const HINA: Q = { id: 'hina', q: L('ひなのことを、いま、どう思っていますか', 'How do you feel about Hina right now?') };
const WHY_SAID: Q = { id: 'why', q: L('ひなに訊かれたとき、なぜ、その返事をしましたか', 'When Hina asked you, why did you answer the way you did?') };
/** 代わりに入る規則の、最後の頁（docs/GAP-ANALYSIS.md 24章の段階2） */
const DOOR = (opened: boolean): Q[] => [
  { id: 'stop', q: L('蔵の者を出すか決めるとき、手が止まりましたか', 'Did you stop and think before deciding whether to open the storehouse?'), opts: [L('止まらなかった', 'No'), L('少し止まった', 'For a moment'), L('かなり迷った', 'For a long time')] },
  { id: 'door', q: opened ? L('なぜ、開けましたか', 'Why did you open it?') : L('なぜ、開けませんでしたか', 'Why didn’t you open it?') },
  opened ? { id: 'holder', q: L('香典帳を、なぜその人に預けましたか。来ると思いましたか', 'Why did you leave the Ledger with that person? Did you think they would come?') } : { id: 'after', q: L('朝になったとき、どう感じましたか', 'How did you feel when morning came?') },
];
const questions = (act: 1 | 2 | 4, asked: boolean, opened: boolean): Q[] => (act === 4 ? [...DOOR(opened), ...LAST] : act === 1 ? [WHO, TURN, ...LAST] : [WHO, ...(asked ? [WHY_SAID] : []), HINA, ...LAST]);
const SAID: Record<NonNullable<Said['hina']>, string> = {
  you: L('お前だと、思ってる', 'I think it’s you'), hid: L('まだ、分からない（疑っていたが、言わなかった）', 'I don’t know yet (suspected Hina, but did not say so)'), unsure: L('まだ、分からない', 'I don’t know yet'),
  blame: L('ほかの、誰かだ（疑っていたが、言わなかった）', 'Someone else (suspected Hina, but did not say so)'), guess: L('ほかの、誰かだ', 'Someone else'),
};

/** 一幕と二幕の終わり。答えはどこにも送らず、写して渡してもらう */
export function TrialEnd({ g, said, act, which, ms, misses, onNext, onTitle }: { g: GameState; said: Said; act: 1 | 2 | 4; which: Trial; ms: number; misses: number; onNext: () => void; onTitle: () => void }) {
  const [a, setA] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState<'' | 'ok' | 'no'>('');
  const min = Math.max(1, Math.round(ms / 60000)), name = act === 4 ? L('代わりに、入れ', 'In Their Place') : L(`${'一二'[act - 1]}幕`, `Act ${act}`), QS = questions(act, !!said.hina, g.kura?.state === 'open');
  /** 一幕は書いた見立て、二幕は疑った告白とひなへの返事 */
  const trail = act === 4 ? (g.kura ? [
    g.kura.state === 'open' ? L(`蔵の${PEOPLE[g.kura.who].short}を、出した。`, `Let ${PEOPLE[g.kura.who].short} out of the storehouse.`) : L(`蔵の${PEOPLE[g.kura.who].short}は、帰らなかった。`, `${PEOPLE[g.kura.who].short} never came back from the storehouse.`),
    ...(turnRow(g) ? [`${turnRow(g)}${L('。', '.')}`, said.own === 'said' ? L('自分の罪は、自分で言った。', 'Said your own sin aloud.') : L('自分の罪は、言えなかった。', 'Could not say your own sin aloud.')] : []),
  ] : []) : act === 1 ? g.guesses.map((x) => sentence(g, x)) : !g.case.recast ? [] : [
    ...g.asked.map((p) => L(`${PEOPLE[p].short}の告白を疑い、証しを見せられた。`, `Doubted ${PEOPLE[p].short}’s confession, and was shown the proof.`)),
    g.picked ? L(`${PEOPLE[g.picked].short}の告白を、裏がないと見た。`, `Judged that ${PEOPLE[g.picked].short}’s confession had nothing behind it.`) : L('どの告白に裏がないかは、決めなかった。', 'Did not decide which confession had nothing behind it.'),
    ...(said.hina ? [L(`「誰だと思う？」――「${SAID[said.hina]}」${said.named ? `：${PEOPLE[said.named].short}` : ''}`, `“Who do you think it is?” “${SAID[said.hina]}”${said.named ? `: ${PEOPLE[said.named].short}` : ''}`)] : []),
  ];
  const report = [
    `GUILTY IS HUMAN  ${L(`${name}・${trialName(which)}`, `${name}: ${trialName(which)}`)}`,
    L(`かかった時間 約${min}分　札の間違い ${misses}回　残りの数珠 ${g.beads}`, `Time: about ${min} min. Wrong cards: ${misses}. Beads left: ${g.beads}`),
    ...trail.map((x, i) => (act === 1 ? L(`見立て${i + 1}：${x}`, `Theory ${i + 1}: ${x}`) : x)),
    ...QS.map((q) => `${q.q}\n→ ${a[q.id] || L('（空欄）', '(blank)')}`),
  ].join('\n');
  const copy = () => { navigator.clipboard.writeText(report).then(() => { sfx.bell(); setCopied('ok'); }, () => setCopied('no')); };
  return (
    <div className="panel trialend" role="dialog" aria-label={L(`${name}、終わり`, `End of ${name}`)}>
      <div className="book" onKeyDown={(e) => e.stopPropagation()}>
        <header><h3>{L(`${name}・${trialName(which)}　ここまで`, act === 4 ? `${name} (${trialName(which)})` : `${name}, Version ${trialName(which)}: The End`)}</h3>
          <p>{L(`約${min}分　／　札の間違い ${misses}回　／　残りの数珠 ${g.beads}`, `About ${min} min / Wrong cards: ${misses} / Beads left: ${g.beads}`)}</p></header>
        {trail.length > 0 && <ol className="trail">{trail.map((x, i) => <li key={i} className={act === 1 && i < trail.length - 1 ? 'old' : ''}>{x}</li>)}</ol>}
        <div className="qs">{QS.map((q) => (
          <div key={q.id} className="q3"><label htmlFor={`q-${q.id}`}>{q.q}</label>
            {q.opts ? <div className="why5">{q.opts.map((o) => <button key={o} type="button" aria-pressed={a[q.id] === o} className={a[q.id] === o ? 'on' : ''} onClick={() => { sfx.pick(); setA({ ...a, [q.id]: o }); }}>{o}</button>)}</div>
              : <textarea id={`q-${q.id}`} rows={2} value={a[q.id] ?? ''} onChange={(e) => setA({ ...a, [q.id]: e.target.value })} />}
          </div>
        ))}</div>
        {copied === 'no' && <textarea className="raw" readOnly value={report} onFocus={(e) => e.target.select()} />}
        <footer><small>{copied === 'ok' ? L('写しました。貼り付けて渡してください。', 'Copied. Paste it to whoever invited you.') : copied === 'no' ? L('自動で写せませんでした。上の文を選んで写してください。', 'Couldn’t copy automatically. Select the text above and copy it.') : L('答えは、どこにも送られません。', 'Your answers are not sent anywhere.')}</small>
          <button type="button" className="btn red" onClick={copy}>{L('答えを写す', 'Copy Answers')}</button>
          <button type="button" className="btn" onClick={onNext}>{act === 4 ? L('結果を見る', 'See Results') : L('続きを遊ぶ', 'Keep Playing')}</button>
          <button type="button" className="btn" onClick={onTitle}>{L('題字へ', 'Title')}</button></footer>
      </div>
    </div>
  );
}
