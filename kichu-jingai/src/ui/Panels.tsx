import { useEffect, useState } from 'react';
import { PEOPLE, PERSON_IDS, ROOMS, TRAIT_LABEL, type GameState, type PersonId, type RoomId } from '../engine';
import { SCENES } from './scene';
import { sfx } from './audio';
import { CardView, pct, plain, Portrait } from './bits';
import { setSettings, useSettings } from './settings';

export type Marks = Partial<Record<PersonId, 0 | 1 | 2 | 3>>;
export const MARK = ['', '怪', '△', '白'] as const;

export function SettingsPanel({ onClose, onTitle }: { onClose: () => void; onTitle?: () => void }) {
  const s = useSettings();
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    addEventListener('keydown', on, true);
    return () => removeEventListener('keydown', on, true);
  }, [onClose]);
  return (
    <div className="panel" role="dialog" aria-label="設定">
      <div className="sheet">
        <h3>設定</h3>
        <label>音量<input type="range" min={0} max={1} step={0.05} value={s.volume} onChange={(e) => setSettings({ volume: +e.target.value })} /></label>
        <label><span>揺れと点滅を抑える<small>画面振動、グリッチ、背景の動きを弱めます</small></span><input type="checkbox" checked={s.calm} onChange={(e) => setSettings({ calm: e.target.checked })} /></label>
        <label><span>ゆっくり考える<small>証言と線香の進みを約半分にします</small></span><input type="checkbox" checked={s.relaxed} onChange={(e) => setSettings({ relaxed: e.target.checked })} /></label>
        <div className="keys">
          <b>← →・Enter</b><span>捜査：灯りを次の気配へ送る／調べる</span><b>1〜6・← →</b><span>論戦：札を選ぶ</span><b>Space</b><span>急所を斬る／台詞を送る</span><b>Shift</b><span>息を止める（押している間）</span><b>F</b><span>問い詰める</span><b>Tab</b><span>香典帳</span>
        </div>
        <div className="row"><button type="button" className="btn" autoFocus onClick={onClose}>戻る</button>{onTitle && <button type="button" className="btn" onClick={onTitle}>題字へ戻る</button>}</div>
      </div>
    </div>
  );
}

const STANCE = { neutral: '中立', ally: '味方', hostile: '敵対' } as const;

export function Notebook({ g, notes, marks, onMark, onClose }: { g: GameState; notes: RoomId[]; marks: Marks; onMark: (p: PersonId) => void; onClose: () => void }) {
  const [tab, setTab] = useState<'ppl' | 'cards' | 'notes' | 'rules'>('ppl');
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
    <div className="panel" role="dialog" aria-label="香典帳">
      <div className="book">
        <header>
          <h3>香典帳</h3>
          {([['ppl', '人物'], ['cards', `札（${g.found.length}）`], ['notes', `筆談（${notes.length}）`], ['rules', '決まりごと']] as const).map(([k, l]) => (
            <button key={k} type="button" className={`tb ${tab === k ? 'on' : ''}`} onClick={() => { sfx.page(); setTab(k); }}>{l}</button>
          ))}
          <button type="button" className="btn" onClick={onClose}>閉じる</button>
        </header>
        {tab === 'notes' && (
          <div className="notes">{notes.length ? notes.map((r) => r !== 'own' && <figure key={r}><p>{SCENES[r].note.text}</p><figcaption>{ROOMS[r].name}・{SCENES[r].note.place}</figcaption></figure>)
            : <p className="none">声を潰した玄蔵は、最後の夜、紙に字を残した。屋敷のどこかに、まだある。</p>}</div>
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
                  <b className="nm">{d.name}</b>{d.role}（{d.age}）<br />取り分 <b>{pct(g.shares[p])}</b><br />
                  <span className="tr">痕跡：{d.trace}</span><br />
                  {TRAIT_LABEL.height[t.height]}・{TRAIT_LABEL.glasses[t.glasses]}<br />{TRAIT_LABEL.hand[t.hand]}・{TRAIT_LABEL.dress[t.dress]}
                  <button type="button" className={`mk m${marks[p] ?? 0}`} aria-label={`${d.name}に印を付ける`} onClick={() => { sfx.pick(); onMark(p); }}>{MARK[marks[p] ?? 0]}</button>
                </div>
              );
            })}
            <div className="tst">
              <h4>{T}、書斎の影</h4>
              {g.testimonies.length === 0 ? <p>罪を暴くと、書斎の障子に映った犯人の影について証言が得られる。</p>
                : <ul>{g.testimonies.map((t) => <li key={t.witness}><b>{PEOPLE[t.witness].short}</b>：{plain(t.text)}</li>)}</ul>}
            </div>
          </div>
        )}
        {tab === 'cards' && <div className="cardsgrid">{g.found.map((id) => <CardView key={id} card={g.case.cards[id]!} />)}</div>}
        {tab === 'rules' && (
          <div className="rules">
            <p>玄蔵は{T}、書斎で殺された。手を下したのは、人間になりすましたAIだ。</p>
            <p>札（物証）は嘘をつかない。</p>
            <p>人間が嘘をつくのは、自分の罪についてだけ。<small>死亡時刻に別の場所で悪事を働いていた証拠があれば、その者は人間だ。</small></p>
            <p>AIも罪を白状してみせる。だが作り話なので、裏を取っても本人の痕跡が出ない。</p>
            <p>暴く：相手の取り分を半分没収し、影の証言を得る。相手は敵対する。<small>人間の影の証言が2件以上あれば、最後の投票で心証が1つ増える。AIの証言は嘘。</small></p>
            <p>取引：相手の取り分の3割と、票を得る。<small>3件以上の取引、またはAIとの取引は、最後に露見して他の全員が敵対する。</small></p>
          </div>
        )}
      </div>
    </div>
  );
}
