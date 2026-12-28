import { useEffect, useRef } from 'react';
import { PEOPLE, type PersonId } from '../engine';
import { hush, sfx } from './audio';
import { pct, Portrait, useAdvance } from './bits';
import { Motes } from './fx';
import { EN, L } from './lang';

export interface CutData { who: PersonId; phrase: string; gained: number; ai: 0 | 1 | 2 | 3; /** 嘘ではなく、間違った推理を覆した */ flaw?: boolean }

/** 無音 → 「剥」 → 紙が裂けて素顔が覗く。およそ 2.9 秒 */
export function CutIn({ data, onDone, onImpact }: { data: Omit<CutData, 'who'> & { who: PersonId | 'genzo' }; onDone: () => void; onImpact: () => void }) {
  const cb = useRef({ onDone, onImpact });
  cb.current = { onDone, onImpact };
  const born = useRef(performance.now());
  useEffect(() => {
    hush(1500);
    const ids = [
      setTimeout(() => { sfx.slam(); cb.current.onImpact(); }, 280),
      setTimeout(() => { if (data.ai) sfx.glitch(data.ai); }, 1150),
      setTimeout(() => { if (data.gained) sfx.coin(); }, 1650),
      setTimeout(() => cb.current.onDone(), 3300),
    ];
    return () => ids.forEach(clearTimeout);
  }, [data]);
  const skip = () => { if (performance.now() - born.current > 1300) onDone(); };
  useAdvance(skip);
  return (
    <div className={`cut ${data.ai > 1 ? 'ai' : ''}`} onClick={skip}>
      <div className="freeze" /><div className="bg" /><div className="rays" /><Motes kind="ember" n={70} />
      <div className="hagu" aria-label={data.flaw ? L('覆した', 'Overturned') : L('剥がした', 'Unmasked')}>{data.flaw ? '覆' : '剥'}{EN && <b>{data.flaw ? 'OVERTURNED' : 'UNMASKED'}</b>}</div>
      <div className="rip" />
      <Portrait mind id={data.who} expr={data.ai > 2 ? 'glitch' : 'panic'} glitch={data.ai} className="face" />
      <div className="by">{data.who === 'genzo' ? L('黒椿 玄蔵', 'Genzo Kurotsubaki') : PEOPLE[data.who].name}</div>
      <div className="q" style={{ fontSize: Math.max(L(62, 54), Math.min(L(128, 104), 1500 / (data.phrase.length * L(1, 0.52)))) }}><span>{data.phrase}</span></div>
      {data.gained > 0 && <div className="gain">{L('濃墨を斬った　取り分 ＋', 'Dark-ink cut! Share +')}{pct(data.gained)}</div>}
    </div>
  );
}
