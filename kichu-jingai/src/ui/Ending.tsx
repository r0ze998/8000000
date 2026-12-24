import { useEffect } from 'react';
import { PEOPLE, PERSON_IDS, rank, ROOMS, SECRETS, type GameState } from '../engine';
import { setMusic, sfx } from './audio';
import { pct, Portrait, yen } from './bits';
import { Motes } from './fx';
import { stageUrl } from './rooms';

export function Won({ g, sin, kin, onNext, onAgain, onTitle }: { g: GameState; sin?: string; kin?: string; onNext: () => void; onAgain: () => void; onTitle: () => void }) {
  useEffect(() => { setMusic('quiet'); sfx.bell(); }, []);
  const r = rank(g);
  const c = g.case;
  return (
    <div className="end">
      <section>
        <h2><span className="rk">{r.title}</span></h2>
        <p className="sub">{r.text}</p>
        <div className="money"><small>あなたの相続分</small>{pct(g.self)}<br />{yen(g.self)}</div>
        <table className="led"><tbody>
          {PERSON_IDS.map((p) => (
            <tr key={p}><td>{PEOPLE[p].name}</td><td>{p === c.ai ? '出棺（AI）' : g.stance[p] === 'ally' ? '取引' : g.stance[p] === 'hostile' ? '暴露' : ''}</td><td className="n">{pct(c.people[p].share)} → {pct(g.shares[p])}</td></tr>
          ))}
          <tr><td>寺への寄進</td><td /><td className="n">{pct(g.reserve)}</td></tr>
        </tbody></table>
      </section>
      <section>
        <h3>昨夜、本当は何をしていたか</h3>
        <table className="log">
          <thead><tr><th />{c.slots.map((s) => <th key={s}>{s}</th>)}<th>罪</th></tr></thead>
          <tbody>{PERSON_IDS.map((p) => {
            const x = c.people[p];
            return (
              <tr key={p} className={x.isAI ? 'ai' : ''}><td><b>{PEOPLE[p].short}</b></td>
                {x.log.map((room, i) => <td key={i} className={i === c.deathSlot ? 'd' : ''}>{ROOMS[room].name}</td>)}
                <td className="sin">{x.isAI ? '玄蔵の殺害' : SECRETS.find((s) => s.id === x.secretId)!.label}</td></tr>
            );
          })}
            {(sin || kin) && <tr className="me"><td><b>あなた</b>{kin && <small>{kin}</small>}</td><td colSpan={c.slots.length}>まだ、この屋敷にいなかった</td><td className="sin">{sin ?? '書かなかった'}</td></tr>}</tbody>
        </table>
        <p className="sub">黒い列が、玄蔵の死んだ刻。人間は六人とも、別の場所で罪を犯していた。書斎にいたのは、罪を持たない{PEOPLE[c.ai].short}だけだった。……その刻、ひとつ作るまでは。</p>
        <figure className="gone"><Portrait id={c.ai} expr="blank" glitch={1} /><figcaption><small>出棺</small><b>{PEOPLE[c.ai].name}</b><q>{PEOPLE[c.ai].farewell}</q></figcaption></figure>
      </section>
      <div className="act">
        <button type="button" className="btn" autoFocus onClick={onNext}>次の通夜へ</button>
        <button type="button" className="btn" onClick={onAgain}>同じ事件をもう一度</button>
        <button type="button" className="btn" onClick={onTitle}>題字へ</button>
        <span className="stat">事件番号 {g.case.seed}　濃墨 {g.darkHits}回　誤爆 {g.misses}回　数珠 残り{g.beads}</span>
      </div>
    </div>
  );
}

export function Lost({ g, onRetry, onTitle }: { g: GameState; onRetry: () => void; onTitle: () => void }) {
  useEffect(() => { setMusic('off'); sfx.bigBell(); }, []);
  return (
    <div className="lost"><div className="key" style={{ backgroundImage: `url("${stageUrl('title')}")` }} /><div className="fire" /><Motes kind="ember" n={130} /><div>
      <h2>道連れ</h2>
      <p>{g.phase === 'lost' && g.proofs.length >= 3 ? '告発は退けられた。証明が足りなければ、味方の票で補うしかない。' : '数珠が尽きた。'}<br />夜明けとともに、屋敷は音もなく燃え始めた。</p>
      <div className="row"><button type="button" className="btn red" autoFocus onClick={onRetry}>{g.checkpoint?.phase === 'accuse' ? '告発からやり直す' : 'この論戦からやり直す'}</button><button type="button" className="btn sub" onClick={onTitle}>題字へ</button></div>
    </div></div>
  );
}
