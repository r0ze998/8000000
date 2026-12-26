import React from 'react';
import { getPart, PRAYER_MILESTONES } from '../../../constants/shrineParts';
import { GameState } from '../../../types';
import { countOwned, countPrayedDays, getNextPrayerGift } from '../../../utils/shrineGame';
import { PartThumb } from '../../common/PartList';
import './PrayerGifts.css';

/** 手を合わせた日の通算で届く、特別な品。まだの品も、姿と日数を先に見せる */
const PrayerGifts: React.FC<{ state: GameState }> = ({ state }) => {
  const days = countPrayedDays(state);
  const next = getNextPrayerGift(days);
  return (
    <section className="prayer-gifts">
      <h2>手を合わせた日の贈り物</h2>
      <p>
        {next ? `あと${next.days - days}日で、${getPart(next.part).name}。` : 'すべて届きました。'}
        続けてでなくても、休んでも、数は減りません
      </p>
      <ul>
        {PRAYER_MILESTONES.map(({ days: need, part }) => {
          const isOwned = countOwned(state, part) > 0;
          return (
            <li key={part} className={isOwned ? 'owned' : ''}>
              <PartThumb id={part} size={84} />
              <b>{getPart(part).name}</b>
              <small>{isOwned ? '授かりました' : need <= days ? '次の祈りで届きます' : `${need}日`}</small>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default PrayerGifts;
