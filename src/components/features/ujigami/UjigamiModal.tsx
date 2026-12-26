import React, { useEffect, useMemo, useRef, useState } from 'react';
import { findEnshrined, getKami, KAMI_CHOICES } from '../../../constants/kami';
import { TIE_STAGES } from '../../../constants/ujigami';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { KamiId, Ujigami } from '../../../types';
import { formatDate } from '../../../utils/formatUtils';
import { getKouIndex } from '../../../utils/koyomi';
import { canBeUjigami, countVisitDays, describeReading, getTie, listVisitsTo, listVisitWords } from '../../../utils/ujigami';
import { describeRule, getNextRuleDay, getUjigamiRule, isRuleDay } from '../../../utils/matsuri';
import Icon from '../../common/Icon';
import Modal from '../../common/Modal';
import MonthDayForm from '../../common/MonthDayForm';
import { PartThumb } from '../../common/PartList';
import Phrase from '../../common/Phrase';
import YearRing from '../../common/YearRing';
import './UjigamiModal.css';

interface Place {
  shrineId: string;
  shrineName: string;
}

type Chosen = Pick<Ujigami, 'kamiId' | 'kamiName'>;

interface UjigamiModalProps {
  game: ShrineGame;
  /** これから氏神さまにする社。無ければ、いまの氏神さまの帳面か、選び方を見せる */
  place?: Place;
  /** 地図へ移る。地図の上で開いたときは渡さない */
  onExplore?: () => void;
  onOpenShrine?: (id: string) => void;
  onClose: () => void;
}

const VISITED_SHOWN = 5;
const WORDS_SHOWN = 8;

/** 氏神さま。1社を決め、神さまをお迎えし、通った日々を綴じる */
const UjigamiModal: React.FC<UjigamiModalProps> = ({ game, place: initialPlace, onExplore, onOpenShrine, onClose }) => {
  const { ujigami } = game.state;
  const [place, setPlace] = useState<Place | null>(initialPlace ?? null);
  const topRef = useRef<HTMLDivElement>(null);
  // 中身が替わったら、頭から見せる
  useEffect(() => {
    topRef.current?.closest('dialog')?.scrollTo(0, 0);
  }, [place]);

  return (
    <Modal title="氏神さま" onClose={onClose}>
      <div ref={topRef} className="ujigami">
        {place ? (
          <Welcome
            key={place.shrineId}
            place={place}
            current={ujigami?.shrineId === place.shrineId ? ujigami : undefined}
            onChoose={kami => {
              game.chooseUjigami(place, kami);
              setPlace(null);
            }}
          />
        ) : ujigami ? (
          <Book game={game} onRechoose={() => setPlace(ujigami)} onExplore={onExplore} onOpenShrine={onOpenShrine} />
        ) : (
          <Intro game={game} onSelect={setPlace} onExplore={onExplore} />
        )}
      </div>
    </Modal>
  );
};

// =============================================================================
// 選び方
// =============================================================================

