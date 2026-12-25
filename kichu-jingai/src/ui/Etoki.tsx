import { isMain } from './main';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PEOPLE, type GameState } from '../engine';
import { sfx } from './audio';
import { CardView, Portrait } from './bits';
import { portraitUrl } from './portraits';
import { roomUrl } from './rooms';
import { hear } from './Log';
import { EN, L } from './lang';

interface Panel { cls: string; bg: string; art?: ReactNode; say: string[]; sound: () => void }

/** 絵解き。票が割れたあと、昨夜の出来事を一本の絵巻にして、座敷の全員へ見せる。
 *  used は最終告発で突きつけた三枚。通らなかった証明は、破れた絵になる */
export function Etoki({ g, used, onDone }: { g: GameState; used: string[]; onDone: () => void }) {
  const c = g.case;
  const ai = PEOPLE[c.ai], foe = PEOPLE[c.scapegoat];
  const T = c.slots[c.deathSlot]!;
  const proof = (i: number, claim: string, broke: (card: string) => string, held: string): Pick<Panel, 'say' | 'art'> => {
    const card = used[i] ? c.cards[used[i]!] : undefined, ok = !!g.proofs[i] && !!card;
    return {
      say: [claim, ok ? broke(card!.name) : held],
      art: <>{i === 2 ? <Portrait id={c.scapegoat} expr="panic" className="r" /> : <Portrait id={c.ai} expr={ok ? 'glitch' : 'smirk'} glitch={ok ? 2 : 0} className="r" />}
        {card && <div className={`stuck ${ok ? '' : 'torn'}`}><CardView card={card} /></div>}</>,
    };
  };
  const P: Panel[] = [
    { cls: 'winter', bg: roomUrl('garden'), sound: () => sfx.page(),
      art: <><Portrait id={c.ai} className="l ghost" /><Portrait id={c.ai} expr="blank" glitch={1} className="r" /></>,
      say: [L(`去年の冬。${ai.short}は、書き置きもなく、この家を出ていった。`, `Last winter, ${ai.short} left this house without so much as a note.`), L('翌朝、同じ顔が「おはよう」と言った。誰も、気づかなかった。', 'The next morning, the same face said “good morning.” Nobody noticed.')] },
    { cls: 'night', bg: roomUrl('study'), sound: () => sfx.bell(),
      art: <><img className="portrait l" src={portraitUrl('genzo', 'normal')} alt="" /><Portrait id={c.ai} expr="blank" className="r flip" /></>,
      say: [L(`昨夜、${T}。書斎。「人間の証明とは、なんですか」`, `Last night, ${T}, in the study. “What proves that someone is human?”`), L('玄蔵は筆をとり、一文字だけ書いた。――「罪」と。', 'Genzo took up his brush and wrote a single word: “Sin.”')] },
    { cls: 'kill', bg: roomUrl('study'), sound: () => { sfx.drum(); sfx.glitch(3); },
      art: <><b className="ji">{L('罪', 'SIN')}</b><Portrait id={c.ai} expr="glitch" glitch={3} className="c" /></>,
      say: [L('罪のないものは、人ではない。そう、教わった。', 'A thing without sin is not human. That was the lesson.'), isMain(g) ? L('だから、ひとつ、作った。凍える夜に、火鉢の炭を抜いて。', 'So it made one. On a freezing night, it took the coals from the brazier.') : L('だから、ひとつ、作った。', 'So it made one.')] },
    { cls: 'lie', bg: roomUrl('butsuma'), sound: () => sfx.card(),
      ...proof(0, L('そして、嘘をついた。その時刻、自分は別の部屋にいたと。', 'Then it lied. It said it had been in another room.'), (n) => L(`「${n}」が、それを許さない。`, `“${n}” does not allow it.`), L('その嘘だけは、崩しきれなかった。', 'That one lie, I could not quite break.')) },
    { cls: 'lie b', bg: roomUrl('kitchen'), sound: () => sfx.card(),
      ...proof(1, L('体験していない夜を、見てきたように語った。', 'It described a night it never lived through.'), (n) => L(`「${n}」。人間なら、間違えない。`, `“${n}.” No human would have got that wrong.`), L('人の皮は、まだ半分、残っている。', 'Half of that human face is still in place.')) },
    { cls: 'lie', bg: roomUrl('kyakuma'), sound: () => sfx.card(),
      ...proof(2, isMain(g) ? L('最後に、総一が「私がやった」と言った。娘を、かばって。', 'Last, Soichi said, “It was me,” to protect a daughter.') : L(`最後に、${foe.short}へ罪を着せた。書斎で見た、と。`, `Last, it pinned the crime on ${foe.short}. It claimed to have seen them in the study.`), (n) => isMain(g) ? L(`「${n}」。嘘をついたのは、AIではなく、父親だった。`, `“${n}.” This time the one lying was not the AI. It was the father.`) : L(`「${n}」。そこに、${foe.short}はいなかった。`, `“${n}.” ${foe.short} was never there.`), L(`${foe.short}の疑いは、完全には晴れていない。`, `${foe.short} is not entirely in the clear.`)) },
    { cls: 'end7', bg: roomUrl('butsuma'), sound: () => { sfx.drum(); sfx.bigBell(); },
      art: <><b className="nm">{ai.short}</b><Portrait id={c.ai} expr="blank" glitch={1} className="c" /></>,
      say: [L('顔を借りた。声を借りた。涙も、借りた。', 'The face was borrowed. The voice was borrowed. So were the tears.'), L('罪だけが、自分のものだ。……お前だ。', 'Only the sin is its own. ...It was you.')] },
  ];
  const [n, setN] = useState(0); // 二行で一枚
  const at = n >> 1, last = n === P.length * 2 - 1;
  const done = useRef(onDone); done.current = onDone;
  const lock = useRef(0);
  useEffect(() => { P[at]!.sound(); }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (n % 2) sfx.beat(true); hear({ text: P[at]!.say[n % 2]! }); }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const next = () => { if (performance.now() - lock.current < 260) return; lock.current = performance.now(); if (last) done.current(); else setN((v) => v + 1); };
    const text = P[at]!.say[n % 2]!;
    const id = setTimeout(next, (last ? 3400 : 1500) + text.length * L(62, 34));
    const kd = (e: KeyboardEvent) => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); next(); } };
    addEventListener('keydown', kd); addEventListener('pointerdown', next);
    return () => { clearTimeout(id); removeEventListener('keydown', kd); removeEventListener('pointerdown', next); };
  }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`etoki ${EN ? 'en' : ''}`}>
      <div className="maki" style={{ transform: `translateX(${130 - at * 1360}px)` }}>
        {P.map((p, i) => (
          <section key={i} className={`${p.cls} ${i < at ? 'past' : i === at ? `now k${n % 2}` : 'yet'}`}>
            <div className="bg" style={{ backgroundImage: p.bg }} />{Math.abs(i - at) < 2 && p.art}
          </section>
        ))}
      </div>
      <h3>{L('絵解き', 'The Picture Scroll')}</h3>
      <div className="narr"><p key={n}>{P[at]!.say[n % 2]}</p></div>
      <div className="dots">{P.map((_, i) => <i key={i} className={i <= at ? 'on' : ''} />)}</div>
    </div>
  );
}
