import React, { useMemo, useState } from 'react';
import { getKouByIndex, KOU, KOU_COUNT } from '../../../constants/koyomi';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { formatSpan } from '../../../utils/formatUtils';
import { getComingFestivals, getFestival, getKou, getKouDate, getKouIndex } from '../../../utils/koyomi';
import Icon from '../../common/Icon';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import './KoyomiModal.css';

interface KoyomiModalProps {
  game: ShrineGame;
  now: Date;
  onPray: () => void;
  onClose: () => void;
}

const CENTER = 150;
const RADIUS = 130;
const DAY = 86400000;
/** 一度に並べる、自分の言葉 */
const WORDS_SHOWN = 5;

/** 夏至を上、冬至を下にして、時計回りに一年を並べる。返すのは度 */
const toAngle = (index: number) => 180 + 315 + index * 5;
const toPoint = (degrees: number, radius: number): [number, number] => {
  const a = (degrees * Math.PI) / 180;
  return [CENTER + Math.cos(a) * radius, CENTER + Math.sin(a) * radius];
};
const SEASONS = [
  { label: '春', index: 0 }, { label: '夏', index: 18 }, { label: '秋', index: 36 }, { label: '冬', index: 54 }
];

/** 一年の輪。72 の目盛りをなぞると、その候を選べる */
const YearRing: React.FC<{ selected: number; today: number; prayed: Set<number>; onSelect: (index: number) => void }> = ({ selected, today, prayed, onSelect }) => {
  const handlePointer = (event: React.PointerEvent<SVGCircleElement>) => {
    if (event.type === 'pointermove' && !event.buttons) return;
    if (event.type === 'pointerdown') event.currentTarget.setPointerCapture(event.pointerId);
    const box = (event.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
    const angle = (Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2) * 180) / Math.PI;
    onSelect((((Math.floor((angle - toAngle(0)) / 5) % KOU_COUNT) + KOU_COUNT) % KOU_COUNT));
  };
  const [markX, markY] = toPoint(toAngle(today) + 2.5, RADIUS + 14);

  return (
    <svg className="koyomi-ring" viewBox="0 0 300 300" aria-hidden="true">
      {KOU.map(({ index }) => {
        const angle = toAngle(index) + 2.5;
        const isChosen = index === selected;
        const [x1, y1] = toPoint(angle, RADIUS - (isChosen ? 14 : 7));
        const [x2, y2] = toPoint(angle, RADIUS + (isChosen ? 8 : 5));
        const state = isChosen ? 'chosen' : prayed.has(index) ? 'prayed' : '';
        return <line key={index} className={state} data-season={Math.floor(index / 18)} x1={x1} y1={y1} x2={x2} y2={y2} />;
      })}
      {SEASONS.map(({ label, index }) => {
        const [x, y] = toPoint(toAngle(index), RADIUS - 25);
        return <text key={label} x={x} y={y}>{label}</text>;
      })}
      <circle className="koyomi-ring-today" cx={markX} cy={markY} r="3.5" />
      <circle className="koyomi-ring-touch" cx={CENTER} cy={CENTER} r={RADIUS} onPointerDown={handlePointer} onPointerMove={handlePointer} />
    </svg>
  );
};

/** 暦。いまの候と、一年の景色をたどる */
const KoyomiModal: React.FC<KoyomiModalProps> = ({ game, now, onPray, onClose }) => {
  const time = now.getTime();
  const today = getKou(time);
  const festival = getFestival(time);
  const [selected, setSelected] = useState(today.index);
  const { prayers } = game.state;
  const byKou = useMemo(() => prayers.map(prayer => ({ prayer, index: getKouIndex(prayer.timestamp) })), [prayers]);
  const prayed = useMemo(() => new Set(byKou.map(({ index }) => index)), [byKou]);

  const kou = getKouByIndex(selected);
  const from = getKouDate(selected, time);
  // 次の候の前の日まで。数え始めを候の中に置き、年をまたいでもずれないようにする
  const until = getKou(from + DAY).until - DAY / 2;
  const words = byKou.filter(({ prayer, index }) => index === selected && prayer.word).reverse();
  const move = (step: number) => setSelected(index => (index + step + KOU_COUNT) % KOU_COUNT);
  const isToday = selected === today.index;

  return (
    <Modal title="暦" onClose={onClose}>
      <div className="koyomi">
        <h2>暦</h2>
        {festival && (
          <section className="koyomi-festival">
            <PartThumb id={`sign-${festival.id}`} size={96} />
            <div>
              <h3>
                {festival.name}
                <small>{festival.reading}</small>
              </h3>
              <p>{festival.note}。</p>
            </div>
            <button type="button" className="button button-primary" onClick={onPray}>
              祈りに行く
            </button>
          </section>
        )}

        <div className="koyomi-wheel">
          <YearRing selected={selected} today={today.index} prayed={prayed} onSelect={setSelected} />
          <PartThumb key={selected} id={`sign-${selected}`} size={174} />
        </div>

        <div className="koyomi-name">
          <button type="button" aria-label="前の候" onClick={() => move(-1)}>
            <Icon name="chevron" size={22} />
          </button>
          <div role="status">
            <p>
              {kou.sekki.name}・{kou.part}
            </p>
            <h3>{kou.name}</h3>
            <p>{kou.reading}</p>
          </div>
          <button type="button" aria-label="次の候" onClick={() => move(1)}>
            <Icon name="chevron" size={22} />
          </button>
        </div>
        <p className="koyomi-date">
          {formatSpan(from, until)}
          {isToday ? (
            <b>いま</b>
          ) : (
            <button type="button" onClick={() => setSelected(today.index)}>
              いまの候へ
            </button>
          )}
        </p>
        <p className="koyomi-meaning">{kou.meaning}</p>
        <p className="koyomi-note">{kou.note}</p>

        {words.length > 0 && (
          <section className="koyomi-words">
            <h3>この候に残した言葉</h3>
            <ul>
              {words.slice(0, WORDS_SHOWN).map(({ prayer }) => (
                <li key={prayer.id}>
                  <q>{prayer.word}</q>
                  <small>{new Date(prayer.timestamp).getFullYear()}年</small>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="koyomi-coming">
          <h3>その日だけの所作がある日</h3>
          <ul>
            {getComingFestivals(time).map(({ festival: { id, name, step }, at }) => (
              <li key={id}>
                <span>
                  {new Date(at).getMonth() + 1}月{new Date(at).getDate()}日
                </span>
                <b>{name}</b>
                <small>{step}</small>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Modal>
  );
};

export default KoyomiModal;
