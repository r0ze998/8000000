import React, { useEffect, useRef, useState } from 'react';
import { getGreatShrine } from '../../../constants/greatShrines';
import { getGoen, getGoenPartName, getNextGoenLevel, toGoenPart } from '../../../constants/goen';
import { getGuest } from '../../../constants/guests';
import { WORD_LENGTH } from '../../../constants/questions';
import { findSlip } from '../../../constants/omikuji';
import { getPart } from '../../../constants/shrineParts';
import { getNextTreeStage, getStageLabel, parseTree } from '../../../constants/trees';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { GoenProgress, OmikujiResult, PartId, PrayerRecord, Reward, VisitRecord } from '../../../types';
import { toKanjiNumber } from '../../../utils/formatUtils';
import { getPresentGuests } from '../../../utils/guests';
import { canDrawOmikuji, findTreePrayers, getNextLandStage } from '../../../utils/shrineGame';
import Modal from '../../common/Modal';
import PartList, { PartThumb } from '../../common/PartList';
import Phrase from '../../common/Phrase';
import TextForm from '../../common/TextForm';
import BackupPrompt from '../../common/BackupPrompt';
import { RingDisc } from '../provenance/TreeRings';
import VisitSeal from '../profile/VisitSeal';
import './CompletionModal.css';

export interface Completion {
  title: string;
  reward: Reward;
  /** 参拝したとき、帳面に押す印 */
  visit?: VisitRecord;
  prayer?: PrayerRecord;
}

interface CompletionModalProps {
  completion: Completion;
  game: ShrineGame;
  shrineName: string;
  onPlace: (id: PartId) => void;
  /** 境内に置いてある木を見にいく */
  onFind: (id: PartId) => void;
  onClose: () => void;
}

