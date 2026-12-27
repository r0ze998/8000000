import React, { useState } from 'react';
import { findGoen, getGoenLevel, getNextGoenLevel, Goen, toGoenPart } from '../../../constants/goen';
import { describeShrine, findGreatShrine, toYashiroId } from '../../../constants/greatShrines';
import { findEnshrined } from '../../../constants/kami';
import { findHostId } from '../../../constants/innerShrines';
import { isMemorialShrine } from '../../../constants/memorialShrines';
import { getPart } from '../../../constants/shrineParts';
import { findGoenWear } from '../../../constants/wear';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { Shrine } from '../../../types';
import { ArrivalReading } from '../../../types/ledger';
import { formatDate, formatDistance } from '../../../utils/formatUtils';
import { isNative } from '../../../utils/native';
import { getArrival } from '../../../utils/arrival';
import { describeRule, isRuleDay } from '../../../utils/matsuri';
import { checkArrival, getDistance, readArrival, requestLocation, UserLocation } from '../../../utils/geoUtils';
import { countGoen, countRewardedShrines, findYashiroVisit, getNextMilestone, hasVisitedToday, isUnchecked } from '../../../utils/shrineGame';
import { canBeUjigami, countVisitDays, listVisitWords } from '../../../utils/ujigami';
import Icon from '../../common/Icon';
import { PartThumb } from '../../common/PartList';
import UjigamiModal from '../ujigami/UjigamiModal';
import InnerTour from './InnerTour';
import './ShrineDetail.css';

interface ShrineDetailProps {
  shrine: Shrine;
  game: ShrineGame;
  shrines: Shrine[];
  visitedIds: Set<string>;
  userLocation: UserLocation | null;
  onClose: () => void;
  onSelect: (shrine: Shrine) => void;
  onArrived: (shrine: Shrine, reading: ArrivalReading) => void;
  /** 着いたまま記録していない社で、案内に戻る */
  onReturn: () => void;
  /** 自分で加えた神社を、地図の印で確かめ直す */
  onCheck: (shrine: Shrine) => Promise<unknown>;
}

/** これより近ければ、参道にいるかもしれないので、本殿のほうへ案内する (m) */
const NEAR_DISTANCE = { great: 1500, other: 600 };