const Intro: React.FC<{ game: ShrineGame; onSelect: (place: Place) => void; onExplore?: () => void }> = ({ game, onSelect, onExplore }) => {
  const { visits } = game.state;
  const visited = Array.from(new Map(visits.map(({ shrineId, shrineName }) => [shrineId, { shrineId, shrineName }])).values())
    .filter(({ shrineName }) => canBeUjigami(shrineName))
    .map(item => ({ ...item, days: countVisitDays(visits, item.shrineId) }))
    .sort((a, b) => b.days - a.days)
    .slice(0, VISITED_SHOWN);

  return (
    <>
      <PartThumb id="kami-ubusuna" size={170} />
      <h2>氏神さまを決める</h2>
      <p className="ujigami-lead">通える近さの1社を選びます。祈りで手を合わせたあとに、その社の神さまが現れます。お参りを重ねるほど、社の小島が境内へ近づいてきます。</p>
      {visited.length > 0 && (
        <section>
          <h3>お参りした社から</h3>
          <ul className="ujigami-places">
            {visited.map(({ days, ...item }) => (
              <li key={item.shrineId}>
                <button type="button" onClick={() => onSelect(item)}>
                  <b>{item.shrineName}</b>
                  <span>{days}日</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {onExplore && (
        <button type="button" className="button button-primary" onClick={onExplore}>
          地図で近くの神社を探す
        </button>
      )}
      <p className="ujigami-note">
        氏神さまは、もともと住む土地ごとに決まっています。正しく知りたいときは、近くの神社か、都道府県の神社庁で教えてもらえます。
        心ひかれる社を選んでもかまいません。いつでも替えられ、お参りの記録は残ります。
      </p>
    </>
  );
};

// =============================================================================
// 神さまをお迎えする
// =============================================================================

const Welcome: React.FC<{ place: Place; current?: Chosen; onChoose: (kami: Chosen) => void }> = ({ place, current, onChoose }) => {
  const enshrined = findEnshrined(place.shrineId, place.shrineName);
  const main = enshrined[0];
  // 祭神が2柱とも光で表される社もあるので、名前まで合わせて選ぶ
  const [selected, setSelected] = useState<Chosen>(
    current ?? (main ? { kamiId: main.id, kamiName: main.name } : { kamiId: 'ubusuna', kamiName: getKami('ubusuna').name })
  );
  const [isPicking, setIsPicking] = useState(false);
  const kami = getKami(selected.kamiId);
  const pickedRef = useRef<HTMLDivElement>(null);

  return (
    <>
      <p className="ujigami-shrine">{place.shrineName}</p>
      <div ref={pickedRef}>
        <PartThumb key={selected.kamiId} id={`kami-${selected.kamiId}`} size={200} />
      </div>
      <KamiName name={selected.kamiName} id={selected.kamiId} />
      <p className="ujigami-lead"><Phrase>{kami.tales[0]}</Phrase></p>
      {enshrined.length > 1 && (
        <div className="ujigami-choices" role="group" aria-label="この社の神さま">
          {enshrined.map(({ id, name }) => (
            <button key={`${id}${name}`} type="button" aria-pressed={selected.kamiName === name} onClick={() => setSelected({ kamiId: id, kamiName: name })}>
              {name}
            </button>
          ))}
        </div>
      )}
      <button type="button" className="button button-primary" onClick={() => onChoose(selected)}>
        境内にお迎えする
      </button>
      {isPicking ? (
        <section>
          <h3>由緒書きにある神さまを選ぶ</h3>
          <ul className="ujigami-kami">
            {KAMI_CHOICES.map(({ id, name }) => (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={selected.kamiId === id}
                  onClick={() => {
                    setSelected({ kamiId: id, kamiName: enshrined.find(item => item.id === id)?.name ?? name });
                    pickedRef.current?.closest('dialog')?.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  <PartThumb id={`kami-${id}`} size={76} />
                  {name}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <button type="button" className="button button-plain" onClick={() => setIsPicking(true)}>
          ほかの神さまから選ぶ
        </button>
      )}
      <p className="ujigami-note">
        {enshrined[0]?.isKnown
          ? '神さまの名は、このアプリで調べたものです。由緒は社でお確かめください。'
          : '神社の名前から見当をつけました。社の由緒書きで確かめて、選び直せます。'}
        神さまの姿は、伝わる話をもとにしたアプリの想像です。
      </p>
    </>
  );
};

const KamiName: React.FC<{ name: string; id: KamiId }> = ({ name, id }) => {
  const kami = getKami(id);
  return (
    <div>
      <h2>{name}</h2>
      <p className="ujigami-reading">{describeReading(name, id)}</p>
      <p className="ujigami-title">{kami.title}</p>
    </div>
  );
};

// =============================================================================
// 帳面
// =============================================================================

interface BookProps {
  game: ShrineGame;
  onRechoose: () => void;
  onExplore?: () => void;
  onOpenShrine?: (id: string) => void;
}

const Book: React.FC<BookProps> = ({ game, onRechoose, onExplore, onOpenShrine }) => {
  const { visits } = game.state;
  const ujigami = game.state.ujigami as NonNullable<typeof game.state.ujigami>;
  const { shrineId, shrineName, kamiId, kamiName } = ujigami;
  const own = useMemo(() => listVisitsTo(visits, shrineId), [visits, shrineId]);
  const marked = useMemo(() => new Set(own.map(visit => getKouIndex(visit.timestamp))), [own]);
  const days = countVisitDays(visits, shrineId);
  const { index, next } = getTie(days);
  const words = listVisitWords(visits, shrineId);

  return (
    <>
      <p className="ujigami-shrine">{shrineName}</p>
      <PartThumb id={`kami-${kamiId}`} size={190} />
      <KamiName name={kamiName} id={kamiId} />
      <ul className="ujigami-tales">
        {getKami(kamiId).tales.map(tale => <li key={tale}>{tale}</li>)}
      </ul>

      <section>
        <h3>お参りした日</h3>
        <div className="ujigami-year">
          <YearRing today={getKouIndex(Date.now())} marked={marked} />
          <p>
            <b>{days}</b>日
            {marked.size > 0 && <small>七十二候のうち{marked.size}</small>}
          </p>
        </div>
        <ol className="ujigami-stages" aria-label="小島の育ち方">
          {TIE_STAGES.slice(1).map((stage, i) => (
            <li key={stage.name} className={i < index ? 'done' : ''}>
              <b>{stage.name}</b>
              {stage.days}日
            </li>
          ))}
        </ol>
        <p>{next ? `あと${next.days - days}日のお参りで、${next.gain}` : '小島から境内へ、橋が架かりました'}</p>
      </section>

      <FestivalSection game={game} />

      {words.length > 0 && (
        <section>
          <h3>この社に残した言葉</h3>
          <ul className="ujigami-words">
            {words.slice(0, WORDS_SHOWN).map(visit => (
              <li key={visit.id}>
                <small>{visit.question}</small>
                <q>{visit.word}</q>
                <small>{formatDate(visit.timestamp)}</small>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="ujigami-links">
        {onOpenShrine && (
          <button type="button" className="button button-primary" onClick={() => onOpenShrine(shrineId)}>
            <Icon name="map" size={20} />
            地図で見る
          </button>
        )}
        <button type="button" className="button" onClick={onRechoose}>神さまを選び直す</button>
        {onExplore && <button type="button" className="button button-plain" onClick={onExplore}>別の社に替える</button>}
      </div>
      <p className="ujigami-note">
        日が空いても、縁は減りません。別の社に替えても、お参りの記録は社ごとに残り、戻せば続きから始まります。
        神さまの姿はアプリの想像です。由緒は社でお確かめください。
      </p>
    </>
  );
};

/** 例祭の日。分からない社は、境内の掲示を見て入れてもらう */
const FestivalSection: React.FC<{ game: ShrineGame }> = ({ game }) => {
  const [isEditing, setIsEditing] = useState(false);
  const now = Date.now();
  const rule = getUjigamiRule(game.state);
  const next = rule ? getNextRuleDay(rule, now) : null;
  const own = game.state.ujigami?.festival;
  const isToday = rule !== '' && isRuleDay(rule, now);
  return (
    <section>
      <h3>例祭</h3>
      {isEditing ? (
        <MonthDayForm
          initial={own ?? (next !== null ? { month: new Date(next).getMonth() + 1, date: new Date(next).getDate() } : { month: 10, date: 1 })}
          onSave={day => {
            game.setUjigamiFestival(day);
            setIsEditing(false);
          }}
        />
      ) : (
        <>
          <p className="ujigami-festival">
            {isToday ? <b>今日は例祭です</b> : rule ? <b>{describeRule(rule)}</b> : 'その社で、一年でいちばん大切な祭りの日です。境内の掲示で確かめて、入れておけます。'}
          </p>
          {rule && <p>{own ? '入れた日に、小島へ幟が立ちます。' : '日取りや時刻は変わることがあります。出かける前に、社の案内でお確かめください。'}</p>}
          <div className="ujigami-links">
            <button type="button" className="button button-small" onClick={() => setIsEditing(true)}>{rule ? '日を直す' : '日を入れる'}</button>
            {own && <button type="button" className="button button-small button-plain" onClick={() => game.setUjigamiFestival(null)}>入れた日を消す</button>}
          </div>
        </>
      )}
    </section>
  );
};

export default UjigamiModal;
