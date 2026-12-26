import { useEffect, useRef, useState } from 'react';
import { isShut, PEOPLE, sitByDoor, sitWith, TUNING, type GameState, type PersonId } from '../../engine';
import { ambience, setMusic, sfx } from '../audio';
import { Portrait } from '../bits';
import { Motes } from '../fx';
import { L } from '../lang';
import { Play } from '../Prologue';
import { roomUrl, stageUrl } from '../rooms';
import { DOOR, type Occupant } from './kura';
import { EPISODES, type Episode } from './nights';

/** 一度の番で、そばに座れる人数 */
const SEATS = 2;
const ORDER: PersonId[] = ['soichi', 'hisako', 'renji', 'chiyo', 'makabe', 'haitani'];
const HINA = {
  1: L('ひなは、スマホを見ている。返事は、来ないらしい。', 'Hina is looking at her phone. No reply, it seems.'),
  2: L('ひなは、向かいの席で膝を抱えている。声をかけても、首を振るだけだ。', 'Hina sits across the room, hugging her knees. When you speak to her, she only shakes her head.'),
  3: L('ひなの座布団は、空いている。台所に、灯りがついていた。', 'Hina’s cushion is empty. There is a light on in the kitchen.'),
};

const KEY = 'kichu-jingai/vigil';
/** 別の回で聞いた話も覚えておく。まだ聞いていない話を選びやすくするためだけに使う */
const heardBefore = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]; } catch { return []; } };
const remember = (id: string) => { try { localStorage.setItem(KEY, JSON.stringify([...new Set([...heardBefore(), id])])); } catch { /* 保存できない環境 */ } };

const back = (e: Episode) => { const b = e.beats[0]!; return b.room ? roomUrl(b.room) : `url("${stageUrl('genkan')}")`; };

/**
 * 寝ずの番。線香が燃えるあいだ、二人のそばに座れる。
 * 推理の役には立たない。ただ、縁を結んだ者は、最後の評決で少しだけ味方してくれる。
 */
