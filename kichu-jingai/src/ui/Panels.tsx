import { useEffect, useState } from 'react';
import { PEOPLE, PERSON_IDS, ROOMS, TRAIT_LABEL, type GameState, type PersonId, type RoomId } from '../engine';
import { SCENES } from './scene';
import { sfx } from './audio';
import { CardView, pct, plain, Portrait } from './bits';
import { setSettings, useSettings } from './settings';
import { isMain } from './main';
import { NOTES as MAIN_NOTES } from './main/banter';
import { L, LANG, setLang } from './lang';
import { LogList } from './Log';
import { sentence } from './main/Theory';

export type Marks = Partial<Record<PersonId, 0 | 1 | 2 | 3>>;
export const MARK = L(['', '怪', '△', '白'], ['', '!', '?', '✓']);

export function SettingsPanel({ onClose, onTitle }: { onClose: () => void; onTitle?: () => void }) {
  const s = useSettings();
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    addEventListener('keydown', on, true);
    return () => removeEventListener('keydown', on, true);
  }, [onClose]);
  return (
    <div className="panel" role="dialog" aria-label={L('設定', 'Settings')}>
      <div className="sheet">
        <h3>{L('設定', 'Settings')}</h3>
        <label>{L(L('音量', 'Volume'), 'Volume')}<input type="range" min={0} max={1} step={0.05} value={s.volume} onChange={(e) => setSettings({ volume: +e.target.value })} /></label>
        <label><span>{L('揺れと点滅を抑える', 'Reduce shaking and flashing')}<small>{L('画面振動、グリッチ、背景の動きを弱めます', 'Softens screen shake, glitches and background motion')}</small></span><input type="checkbox" checked={s.calm} onChange={(e) => setSettings({ calm: e.target.checked })} /></label>
        <label><span>{L('ゆっくり考える', 'Take your time')}<small>{L('証言と線香の進みを約半分にします', 'Testimony and incense run at about half speed')}</small></span><input type="checkbox" checked={s.relaxed} onChange={(e) => setSettings({ relaxed: e.target.checked })} /></label>
        {!onTitle && <div className="langs"><span>言語 / Language</span>{([['ja', '日本語'], ['en', 'English']] as const).map(([k, l]) => <button key={k} type="button" lang={k} aria-pressed={LANG === k} className={LANG === k ? 'on' : ''} onClick={() => { if (LANG !== k) setLang(k); }}>{l}</button>)}</div>}
        <div className="keys">
          <b>{L('← →・Enter', '← →, Enter')}</b><span>{L('捜査：灯りを次の気配へ送る／調べる', 'Investigation: move the light to the next lead / examine')}</span><b>{L('1〜6・← →', '1–6, ← →')}</b><span>{L('論戦：札を選ぶ', 'Debate: choose a card')}</span><b>Space</b><span>{L('急所を斬る／台詞を送る', 'Cut the weak spot / advance the dialogue')}</span><b>Shift</b><span>{L('息を止める（押している間）', 'Hold your breath (while held down)')}</span><b>F</b><span>{L('問い詰める', 'Press the speaker')}</span><b>Tab</b><span>{L('香典帳', 'The Ledger')}</span>
        </div>
        <div className="row"><button type="button" className="btn" autoFocus onClick={onClose}>{L('戻る', 'Back')}</button>{onTitle && <button type="button" className="btn" onClick={onTitle}>{L('題字へ戻る', 'Back to Title')}</button>}</div>
      </div>
    </div>
  );
}

const DOT = L('・', ', ');
const STANCE = { neutral: L('中立', 'Neutral'), ally: L('味方', 'Ally'), hostile: L('敵対', 'Hostile') };

