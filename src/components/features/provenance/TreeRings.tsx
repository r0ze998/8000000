import React, { useMemo } from 'react';
import { parseTree } from '../../../constants/trees';
import { PrayerRecord, Sky, TreeId } from '../../../types';
import { getSky } from '../../../utils/skyUtils';
import './TreeRings.css';

interface TreeRingsProps {
  id: TreeId;
  /** 古い順 */
  prayers: PrayerRecord[];
  selected: number;
}

const HOURS: Array<{ sky: Sky; label: string }> = [
  { sky: 'dawn', label: '朝' },
  { sky: 'day', label: '昼' },
  { sky: 'dusk', label: '夕' },
  { sky: 'night', label: '夜' }
];
const CENTER = 100;
const OUTER = 88;
/** これより多い輪は、間を省いて描く。選んだ輪は必ず描く */
const DRAWN = 140;
const GOLDEN = 2.39996;

/** 少しゆがんだ、木の切り口の輪。ゆがみ方は木ごとに同じで、輪どうしは交わらない */
const trace = (radius: number, phase: number) =>
  `${Array.from({ length: 60 }, (_, i) => {
    const a = (i / 60) * Math.PI * 2;
    const r = radius * (1 + 0.035 * Math.sin(a * 2 + phase) + 0.018 * Math.sin(a * 5 + phase * 3));
    return `${i ? 'L' : 'M'}${(CENTER + Math.cos(a) * r).toFixed(1)} ${(CENTER + Math.sin(a) * r).toFixed(1)}`;
  }).join('')}Z`;

/** 木の切り口。中心がはじめの祈りで、外へ行くほど新しい */
export const RingDisc: React.FC<TreeRingsProps & { onSelect?: (index: number) => void }> = ({ id, prayers, selected, onSelect }) => {
  const look = parseTree(id);
  const phase = ((look?.seed ?? 0) % 628) / 100;
  const isBamboo = look?.species === 'bamboo';

  const { rings, core } = useMemo(() => {
    // 長く祈った日ほど、輪が広い
    const widths = prayers.map(({ duration }) => Math.sqrt(Math.max(60, Math.min(1800, duration))));
    const total = widths.reduce((sum, width) => sum + width, 0);
    const outer = 40 + (OUTER - 40) * Math.min(1, Math.sqrt((prayers.length - 1) / 60));
    const inner = isBamboo ? outer * 0.42 : 5;
    let radius = inner;
    return {
      core: inner,
      rings: prayers.map((prayer, i) => {
        const from = radius;
        radius += ((widths[i] as number) / total) * (outer - inner);
        return { prayer, from, to: radius, sky: getSky('auto', new Date(prayer.timestamp)) };
      })
    };
  }, [prayers, isBamboo]);

  const step = Math.ceil(rings.length / DRAWN);
  const last = rings[rings.length - 1];
  const chosen = rings[selected];
  if (!last) return null;

  const handlePointer = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!onSelect || (event.type === 'pointermove' && !event.buttons)) return;
    const box = event.currentTarget.getBoundingClientRect();
    const scale = (CENTER * 2) / box.width;
    const distance = Math.hypot(event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2) * scale;
    const index = rings.findIndex(ring => distance <= ring.to);
    onSelect(index < 0 ? rings.length - 1 : index);
  };

  return (
    <svg className="ring-disc" viewBox="0 0 200 200" aria-hidden="true" onPointerDown={handlePointer} onPointerMove={handlePointer}>
      <path className={isBamboo ? 'bark bamboo' : 'bark'} d={trace(last.to + 5, phase)} />
      {rings
        .map((ring, i) => ({ ...ring, i }))
        .filter(({ i }) => (rings.length - 1 - i) % step === 0)
        .reverse()
        .map(({ to, sky, i }) => (
          <path key={i} className={`ring ${isBamboo ? 'bamboo' : ''}`} data-hour={sky} d={trace(to, phase)} />
        ))}
      <path className={isBamboo ? 'pith bamboo' : 'pith'} d={trace(core, phase)} />
      {rings.map(({ prayer, from, to }, i) => {
        if (!prayer.word) return null;
        const radius = (from + to) / 2;
        return (
          <circle
            key={prayer.id}
            className="knot"
            cx={CENTER + Math.cos(i * GOLDEN) * radius}
            cy={CENTER + Math.sin(i * GOLDEN) * radius}
            r={Math.max(1.1, Math.min(3, (to - from) * 0.4))}
          />
        );
      })}
      {/* 太さは、輪の少ない木でも切り口を塗りつぶさないところまで */}
      {chosen && <path className="chosen" d={trace((chosen.from + chosen.to) / 2, phase)} strokeWidth={Math.min(5, Math.max(2.4, chosen.to - chosen.from))} />}
    </svg>
  );
};

/** 祈りの輪と、色の読み方。なぞると、その日の祈りを選べる */
const TreeRings: React.FC<TreeRingsProps & { onSelect: (index: number) => void }> = props => {
  const isBamboo = parseTree(props.id)?.species === 'bamboo';
  return (
    <div className="tree-rings">
      <RingDisc {...props} />
      <ul aria-hidden="true">
        {HOURS.map(({ sky, label }) => (
          <li key={sky}>
            <i data-hour={sky} className={isBamboo ? 'bamboo' : ''} />
            {label}
          </li>
        ))}
        <li>
          <i className="knot" />
          言葉
        </li>
      </ul>
    </div>
  );
};

export default TreeRings;
