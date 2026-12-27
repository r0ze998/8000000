import React, { useEffect, useRef, useState } from 'react';
import { DEFAULT_AVATAR } from '../../../constants/avatar';
import { BIRTHDAY_TALE } from '../../../constants/birth';
import { getGreatShrine } from '../../../constants/greatShrines';
import { getGoen, getGoenPartName, getNextGoenLevel, toGoenPart } from '../../../constants/goen';
import { getKami } from '../../../constants/kami';
import { getGuest } from '../../../constants/guests';
import { getIsland, toIslandPicture } from '../../../constants/islands';
import { getRoomItem, toRoomPicture } from '../../../constants/room';
import { WORD_LENGTH } from '../../../constants/questions';
import { isMemorialShrine } from '../../../constants/memorialShrines';
import { getVisitQuestion } from '../../../constants/ujigami';
import { getPart } from '../../../constants/shrineParts';
import { getNextTreeStage, getStageLabel, parseTree } from '../../../constants/trees';
import { getWear, THREADS_PER_WEAR } from '../../../constants/wear';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { GoenProgress, IslandId, OmikujiResult, PartId, PrayerRecord, Reward, VisitRecord, WearId } from '../../../types';
import { formatDate } from '../../../utils/formatUtils';
import { isBirthdayPrayer } from '../../../utils/birth';
import { getPresentGuests } from '../../../utils/guests';
import { canDrawOmikuji, findTreePrayers, getNextLandStage, getNextPrayerGift } from '../../../utils/shrineGame';
import { isYearEnd } from '../../../utils/matsuri';
import { isMourning } from '../../../utils/mourning';
import { getSeason } from '../../../utils/skyUtils';
import { countVisitDays, getTale, getTie, listVisitWords } from '../../../utils/ujigami';
import { loadSnapshot } from '../../../utils/billing';
import { countThreads, listTailorable, toggleWear } from '../../../utils/wear';
import OmikujiPaper from '../omikuji/OmikujiPaper';
import ThreadMeter from '../avatar/ThreadMeter';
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
  /** 渡れるようになった小島を見にいく */
  onVisitIsland: (id: IslandId) => void;
  /** 着替えの画面で、装いを仕立てる */
  onOpenAvatar: () => void;
  /** 社の中に届いた品を見にいく */
  onOpenRoom: () => void;
  onClose: () => void;
}