export function Notebook({ g, notes, marks, onMark, onClose }: { g: GameState; notes: RoomId[]; marks: Marks; onMark: (p: PersonId) => void; onClose: () => void }) {
  const [tab, setTab] = useState<'ppl' | 'cards' | 'notes' | 'guess' | 'log' | 'rules'>('ppl');
  useEffect(() => {
    sfx.page();
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.key !== 'Tab') return;
      e.preventDefault(); e.stopPropagation(); onClose();
    };
    addEventListener('keydown', on, true);
    return () => removeEventListener('keydown', on, true);
  }, [onClose]);
  const T = g.case.slots[g.case.deathSlot];
  return (
    <div className="panel" role="dialog" aria-label={L('香典帳', 'The Ledger')}>
      <div className="book">
        <header>
          <h3>{L('香典帳', 'The Ledger')}</h3>
          {([['ppl', L('人物', 'People')], ['cards', L(`札（${g.found.length}）`, `Cards (${g.found.length})`)], ['notes', L(`筆談（${notes.length}）`, `Notes (${notes.length})`)], ...(g.guesses.length ? [['guess', L('見立て', 'Theory')] as const] : []), ['log', L('聞いた言葉', 'Log')], ['rules', L('決まりごと', 'Rules')]] as const).map(([k, l]) => (
            <button key={k} type="button" className={`tb ${tab === k ? 'on' : ''}`} onClick={() => { sfx.page(); setTab(k); }}>{l}</button>
          ))}
          <button type="button" className="btn" onClick={onClose}>{L('閉じる', 'Close')}</button>
        </header>
        {tab === 'notes' && (
          <div className="notes">{notes.length ? notes.map((r) => r !== 'own' && <figure key={r}><p>{(isMain(g) && MAIN_NOTES[r]) || SCENES[r].note.text}</p><figcaption>{ROOMS[r].name}{L('・', ', ')}{SCENES[r].note.place}</figcaption></figure>)
            : <p className="none">{L('声を潰した玄蔵は、最後の夜、紙に字を残した。屋敷のどこかに、まだある。', 'On his last night, with his voice gone, Genzo wrote notes instead. Some are still somewhere in the house.')}</p>}</div>
        )}
        {tab === 'ppl' && (
          <div className="ppl">
            {PERSON_IDS.map((p) => {
              const d = PEOPLE[p];
              const t = d.traits;
              return (
                <div className="pc" key={p}>
                  <Portrait id={p} />
                  <span className={`st ${g.stance[p]}`}>{STANCE[g.stance[p]]}</span>
                  <b className="nm">{d.name}</b>{d.role}{L(`（${d.age}）`, `, ${d.age}`)}<br />{L('取り分', 'Share')} <b>{pct(g.shares[p])}</b><br />
                  <span className="tr">{L('痕跡：', 'Trace: ')}{d.trace}</span><br />
                  {TRAIT_LABEL.height[t.height]}{DOT}{TRAIT_LABEL.glasses[t.glasses]}<br />{TRAIT_LABEL.hand[t.hand]}{DOT}{TRAIT_LABEL.dress[t.dress]}
                  <button type="button" className={`mk m${marks[p] ?? 0}`} aria-label={L(`${d.name}に印を付ける`, `Mark ${d.name}`)} onClick={() => { sfx.pick(); onMark(p); }}>{MARK[marks[p] ?? 0]}</button>
                </div>
              );
            })}
            <div className="tst">
              <h4>{L(`${T}過ぎ、書斎の影`, `The shadow in the study, after ${T}`)}</h4>
              {g.testimonies.length === 0 ? <p>{L('罪を暴くと、書斎の障子に映った犯人の影について証言が得られる。', 'Expose someone’s sin and they will testify about the killer’s shadow on the study door.')}</p>
                : <ul>{g.testimonies.map((t) => <li key={t.witness}><b>{PEOPLE[t.witness].short}</b>{L('：', ': ')}{plain(t.text)}</li>)}</ul>}
            </div>
          </div>
        )}
        {tab === 'cards' && <div className="cardsgrid">{g.found.map((id) => <CardView key={id} card={g.case.cards[id]!} />)}</div>}
        {tab === 'guess' && <div className="theirs">{g.guesses.map((x, i) => <p key={i} className={i < g.guesses.length - 1 ? 'old' : ''}>{sentence(g, x)}</p>)}</div>}
        {tab === 'log' && <LogList />}
        {tab === 'rules' && (
          <div className="rules">
            <p>{L(`${T}、書斎で、玄蔵に手がかけられた。手を下したのは、人間になりすましたAIだ。`, `The killer struck in the study at ${T}. Genzo’s killer is an AI posing as a human.`)}</p>
            <p>{L('札（物証）は嘘をつかない。', 'Cards (evidence) never lie.')}</p>
            <p>{L('人間が嘘をつくのは、自分の罪についてだけ。', 'Humans lie only about their own sins.')}<small>{L('その刻に別の場所で悪事を働いていた証拠があれば、その者は人間だ。', 'If evidence shows someone was up to no good elsewhere at that hour, they are human.')}</small></p>
            <p>{L('AIも罪を白状してみせる。だが作り話なので、裏を取っても本人の痕跡が出ない。', 'The AI will confess to a sin as well. But it is made up, so no personal trace will ever turn up to support it.')}</p>
            <p>{L('暴く：相手の取り分を半分没収し、影の証言を得る。相手は敵対する。', 'Expose: seize half their share and get their testimony about the shadow. They turn hostile.')}<small>{L('人間の影の証言が2件以上あれば、最後の投票で心証が1つ増える。AIの証言は嘘。', 'Two or more testimonies from humans add 1 conviction in the final vote. The AI’s testimony is a lie.')}</small></p>
            <p>{L('取引：相手の取り分の3割と、票を得る。', 'Deal: take 30% of their share, and their vote.')}<small>{L('3件以上の取引、またはAIとの取引は、最後に露見して他の全員が敵対する。', 'Three or more deals, or any deal with the AI, will come to light at the end and turn everyone else hostile.')}</small></p>
          </div>
        )}
      </div>
    </div>
  );
}
