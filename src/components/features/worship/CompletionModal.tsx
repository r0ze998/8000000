import React, { useEffect, useState } from 'react';
import { getGreatShrine } from '../../../constants/greatShrines';
import { getGuest } from '../../../constants/guests';
import { getPart } from '../../../constants/shrineParts';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { OmikujiResult, PartId, Reward, VisitRecord } from '../../../types';
import { getPresentGuests } from '../../../utils/guests';
import { canDrawOmikuji } from '../../../utils/shrineGame';
import Modal from '../../common/Modal';
import PartList, { PartThumb } from '../../common/PartList';
import BackupPrompt from '../../common/BackupPrompt';
import VisitSeal from '../profile/VisitSeal';
import './CompletionModal.css';

export interface Completion {
  title: string;
  reward: Reward;
  /** 参拝したとき、帳面に押す印 */
  visit?: VisitRecord;
}

interface CompletionModalProps {
  completion: Completion;
  game: ShrineGame;
  shrineName: string;
  onPlace: (id: PartId) => void;
  onClose: () => void;
}

const CompletionModal: React.FC<CompletionModalProps> = ({ completion, game, shrineName, onPlace, onClose }) => {
  const { title, reward, visit } = completion;
  const [omikuji, setOmikuji] = useState<{ result: OmikujiResult; parts: PartId[] } | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  // 慰霊の神社では何も授からない
  const firstPart: PartId | undefined = reward.parts[0];
  const yashiro = firstPart && getGreatShrine(firstPart);
  // 祈ると来客が増える。慰霊の参拝も含め、参拝のときは触れない
  const guests = visit ? [] : getPresentGuests(game.state, Date.now());
  const canDraw = canDrawOmikuji(game.state, Date.now());

  // 振っている間に閉じたら引かなかったことにして、あとで引けるようにする
  const { drawOmikuji } = game;
  useEffect(() => {
    if (!isDrawing) return undefined;
    const timer = setTimeout(() => {
      setOmikuji(drawOmikuji());
      setIsDrawing(false);
    }, 900);
    return () => clearTimeout(timer);
  }, [isDrawing, drawOmikuji]);

  return (
    <Modal title={omikuji ? 'おみくじ' : title} onClose={onClose}>
      {omikuji ? (
        <div className="completion">
          <div className="omikuji-paper">
            <svg className="omikuji-frame" viewBox="0 0 260 300" preserveAspectRatio="none" aria-hidden="true">
              <rect x="8" y="8" width="244" height="284" />
              <rect x="13" y="13" width="234" height="274" />
            </svg>
            <p className="omikuji-title">御神籤</p>
            <p className="omikuji-rank">{omikuji.result.rank}</p>
            <p className="omikuji-message">{omikuji.result.message}</p>
          </div>
          <p className="completion-lead">おみくじと一緒に授かりました</p>
          <PartList parts={omikuji.parts} />
        </div>
      ) : (
        <div className="completion">
          <div className={`completion-picture ${firstPart ? '' : 'quiet'}`}>
            {firstPart && yashiro ? (
              <PartThumb id={firstPart} size={250} />
            ) : visit ? (
              <VisitSeal visit={visit} size={164} />
            ) : (
              firstPart && <PartThumb id={firstPart} size={190} />
            )}
          </div>
          <h2>{title}</h2>
          {firstPart && yashiro && (
            <p className="completion-yashiro">
              <b>{yashiro.name}</b>の写しを授かりました
              <small>{getPart(firstPart).description}</small>
            </p>
          )}
          <p className="completion-lead">
            {firstPart ? `文化資本 +${reward.culturalCapital}` : '参拝帳に記録しました'}
          </p>
          {reward.grownTo && <p className="completion-grown">境内が「{reward.grownTo.name}」に広がりました</p>}
          <PartList parts={yashiro ? reward.parts.slice(1) : reward.parts} />
          {guests.length > 0 && <p className="completion-guests">境内に、{guests.map(({ id }) => getGuest(id).name).join('、')}が来ています</p>}
          {visit && <BackupPrompt state={game.state} shrineName={shrineName} />}
        </div>
      )}

      <div className="completion-actions">
        {canDraw && !omikuji ? (
          <button type="button" className="button button-primary" onClick={() => setIsDrawing(true)} aria-busy={isDrawing}>
            <span className={isDrawing ? 'omikuji-shake' : ''}>
              {isDrawing ? '振っています…' : '今日のおみくじを引く'}
            </span>
          </button>
        ) : (
          firstPart && (
            <button type="button" className="button button-primary" onClick={() => onPlace(firstPart)}>
              {yashiro ? 'この社' : getPart(firstPart).name}を境内に置く
            </button>
          )
        )}
        <button type="button" className="button button-plain" onClick={onClose}>
          閉じる
        </button>
      </div>
    </Modal>
  );
};

export default CompletionModal;
