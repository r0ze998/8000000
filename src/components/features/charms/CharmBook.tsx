import React, { useState } from 'react';
import {
  Charm,
  CHARM_CHOICE_AT,
  CHARM_IDS,
  CHARM_ODDS,
  CHARM_PITY,
  CharmGrade,
  DAY_CHARMS,
  findDayCharm,
  GRADE_NAMES,
  LOOKS,
  toCharmId,
  USUAL_CHARMS
} from '../../../constants/charms';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { PartId } from '../../../types';
import { countCharmDraws } from '../../../utils/charms';
import { PartThumb } from '../../common/PartList';
import CharmCard from './CharmCard';
import CharmPacks from './CharmPacks';
import CharmPicker from './CharmPicker';
import './Charms.css';

interface CharmBookProps {
  game: ShrineGame;
  onPlace: (id: PartId) => void;
  onFind: (id: PartId) => void;
}

const GRADES: CharmGrade[] = ['usual', 'rare', 'finest'];

/** 縁起物帖。30種と、出る割合と、組の売り場 */
const CharmBook: React.FC<CharmBookProps> = ({ game, onPlace, onFind }) => {
  const { state } = game;
  const [opened, setOpened] = useState<Charm | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const known = new Set(state.charms.map(({ id }) => id));
  const rest = CHARM_CHOICE_AT - countCharmDraws(state);

  const renderList = (charms: Charm[]) => (
    <ul className="charm-list">
      {charms.map(charm => {
        const ids = LOOKS.map(look => toCharmId(charm.kind, look));
        const owned = ids.filter(id => known.has(id));
        const day = findDayCharm(charm.kind)?.day;
        return (
          <li key={charm.kind}>
            <button type="button" className={owned.length ? 'met' : ''} onClick={() => setOpened(charm)}>
              <PartThumb id={owned[owned.length - 1] ?? (ids[0] as PartId)} size={92} />
              <b>{charm.name}</b>
              {day && (
                <small>
                  {day.split(/[（）]/).filter(Boolean).map(line => (
                    <span key={line}>{line}</span>
                  ))}
                </small>
              )}
              <span className="charm-dots" role="img" aria-label={`4つの色柄のうち${owned.length}つ`}>
                {ids.map(id => (
                  <i key={id} className={known.has(id) ? 'on' : ''} />
                ))}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="charm-book">
      <section>
        <h2>
          縁起物帖
          <span>{CHARM_IDS.filter(id => known.has(id)).length} / {CHARM_IDS.length}</span>
        </h2>
        <p>手を合わせた日のおみくじに、1つ付いてきます。色柄が違っても、働きに差はありません。</p>
        {state.charmChoices > 0 && (
          <button type="button" className="button button-primary charm-choose" onClick={() => setIsPicking(true)}>
            好きな縁起物を選ぶ（あと{state.charmChoices}つ）
          </button>
        )}
        <h3>ふだんの20種</h3>
        {renderList(USUAL_CHARMS)}
        <h3>その日だけの10種</h3>
        <p>その日のおみくじで、まだ持っていない色柄が必ず1つ出ます。毎年めぐってきて、販売はしません。</p>
        {renderList(DAY_CHARMS)}
      </section>

      <section className="charm-odds">
        <h3>おみくじで出る割合</h3>
        <dl>
          {GRADES.map(grade => (
            <div key={grade}>
              <dt>{GRADE_NAMES[grade]}</dt>
              <dd>{CHARM_ODDS[grade]}%</dd>
            </div>
          ))}
        </dl>
        <ul>
          <li>{CHARM_PITY.rare}回のうち1回は、めずらしいかとっておきが出ます。とっておきは、遅くとも{CHARM_PITY.finest}回目に出ます。</li>
          <li>同じ品は重なりません。1つの段を引き終えると、残りの段で割合を分け合います。</li>
          <li>大吉でも凶でも、割合は同じです。引けるのは1日1回で、お金や糸で回数は増えません。</li>
          <li>
            {rest > 0
              ? `ふだんの縁起物をあと${rest}回授かると、そのあとは好きなものを選べます。買った品は、この回数に入りません。買った品で引くものが先に尽きたときは、持っている品がもう1つ届きます。`
              : '80回授かったので、おみくじのたびに好きなものを選べます。'}
          </li>
        </ul>
      </section>

      <CharmPacks game={game} />

      {opened && <CharmCard charm={opened} game={game} onPlace={onPlace} onFind={onFind} onClose={() => setOpened(null)} />}
      {isPicking && <CharmPicker game={game} onChosen={() => setIsPicking(false)} onClose={() => setIsPicking(false)} />}
    </div>
  );
};

export default CharmBook;