const ShrineDetail: React.FC<ShrineDetailProps> = ({
  shrine,
  game,
  shrines,
  visitedIds,
  userLocation,
  onClose,
  onSelect,
  onArrived,
  onReturn,
  onCheck
}) => {
  const [isChecking, setIsChecking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const visits = game.state.visits.filter(visit => visit.shrineId === shrine.id);
  const lastVisit = visits[visits.length - 1];
  const isDoneToday = hasVisitedToday(game.state, shrine.id, Date.now());
  const great = findGreatShrine(shrine.id);
  const isMemorial = isMemorialShrine(shrine.name);
  const hostId = findHostId(shrine);
  const isInner = hostId !== undefined;
  const host = isInner ? shrines.find(({ id }) => id === hostId) : undefined;
  const milestone = getNextMilestone(game.state);
  const isRecordOnly = isUnchecked(shrine);
  const goen = isRecordOnly ? null : findGoen(shrine.name);
  const newWear = goen && game.state.settings.showAvatar && !countGoen(game.state.visits).has(goen.id) ? findGoenWear(goen.id) : undefined;
  const isUjigami = game.state.ujigami?.shrineId === shrine.id;
  const [isUjigamiOpen, setIsUjigamiOpen] = useState(false);
  const lastWord = listVisitWords(game.state.visits, shrine.id)[0];
  const isMarked = game.state.bookmarks.some(item => item.shrineId === shrine.id);

  const isArrived = getArrival(game.state, Date.now())?.shrineId === shrine.id;

  const handleVisit = async () => {
    setIsChecking(true);
    setMessage(null);
    try {
      const location = await requestLocation();
      const arrival = checkArrival(location, shrine.location, isInner);
      const distance = getDistance(location, shrine.location);
      if (arrival === 'arrived') {
        // 地図に印が載ったかもしれないので、参拝のたびに確かめ直す
        if (isRecordOnly) await onCheck(shrine);
        onArrived(shrine, readArrival(location, shrine.location));
        return;
      }
      setMessage(
        arrival === 'unclear'
          ? `今の位置は誤差が約${formatDistance(location.accuracy)}あり、判断できませんでした。空の見える場所でもう一度お試しください${
              isNative() ? '。端末の設定で「正確な位置情報」を許可しているかも、確かめてください' : ''
            }`
          : distance <= NEAR_DISTANCE[great ? 'great' : 'other']
          ? isInner
            ? `もう少しです。この社のすぐそばまで進んで、もう一度押してください（約${formatDistance(distance)}）`
            : `もう少しです。本殿のほうへ進んで、もう一度押してください（本殿まで約${formatDistance(distance)}）`
          : `まだ境内から離れています（約${formatDistance(distance)}）。着いたら、もう一度押してください`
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
            {great.festival && <small>{isRuleDay(great.festival, Date.now()) ? '今日は例祭です' : `例祭 ${describeRule(great.festival)}`}</small>}
            <b>{findYashiroVisit(game.state, great) ? '写しを授かりました' : '参拝すると、この社の写しを授かります'}</b>
          </p>
        </div>
      )}

      {host && (
        <button type="button" className="shrine-detail-host" onClick={() => onSelect(host)}>
          <span>
            <b>{host.name}</b>
            この社がある、神社を見る
          </span>
          <Icon name="chevron" size={20} />
        </button>
      )}

      {goen && <GoenNote goen={goen} shrines={countGoen(game.state.visits).get(goen.id) ?? 0} isVisited={visits.length > 0} isShort={Boolean(great)} />}
      {newWear && (
        <p className="shrine-detail-wear">
          <PartThumb id={`wear-${newWear.id}`} size={40} />
          はじめてのご縁に、分身の「{newWear.name}」も授かります
        </p>
      )}

      {isRecordOnly && !isMemorial && (
        <p className="shrine-detail-gift">
          {shrine.check === 'waiting'
            ? '地図の印を、まだ確かめていません。参拝を記録しておくと、確かめられたときに授かります'
            : '地図に神社の印が見つからないため、参拝帳への記録だけになります。部品は授からず、境内も広がりません'}
        </p>
      )}

      {(lastVisit || (!great && (isMemorial || (!isRecordOnly && (milestone || isInner))))) && (
        <p className="shrine-detail-gift">
          {lastVisit
            ? `これまでに${visits.length}回参拝（前回 ${formatDate(lastVisit.timestamp)}）${lastWord ? `。前の言葉は「${lastWord.word}」` : ''}`
            : isMemorial
            ? '参拝帳に記録できます。戦没者を慰霊する神社のため、部品は授からず、境内も広がりません'
            : isInner
            ? `はじめての参拝で、小物を1つ授かります。${goen ? 'ご縁にも数えます。' : ''}境内を広げるのは、本社の参拝です`
            : milestone && milestone.shrines === countRewardedShrines(game.state) + 1
            ? `はじめての参拝で「${milestone.parts.map(id => getPart(id).name)[0]}」も授かります`
            : 'はじめての参拝で「鳥居」も授かります'}
        </p>
      )}

      {/* 説明が長くても、いつも見える所に置く */}
      <div className="shrine-detail-action">
        {message && <p className="shrine-detail-message" role="status">{message}</p>}
        <button
          type="button"
          className="button button-primary"
          disabled={isDoneToday || isChecking}
          onClick={isArrived ? onReturn : handleVisit}
        >
          {isDoneToday ? '今日は参拝しました' : isChecking ? '位置を確かめています…' : isArrived ? 'お参りを終えました' : '着きました'}
        </button>
      </div>
      <div className="shrine-detail-sub">
        <button type="button" className="button" aria-pressed={isMarked} onClick={() => game.toggleBookmark(shrine)}>
          <Icon name={isMarked ? 'check' : 'mark'} size={20} />
          {isMarked ? '留めました' : '心に留める'}
        </button>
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
      {!isInner && <InnerTour host={shrine} shrines={shrines} visitedIds={visitedIds} onSelect={onSelect} />}
      {canBeUjigami(shrine.name) && (
        <button type="button" className={`shrine-detail-ujigami ${isUjigami ? 'chosen' : ''}`} onClick={() => setIsUjigamiOpen(true)}>
          <PartThumb id={`kami-${isUjigami && game.state.ujigami ? game.state.ujigami.kamiId : findEnshrined(shrine.id, shrine.name)[0]?.id ?? 'ubusuna'}`} size={52} />
          <span>
            <b>{isUjigami ? 'いまの氏神さまです' : '氏神さまにする'}</b>
            {isUjigami ? `${countVisitDays(game.state.visits, shrine.id)}日お参りしました` : 'この社の神さまを、境内へお迎えします'}
          </span>
          <Icon name="chevron" size={20} />
        </button>
      )}
      {isUjigamiOpen && (
        <UjigamiModal
          game={game}
          place={isUjigami ? undefined : { shrineId: shrine.id, shrineName: shrine.name }}
          onClose={() => setIsUjigamiOpen(false)}
        />
      )}
      <p className="shrine-detail-note">
        位置は参拝の確認にだけ使い、保存しません。鳥居の前で「着きました」を押し、記録はお参りのあとにどうぞ。
        非公式のアプリで、神社との提携はありません。{goen && 'ご縁は神社の名前から見分けています。'}{great && '写しはアプリの中の絵で、神社の授与品ではありません。'}
      </p>
    </div>
  );
};

interface GoenNoteProps {
  goen: Goen;
  /** この縁で参拝した社の数 */
  shrines: number;
  isVisited: boolean;
  /** 写しの説明と並ぶときは、手短にする */
  isShort: boolean;
}

/** その社に参拝すると、境内のご縁の社がどうなるか */
const GoenNote: React.FC<GoenNoteProps> = ({ goen, shrines, isVisited, isShort }) => {
  const next = getNextGoenLevel(shrines);
  const rest = next ? next.shrines - shrines : 0;
  let effect = `${goen.name}の社は、${shrines}社とご縁を結びました`;
  if (next && !isVisited && rest === 1) effect = `参拝すると、境内に${goen.name}の「${next.suffix}」が${shrines ? '育ちます' : '建ちます'}`;
  else if (next) effect = `境内の社が「${next.suffix}」に育つまで、あと${rest}社`;
  return (
    <div className="shrine-detail-goen">
      <PartThumb id={toGoenPart(goen.id, getGoenLevel(shrines + (isVisited ? 0 : 1)) || 1)} size={isShort ? 52 : 72} />
      <p>
        <b>{goen.name}</b>
        {!isShort && goen.note}
        <small>{effect}</small>
      </p>
    </div>
  );
};

export default ShrineDetail;