const CompletionModal: React.FC<CompletionModalProps> = ({ completion, game, shrineName, onPlace, onFind, onVisitIsland, onOpenAvatar, onOpenRoom, onClose }) => {
  const { title, reward } = completion;
  // 言葉を書き足せるので、いまの記録を読む
  const prayer = completion.prayer && game.state.prayers.find(item => item.id === completion.prayer?.id);
  const visit = completion.visit && game.state.visits.find(item => item.id === completion.visit?.id);
  const { ujigami } = game.state;
  const [isWriting, setIsWriting] = useState(false);
  const [omikuji, setOmikuji] = useState<OmikujiResult | null>(null);
  const fate = omikuji ? game.state.omikuji?.fate : undefined;
  const [tiedParts, setTiedParts] = useState<PartId[]>([]);
  const isResting = isMourning(game.state, Date.now());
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
  const gifts = reward.prayedDays?.gifts ?? [];
  const nextGift = reward.prayedDays && getNextPrayerGift(reward.prayedDays.count);
  const placeable = [tiedParts[0], gifts[gifts.length - 1], yashiro ? firstPart : undefined, goenPart, firstPart].find(id => id && (game.state.inventory[id] ?? 0) > 0);
  const waited = visit?.wishedAt ? Math.round((visit.timestamp - visit.wishedAt) / 86400000) : 0;
  // 祈ると来客が増える。慰霊の参拝も含め、参拝のときは触れない
  const guests = visit ? [] : getPresentGuests(game.state, Date.now());
  const canDraw = !isResting && canDrawOmikuji(game.state, Date.now());

  // 振っている間に閉じたら引かなかったことにして、あとで引けるようにする
  const { drawOmikuji } = game;
  useEffect(() => {
    if (!isDrawing) return undefined;
    const timer = setTimeout(() => {
      setOmikuji(drawOmikuji()?.result ?? null);
      setIsDrawing(false);
    }, 900);
    return () => clearTimeout(timer);
  }, [isDrawing, drawOmikuji]);

  return (
    <Modal title={omikuji ? 'おみくじ' : title} onClose={onClose}>
      {omikuji ? (
        <div className="completion">
          <OmikujiPaper ref={paperRef} result={omikuji} birth={game.state.birth} />
          {fate && (
            <p className="completion-lead" role="status">
              {fate === 'tied' ? '境内の結び所に、結びました' : '持ち帰りました。参拝帳で読み返せます'}
            </p>
          )}
          {tiedParts.length > 0 && (
            <>
              <p className="completion-lead">はじめて結んだので、授かりました</p>
              <PartList parts={tiedParts} />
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
              {!tree.isGrown && <small>木が育つのは、1日に1本です</small>}
            </p>
          )}
          {gifts.map(id => (
            <div key={id} className="completion-gift">
              <PartThumb id={id} size={150} />
              <p>
                <small>手を合わせて{reward.prayedDays?.count}日目の贈り物</small>
                <b>{getPart(id).name}</b>
              </p>
            </div>
          ))}
          {prayer?.word && <p className="completion-word">{prayer.word}</p>}
          {prayer?.word && prayer.prayerType === 'wishes' && <HangNote word={prayer.word} game={game} />}
          {prayer?.word && isBirthdayPrayer(prayer) && <p className="completion-lead">次の誕生日に、あなたへ届きます</p>}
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
          {prayer && ujigami && !isResting && (
            <div className="completion-kami">
              <PartThumb id={`kami-${ujigami.kamiId}`} size={64} />
              <p>
                <b>{ujigami.kamiName}</b>
                {isBirthdayPrayer(prayer) ? BIRTHDAY_TALE : getTale(getKami(ujigami.kamiId), game.state.prayers.length - 1)}
              </p>
            </div>
          )}
          {visit && ujigami?.shrineId === visit.shrineId && <TieNote days={countVisitDays(game.state.visits, visit.shrineId)} />}
          {visit && <VisitWord key={visit.id} visit={visit} game={game} />}
          {visit && !isMemorialShrine(visit.shrineName) && <VowNote visit={visit} game={game} />}
          {prayer && isYearEnd(prayer.timestamp) && !isResting && (
            <p className="completion-kami">
              <PartThumb id="feast-rope" size={64} />
              <span>
                <b>社殿に、新しい注連縄を張りました</b>
                手もとの古いお神札やお守りは、受けた神社に納めて、一年のお礼を。
              </span>
            </p>
          )}
          {waited > 0 && <p className="completion-lead">心に留めてから{waited}日目の参拝です</p>}
          {reward.goen && <GoenNote goen={reward.goen} />}
          {reward.island && (
            <div className="completion-kami completion-wear">
              <PartThumb id={toIslandPicture(reward.island)} size={64} />
              <p>
                渡れるようになりました
                <b>{getIsland(reward.island).name}</b>
              </p>
              <button type="button" className="button button-small" onClick={() => onVisitIsland(reward.island as IslandId)}>
                見にいく
              </button>
            </div>
          )}
          {reward.roomItems?.[0] && (
            <div className="completion-kami completion-wear">
              <PartThumb id={toRoomPicture(reward.roomItems[0])} size={64} />
              <p>
                社の中に届きました
                <b>{reward.roomItems.map(id => getRoomItem(id).name).join('、')}</b>
              </p>
              <button type="button" className="button button-small" onClick={onOpenRoom}>
                見にいく
              </button>
            </div>
          )}
          {reward.wear && game.state.settings.showAvatar && <WearNote id={reward.wear} game={game} />}
          {reward.thread && game.state.settings.showAvatar && <ThreadNote game={game} onOpen={onOpenAvatar} />}
          {!firstPart && (
            <p className="completion-lead">
              参拝帳に記録しました
              {visit?.isRecordOnly && !isMemorialShrine(visit.shrineName) && <small>地図の印で確かめられていないので、授かりものはありません</small>}
              {visit?.isInner && !visit.isRecordOnly && !isMemorialShrine(visit.shrineName) && <small>境内の社の小物は、はじめての参拝で授かります</small>}
            </p>
          )}
          {firstPart && reward.culturalCapital > 0 && getNextLandStage(game.state.culturalCapital) && (
            <p className="completion-lead">杜の育ち +{reward.culturalCapital}</p>
          )}
          {reward.grownTo && <p className="completion-grown">境内が「{reward.grownTo.name}」に広がりました</p>}
          <PartList parts={reward.parts.filter(id => !(yashiro && id === firstPart) && id !== goenPart && id !== tree?.id && !gifts.includes(id))} />
          {reward.prayedDays && nextGift && (
            <p className="completion-lead">手を合わせて{reward.prayedDays.count}日目。あと{nextGift.days - reward.prayedDays.count}日で、{getPart(nextGift.part).name}が届きます</p>
          )}
          {guests.length > 0 && <p className="completion-guests">境内に、{guests.map(({ id }) => getGuest(id).name).join('、')}が来ています</p>}
          {visit && <BackupPrompt state={game.state} shrineName={shrineName} />}
        </div>
      )}

      <div className="completion-actions">
        {omikuji && !fate ? (
          <div className="completion-choices">
            <button type="button" className="button" onClick={() => setTiedParts(game.tieOmikuji()?.parts ?? [])}>
              境内に結ぶ
            </button>
            <button type="button" className="button" onClick={game.keepOmikuji}>
              持ち帰る
            </button>
          </div>
        ) : canDraw && !omikuji ? (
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

/** 願いの祈りで書いた言葉を、絵馬に掛けられる */
const HangNote: React.FC<{ word: string; game: ShrineGame }> = ({ word, game }) => {
  const [isHung, setIsHung] = useState(false);
  return isHung ? (
    <p className="completion-lead" role="status">絵馬に掛けました。実ったら、お礼を伝えにきてください</p>
  ) : (
    <button
      type="button"
      className="completion-write"
      onClick={() => {
        game.makeVow(word);
        setIsHung(true);
      }}
    >
      この願いを、絵馬に掛ける
    </button>
  );
};

/** その社で願ったことを書き留める。前の願いが実っていれば、この参拝がお礼参りになる */
const VowNote: React.FC<{ visit: VisitRecord; game: ShrineGame }> = ({ visit, game }) => {
  const [step, setStep] = useState<'ask' | 'write' | 'done'>('ask');
  const returned = game.state.vows.filter(vow => vow.shrineId === visit.shrineId && vow.returnedAt === visit.timestamp);
  return (
    <div className="completion-vow">
      {returned.map(({ id, word }) => (
        <p key={id} className="completion-yashiro">
          <b>「{word}」</b>のお礼参りになりました
        </p>
      ))}
      {step === 'done' ? (
        <p className="completion-lead" role="status">境内の絵馬に掛けました</p>
      ) : step === 'write' ? (
        <TextForm
          label="願ったこと"
          initial=""
          maxLength={WORD_LENGTH}
          onSave={word => setStep(game.makeVow(word, visit) ? 'done' : 'ask')}
        />
      ) : (
        <button type="button" className="completion-write" onClick={() => setStep('write')}>
          ここで願ったことを、書き留める
        </button>
      )}
    </div>
  );
};

/** 氏神さまへ通った日の数と、小島に起きたこと */
const TieNote: React.FC<{ days: number }> = ({ days }) => {
  const { stage, next } = getTie(days);
  const isReached = stage.days === days;
  return (
    <p className="completion-yashiro">
      <b>氏神さまへ、{days}日目の参拝</b>
      {isReached && <span className="completion-tie">{stage.gain}</span>}
      {next && <small>あと{next.days - days}日で、{next.gain}</small>}
    </p>
  );
};

/** 参拝して気づいたことを、ひとこと残す。前に来たときの言葉も見せる */
const VisitWord: React.FC<{ visit: VisitRecord; game: ShrineGame }> = ({ visit, game }) => {
  const [isOwn, setIsOwn] = useState(false);
  const { visits } = game.state;
  const before = listVisitWords(visits, visit.shrineId).find(item => item.id !== visit.id);
  const question = getVisitQuestion(countVisitDays(visits, visit.shrineId), getSeason(new Date(visit.timestamp)));
  const save = (word: string) => {
    game.writeVisitWord(visit.id, word, question.text);
    setIsOwn(false);
  };
  return (
    <div className="completion-visit">
      {visit.word ? (
        <>
          <p>{visit.question}</p>
          <p className="completion-word">{visit.word}</p>
        </>
      ) : (
        <>
          <p><Phrase>{question.text}</Phrase></p>
          {isOwn ? (
            <TextForm label="ひとこと" initial="" maxLength={WORD_LENGTH} onSave={save} />
          ) : (
            <div className="completion-words">
              {question.words.map(word => (
                <button key={word} type="button" onClick={() => save(word)}>{word}</button>
              ))}
              <button type="button" onClick={() => setIsOwn(true)}>自分の言葉で</button>
            </div>
          )}
        </>
      )}
      {before && <small>前は「{before.word}」（{formatDate(before.timestamp)}）</small>}
    </div>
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

/** その日の糸が1本増えたこと。10本そろえば、仕立てにいける */
const ThreadNote: React.FC<{ game: ShrineGame; onOpen: () => void }> = ({ game, onOpen }) => {
  const threads = countThreads(game.state);
  if (!listTailorable(game.state, loadSnapshot()).length) return null;
  return (
    <div className="completion-kami completion-wear">
      <ThreadMeter count={threads} />
      <p>
        {threads >= THREADS_PER_WEAR ? '装いを1つ、仕立てられます' : `あと${THREADS_PER_WEAR - threads}本で、装いを1つ仕立てられます`}
        <b>今日の糸が1本</b>
      </p>
      {threads >= THREADS_PER_WEAR && (
        <button type="button" className="button button-small" onClick={onOpen}>
          選ぶ
        </button>
      )}
    </div>
  );
};

/** 参拝で授かった、分身の装い。その場で着けられる */
const WearNote: React.FC<{ id: WearId; game: ShrineGame }> = ({ id, game }) => {
  const { name, slot } = getWear(id);
  const avatar = game.state.avatar ?? DEFAULT_AVATAR;
  const isWorn = avatar.wear[slot] === id;
  return (
    <div className="completion-kami completion-wear">
      <PartThumb id={`wear-${id}`} size={64} />
      <p>
        分身の装いを授かりました
        <b>{name}</b>
      </p>
      <button type="button" className="button button-small" aria-pressed={isWorn} onClick={() => game.setAvatar(toggleWear(avatar, id))}>
        {isWorn ? '外す' : '着ける'}
      </button>
    </div>
  );
};

export default CompletionModal;