const CompletionModal: React.FC<CompletionModalProps> = ({ completion, game, shrineName, onPlace, onFind, onClose }) => {
  const { title, reward, visit } = completion;
  // 言葉を書き足せるので、いまの記録を読む
  const prayer = completion.prayer && game.state.prayers.find(item => item.id === completion.prayer?.id);
  const [isWriting, setIsWriting] = useState(false);
  const [omikuji, setOmikuji] = useState<{ result: OmikujiResult; parts: PartId[] } | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const paperRef = useRef<HTMLDivElement>(null);
  // 下のボタンを押して開くので、背の低い画面でもくじの頭から見せる
  useEffect(() => {
    paperRef.current?.scrollIntoView({ block: 'nearest' });
  }, [omikuji]);
  // 慰霊の神社では何も授からない
  const { tree } = reward;
  const look = tree && parseTree(tree.id);
  const rings = tree ? findTreePrayers(game.state, tree.id) : [];
  const nextStage = look && getNextTreeStage(look.growth);
  const firstPart: PartId | undefined = tree?.id ?? reward.parts[0];
  const yashiro = firstPart && getGreatShrine(firstPart);
  const goenPart = reward.goen?.isGrown ? toGoenPart(reward.goen.id, reward.goen.level) : undefined;
  const placeable = [yashiro ? firstPart : undefined, goenPart, firstPart].find(id => id && (game.state.inventory[id] ?? 0) > 0);
  const waited = visit?.wishedAt ? Math.round((visit.timestamp - visit.wishedAt) / 86400000) : 0;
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
          <div ref={paperRef} className="omikuji-paper">
            <svg className="omikuji-frame" viewBox="0 0 260 300" preserveAspectRatio="none" aria-hidden="true">
              <rect x="8" y="8" width="244" height="284" />
              <rect x="13" y="13" width="234" height="274" />
            </svg>
            <p className="omikuji-title">
              御神籤
              {omikuji.result.number && <span>第{toKanjiNumber(omikuji.result.number)}番</span>}
            </p>
            <p className="omikuji-rank">{omikuji.result.rank}</p>
            <p className="omikuji-message"><Phrase>{omikuji.result.message}</Phrase></p>
            <dl className="omikuji-omens">
              {findSlip(omikuji.result.number)?.omens.map(({ label, text }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
          </div>
          {omikuji.parts.length > 0 && (
            <>
              <p className="completion-lead">おみくじと一緒に授かりました</p>
              <PartList parts={omikuji.parts} />
            </>
          )}
        </div>
      ) : (
        <div className="completion">
          <div className={`completion-picture ${firstPart ? '' : 'quiet'}`}>
            {firstPart && yashiro ? (
              <PartThumb id={firstPart} size={250} />
            ) : goenPart ? (
              <PartThumb id={goenPart} size={220} />
            ) : visit ? (
              <VisitSeal visit={visit} size={164} />
            ) : (
              firstPart && <PartThumb id={firstPart} size={190} />
            )}
            {tree && !tree.isNew && <RingDisc id={tree.id} prayers={rings} selected={rings.length - 1} />}
          </div>
          <h2>{title}</h2>
          {firstPart && yashiro && (
            <p className="completion-yashiro">
              <b>{yashiro.name}</b>の写しを授かりました
              <small>{getPart(firstPart).description}</small>
            </p>
          )}
          {tree && look && (
            <p className="completion-lead">
              {tree.isNew ? '祈った日ごとに、この木が育ちます' : `${rings.length}回目の祈りが、年輪になりました`}
              {!tree.isNew && nextStage && <small>あと{nextStage.growth - look.growth}日祈ると、{getStageLabel(nextStage, look.species)}に</small>}
              {!tree.isGrown && <small>同じ木が育つのは、1日に1度です</small>}
            </p>
          )}
          {prayer?.word && <p className="completion-word">{prayer.word}</p>}
          {prayer && !prayer.word && !isWriting && (
            <button type="button" className="completion-write" onClick={() => setIsWriting(true)}>
              この木に、ひとこと残す
            </button>
          )}
          {prayer && isWriting && (
            <TextForm
              label="ひとこと"
              initial=""
              maxLength={WORD_LENGTH}
              onSave={word => {
                game.writeWord(prayer.id, word);
                setIsWriting(false);
              }}
            />
          )}
          {waited > 0 && <p className="completion-lead">心に留めてから{waited}日目の参拝です</p>}
          {reward.goen && <GoenNote goen={reward.goen} />}
          {!firstPart && <p className="completion-lead">参拝帳に記録しました</p>}
          {firstPart && getNextLandStage(game.state.culturalCapital) && (
            <p className="completion-lead">文化資本 +{reward.culturalCapital}</p>
          )}
          {reward.grownTo && <p className="completion-grown">境内が「{reward.grownTo.name}」に広がりました</p>}
          <PartList parts={reward.parts.filter(id => !(yashiro && id === firstPart) && id !== goenPart && id !== tree?.id)} />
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
          placeable ? (
            <button type="button" className="button button-primary" onClick={() => onPlace(placeable)}>
              {placeable === firstPart && yashiro ? 'この社' : getPart(placeable).name}を境内に置く
            </button>
          ) : (
            tree && (
              <button type="button" className="button button-primary" onClick={() => onFind(tree.id)}>
                境内で見る
              </button>
            )
          )
        )}
        <button type="button" className="button button-plain" onClick={onClose}>
          閉じる
        </button>
      </div>
    </Modal>
  );
};

/** 参拝した社のご縁が、どこまで育ったか */
const GoenNote: React.FC<{ goen: GoenProgress }> = ({ goen: { id, shrines, level, isGrown } }) => {
  const goen = getGoen(id);
  const next = getNextGoenLevel(shrines);
  return (
    <p className="completion-yashiro">
      {isGrown ? (
        <>
          <b>{getGoenPartName(goen, level)}</b>が{level === 1 ? '建ちました' : '育ちました'}
        </>
      ) : (
        <>
          <b>{goen.name}</b>とのご縁、{shrines}社目
        </>
      )}
      {next && <small>あと{next.shrines - shrines}社で「{next.suffix}」に育ちます</small>}
    </p>
  );
};

export default CompletionModal;
