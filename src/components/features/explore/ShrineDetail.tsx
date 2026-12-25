import React, { useState } from 'react';
import { describeShrine, findGreatShrine, toYashiroId } from '../../../constants/greatShrines';
import { isMemorialShrine } from '../../../constants/memorialShrines';
import { getPart } from '../../../constants/shrineParts';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { Shrine } from '../../../types';
import { formatDate, formatDistance } from '../../../utils/formatUtils';
import { isNative } from '../../../utils/native';
import { checkArrival, getDistance, requestLocation, UserLocation } from '../../../utils/geoUtils';
import { countRewardedShrines, findYashiroVisit, getNextMilestone, hasVisitedToday } from '../../../utils/shrineGame';
import Icon from '../../common/Icon';
import { PartThumb } from '../../common/PartList';
import './ShrineDetail.css';

interface ShrineDetailProps {
  shrine: Shrine;
  game: ShrineGame;
  userLocation: UserLocation | null;
  onClose: () => void;
  onVisited: (shrine: Shrine) => void;
  onPrayFromAfar: (shrine: Shrine) => void;
}

const ShrineDetail: React.FC<ShrineDetailProps> = ({
  shrine,
  game,
  userLocation,
  onClose,
  onVisited,
  onPrayFromAfar
}) => {
  const [isChecking, setIsChecking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const visits = game.state.visits.filter(visit => visit.shrineId === shrine.id);
  const lastVisit = visits[visits.length - 1];
  const isDoneToday = hasVisitedToday(game.state, shrine.id, Date.now());
  const great = findGreatShrine(shrine.id);
  const isMemorial = isMemorialShrine(shrine.name);
  const milestone = getNextMilestone(game.state);

  const handleVisit = async () => {
    setIsChecking(true);
    setMessage(null);
    try {
      const location = await requestLocation();
      const arrival = checkArrival(location, shrine.location);
      if (arrival === 'arrived') {
        onVisited(shrine);
        return;
      }
      setMessage(
        arrival === 'unclear'
          ? `今の位置は誤差が約${formatDistance(location.accuracy)}あり、判断できませんでした。空の見える場所でもう一度お試しください${
              isNative() ? '。端末の設定で「正確な位置情報」を許可しているかも、確かめてください' : ''
            }`
          : `まだ境内から離れています（約${formatDistance(getDistance(location, shrine.location))}）。着いたら、もう一度押してください`
      );
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setIsChecking(false);
    }
  };

  const { lat, lng, address } = shrine.location;
  return (
    <div className="shrine-detail">
      <button type="button" className="shrine-detail-close" aria-label="一覧に戻る" onClick={onClose}>
        <Icon name="close" />
      </button>
      {shrine.kana && <p className="shrine-detail-kana">{shrine.kana}</p>}
      <h2>{shrine.name}</h2>
      <p className="shrine-detail-place">
        {[address, userLocation && `約${formatDistance(getDistance(userLocation, shrine.location))}`]
          .filter(Boolean)
          .join(' ・ ')}
      </p>

      {great && (
        <div className="shrine-detail-great">
          <PartThumb id={toYashiroId(great)} size={132} />
          <p>
            {describeShrine(great)}
            {great.deity && <small>{great.deity}</small>}
            <b>{findYashiroVisit(game.state, great) ? '写しを授かりました' : '参拝すると、この社の写しを授かります'}</b>
          </p>
        </div>
      )}

      {(lastVisit || !great) && (
        <p className="shrine-detail-gift">
          {lastVisit
            ? `これまでに${visits.length}回参拝（前回 ${formatDate(lastVisit.timestamp)}）`
            : isMemorial
            ? '参拝帳に記録できます。戦没者を慰霊する神社のため、部品や文化資本は授かりません'
            : milestone && milestone.shrines === countRewardedShrines(game.state) + 1
            ? `はじめての参拝で「${milestone.parts.map(id => getPart(id).name)[0]}」を授かります`
            : 'はじめての参拝で「鳥居」を授かります'}
        </p>
      )}

      {message && <p className="shrine-detail-message" role="status">{message}</p>}

      <button
        type="button"
        className="button button-primary"
        disabled={isDoneToday || isChecking}
        onClick={handleVisit}
      >
        {isDoneToday ? '今日は参拝しました' : isChecking ? '位置を確かめています…' : '着いたので参拝する'}
      </button>
      <div className="shrine-detail-sub">
        {!isMemorial && (
          <button type="button" className="button" onClick={() => onPrayFromAfar(shrine)}>
            <Icon name="pray" size={20} />
            遠くから祈る
          </button>
        )}
        <a
          className="button"
          href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Icon name="route" size={20} />
          経路を見る
        </a>
      </div>
      <p className="shrine-detail-note">
        位置は参拝の確認にだけ使い、保存しません。神前では画面を閉じて、ゆっくりお参りください。
        非公式のアプリで、神社との提携はありません。{great && '写しはアプリの中の絵で、神社の授与品ではありません。'}
      </p>
    </div>
  );
};

export default ShrineDetail;