export function Vigil({ g, setG, night, onTell, onDone }: { g: GameState; setG: (g: GameState) => void; night: 1 | 2 | 3; onTell: (id: string, value: string) => void; onDone: () => void }) {
  const [left, setLeft] = useState(SEATS);
  const [who, setWho] = useState<PersonId | null>(null);
  const [gift, setGift] = useState<{ who: PersonId; bond: boolean } | null>(null);
  const [heard] = useState(heardBefore);
  const [met, setMet] = useState<PersonId[]>([]);
  /** 蔵にいる者とは、戸ごしに座る */
  const door = (p: PersonId) => isShut(g, p);
  useEffect(() => { if (!who) { setMusic('warm'); ambience('rain', 0.16); } }, [who]);
  useEffect(() => () => ambience('off'), []);

  const episode = (p: PersonId) => { const n = g.bonds[p] ?? 0; return EPISODES[p]?.[n]; };
  const open = (p: PersonId) => { const e = episode(p); return left > 0 && (door(p) ? !g.kura!.sat : !met.includes(p) && !!e && e.from <= night); };
  const sit = (p: PersonId) => { if (!open(p)) { sfx.hover(); return; } sfx.steps(); setGift(null); setWho(p); };
  const digit = useRef(sit); digit.current = sit;
  useEffect(() => {
    if (who) return;
    const on = (e: KeyboardEvent) => { const p = ORDER[Number(e.key) - 1]; if (p && !e.repeat) digit.current(p); };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [who]);

  if (who && door(who)) return <Play key={`d${who}`} beats={DOOR[who as Occupant].beats} onDone={() => { setG(sitByDoor(g)); setLeft(left - 1); setGift({ who, bond: false }); setWho(null); sfx.bell(); }} />;
  if (who) {
    const e = episode(who)!;
    return <Play key={who} beats={e.beats} onChoose={onTell} onDone={() => {
      const n = (g.bonds[who] ?? 0) + 1;
      remember(`${who}${n}`); setG(sitWith(g, who));
      setLeft(left - 1); setMet([...met, who]); setGift({ who, bond: n >= TUNING.bondTalks }); setWho(null); sfx.bell();
    }} />;
  }
  return (
    <div className="vigil">
      <div className="pic" style={{ backgroundImage: roomUrl('butsuma') }} /><Motes kind="ember" n={22} />
      <header>
        <h2>{L('寝ずの番', 'The Vigil')}</h2>
        <p>{left > 0 ? L(`線香が燃えるあいだ、誰かのそばに座れる。あと${left === 2 ? '二人' : '一人'}。`, `While the incense burns, you can sit with someone. ${left === 2 ? 'Two more' : 'One more'}.`) : L('線香が、燃え尽きた。', 'The incense has burned out.')}</p>
      </header>
      <div className="stick" role="img" aria-label={L(`線香 残り${left}`, `Incense left: ${left}`)}><i style={{ height: 40 + left * 85 }}><b /></i></div>
      <div className="sitters">
        {ORDER.map((p, i) => {
          const n = g.bonds[p] ?? 0, e = episode(p), can = open(p), bond = n >= TUNING.bondTalks, art = e ?? EPISODES[p]![1];
          if (door(p)) return (
            <button key={p} type="button" className={`sitter door ${can ? '' : 'shut'}`} aria-disabled={!can} style={{ animationDelay: `${0.1 + i * 0.07}s` }} onClick={() => sit(p)} onPointerEnter={() => can && sfx.hover()}>
              <span className="bg" style={{ backgroundImage: `url("${stageUrl('kura-shut')}")` }} />
              <span className="tx"><b>{PEOPLE[p].short}</b>{g.kura!.sat ? <em>{L('戸の前に、座った', 'You sat by the door')}</em> : <><small>{L('蔵の戸の前', 'Outside the storehouse')}</small><em>{L(`「${DOOR[p as Occupant].title}」`, DOOR[p as Occupant].title)}</em></>}</span>
              <kbd>{i + 1}</kbd>
            </button>
          );
          return (
            <button key={p} type="button" className={`sitter ${can ? '' : 'shut'} ${bond ? 'bond' : ''}`} aria-disabled={!can} style={{ animationDelay: `${0.1 + i * 0.07}s` }} onClick={() => sit(p)} onPointerEnter={() => can && sfx.hover()}>
              <span className="bg" style={{ backgroundImage: back(art) }} />
              <Portrait id={p} expr={bond ? 'smirk' : 'normal'} />
              <span className="tx"><b>{PEOPLE[p].short}</b>
                {bond ? <em>{L('縁を結んだ', 'Bonded')}</em> : met.includes(p) ? <em>{L('話を聞いた', 'You sat together')}</em> : e && e.from > night ? <em>{L('まだ、話せないことがある', 'Not ready to talk yet')}</em> : e && <><small>{e.place}</small><em>{L(`「${e.title}」`, e.title)}</em></>}
              </span>
              <span className="pips" aria-hidden>{[0, 1].map((k) => <i key={k} className={k < n ? 'on' : ''} />)}</span>
              {can && !heard.includes(`${p}${n + 1}`) && <u>{L('初', 'NEW')}</u>}
              <kbd>{i + 1}</kbd>
            </button>
          );
        })}
      </div>
      <p className="aside">{night === 2 && isShut(g) ? L('ひなは、黒電話に耳を当てている。「まだ、息してるよ」と、教えてくれた。', 'Hina has her ear to the black telephone. “Still breathing,” she tells you.') : HINA[night]}</p>
      {gift && <div className="gift" key={gift.who} role="status">{gift.bond ? L(<><b>{PEOPLE[gift.who].short}</b>と、縁が結ばれた</>, <>You formed a bond with <b>{PEOPLE[gift.who].short}</b></>) : L('数珠が、ひとつ増えた', 'You gained a prayer bead')}<small>{gift.bond ? L('最後の評決で、味方になりやすくなる', 'More likely to side with you in the final vote') : door(gift.who) ? L('戸の向こうの声が、少しだけ、近くなった', 'The voice behind the door felt a little closer') : L('もう一度そばに座ると、縁が結ばれる', 'Sit together once more to form a bond')}</small></div>}
      <button type="button" className={`btn ${left ? 'sub' : 'red'} go`} autoFocus={left === 0} onClick={() => { sfx.bell(); onDone(); }}>{left ? L('もう休む', 'Get some rest') : L('夜が、更けていく', 'The night deepens')}</button>
    </div>
  );
}
