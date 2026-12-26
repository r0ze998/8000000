import { useEffect } from 'react';
import { lost, PEOPLE, PERSON_IDS, rank, ROOMS, SECRETS, type GameState } from '../engine';
import { setMusic, sfx } from './audio';
import type { Kin } from './acts';
import { pct, Portrait, yen } from './bits';
import { Motes } from './fx';
import { isMain } from './main';
import { stageUrl } from './rooms';
import { turnRow } from './main/turn';
import { L } from './lang';

const KIN: Record<Kin, string> = { child: L('子', 'Child'), stranger: L('他人', 'Stranger'), blank: L('空欄', 'Blank') };

export function Won({ g, sin, kin, fate, fourth, onNext, onAgain, onTitle }: { g: GameState; sin?: string; kin?: Kin; fate?: 'sent' | 'let'; fourth?: string; onNext: () => void; onAgain: () => void; onTitle: () => void }) {
  useEffect(() => { setMusic('quiet'); sfx.bell(); }, []);
  const r = rank(g);
  const c = g.case, let_ = fate === 'let', main = isMain(g);
  return (
    <div className="end">
      <section>
        <h2><span className="rk">{r.title}</span></h2>
        <p className="sub">{r.text}</p>
        <div className="money"><small>{L('あなたの相続分', 'Your inheritance')}</small>{pct(g.self)}<br />{yen(g.self)}</div>
        <table className="led"><tbody>
          {PERSON_IDS.map((p) => (
            <tr key={p}><td>{PEOPLE[p].name}</td><td>{p === c.ai ? (let_ ? L('自首（AI）', 'Turned self in (AI)') : L('出棺（AI）', 'In the coffin (AI)')) : p === lost(g) ? L('帰らなかった', 'Never came back') : g.turn?.by === p ? L('開けに来た', 'Came for you') : g.stance[p] === 'ally' ? L('取引', 'Deal') : g.stance[p] === 'hostile' ? L('暴露', 'Exposed') : ''}</td><td className="n">{pct(c.people[p].share)} → {pct(g.shares[p])}</td></tr>
          ))}
          {g.kura && <tr className={`kura ${g.kura.state === 'lost' ? 'unreturned' : ''}`}><td>{L('蔵', 'The storehouse')}</td><td colSpan={2}>{g.kura.state === 'lost' ? L(`${PEOPLE[g.kura.who].short}。朝まで、開かなかった`, `${PEOPLE[g.kura.who].short}. It stayed shut until morning`) : L(`${PEOPLE[g.kura.who].short}。証しを見せて、戸を開けた`, `${PEOPLE[g.kura.who].short}. You showed the proof and opened it`)}</td></tr>}
          {turnRow(g) && <tr className="kura"><td>{L('あなたの番', 'Your turn')}</td><td colSpan={2}>{turnRow(g)}</td></tr>}
          <tr><td>{L('寺への寄進', 'Donated to the temple')}</td><td /><td className="n">{pct(g.reserve)}</td></tr>
        </tbody></table>
      </section>
      <section>
        <h3>{L('昨夜、本当は何をしていたか', 'What everyone was really doing last night')}</h3>
        <table className="log">
          <thead><tr><th />{c.slots.map((s) => <th key={s}>{s}</th>)}<th>{L('罪', 'Sin')}</th></tr></thead>
          <tbody>{PERSON_IDS.map((p) => {
            const x = c.people[p];
            return (
              <tr key={p} className={x.isAI ? 'ai' : ''}><td><b>{PEOPLE[p].short}</b></td>
                {x.log.map((room, i) => <td key={i} className={i === c.deathSlot ? 'd' : ''}>{ROOMS[room].name}</td>)}
                <td className="sin">{x.isAI ? L('玄蔵の殺害', 'Killing Genzo') : SECRETS.find((s) => s.id === x.secretId)!.label}</td></tr>
            );
          })}
            {(sin || kin) && <tr className="me"><td><b>{L('あなた', 'You')}</b>{kin && <small>{KIN[kin]}</small>}</td><td colSpan={c.slots.length}>{L('まだ、この屋敷にいなかった', 'Had not yet come to this house')}</td><td className="sin">{sin ?? L('書かなかった', 'Left unwritten')}</td></tr>}</tbody>
        </table>
        <p className="sub">{L(`黒い列が、玄蔵に手がかけられた刻。人間は六人とも、別の場所で罪を犯していた。書斎にいたのは、罪を持たない${PEOPLE[c.ai].short}だけだった。……その刻、ひとつ作るまでは。`, `The black column is the hour the killer struck. All six humans were elsewhere, each committing a sin. Only ${PEOPLE[c.ai].short}, who had none, was in the study. ...Until making one, in that very hour.`)}</p>
        <figure className="gone"><Portrait id={c.ai} expr="blank" glitch={1} /><figcaption><small>{let_ ? L('四人目の子', 'The fourth child') : L('出棺', 'To the coffin')}</small><b>{let_ ? fourth ?? L('名は、まだない', 'Not yet named') : PEOPLE[c.ai].name}</b><q>{let_ ? L('……返さなくて、いいやつ？', '...I don’t have to give it back?') : PEOPLE[c.ai].farewell}</q></figcaption></figure>
      </section>
      <div className="act">
        <button type="button" className="btn" autoFocus onClick={onNext}>{main ? L('別の夜へ', 'Another Night') : L('次の通夜へ', 'Next Wake')}</button>
        <button type="button" className="btn" onClick={onAgain}>{main ? L('本編をもう一度', 'Replay the Main Story') : L('同じ事件をもう一度', 'Replay This Case')}</button>
        <button type="button" className="btn" onClick={onTitle}>{L('題字へ', 'Title')}</button>
        <span className="stat">{L(`事件番号 ${g.case.seed}　濃墨 ${g.darkHits}回　誤爆 ${g.misses}回　数珠 残り${g.beads}`, `Case no. ${g.case.seed} / Dark-ink cuts ${g.darkHits} / Misses ${g.misses} / Beads left ${g.beads}`)}</span>
      </div>
    </div>
  );
}

export function Lost({ g, onRetry, onTitle }: { g: GameState; onRetry: () => void; onTitle: () => void }) {
  useEffect(() => { setMusic('off'); sfx.bigBell(); }, []);
  return (
    <div className="lost"><div className="key" style={{ backgroundImage: `url("${stageUrl('title')}")` }} /><div className="fire" /><Motes kind="ember" n={130} /><div>
      <h2>{L('道連れ', 'Buried Together')}</h2>
      <p>{g.phase === 'lost' && g.proofs.length >= 3 ? L('告発は退けられた。証明が足りなければ、味方の票で補うしかない。', 'The accusation was rejected. When your proof falls short, only the votes of allies can make up for it.') : L('数珠が尽きた。', 'You have run out of beads.')}<br />{L('夜明けとともに、屋敷は音もなく燃え始めた。', 'With the dawn, the house began to burn without a sound.')}</p>
      <div className="row"><button type="button" className="btn red" autoFocus onClick={onRetry}>{g.checkpoint?.phase === 'accuse' ? L('告発からやり直す', 'Retry the Accusation') : L('この論戦からやり直す', 'Retry This Debate')}</button><button type="button" className="btn sub" onClick={onTitle}>{L('題字へ', 'Title')}</button></div>
    </div></div>
  );
}
