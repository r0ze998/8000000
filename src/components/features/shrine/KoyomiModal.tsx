import React, { useMemo, useState } from 'react';
import { BIRTHDAY } from '../../../constants/birth';
import { getKouByIndex, KOU_COUNT } from '../../../constants/koyomi';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { getBirthKou, getNextBirthday, getOwnFestival } from '../../../utils/birth';
import { formatSpan } from '../../../utils/formatUtils';
import { getComingFestivals, getKou, getKouDate, getKouIndex } from '../../../utils/koyomi';
import Icon from '../../common/Icon';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import YearRing from '../../common/YearRing';
import './KoyomiModal.css';

interface KoyomiModalProps {
  game: ShrineGame;
  now: Date;
  onPray: () => void;
  onOpenBirth: () => void;
  onClose: () => void;
}

const DAY = 86400000;
/** 一度に並べる、自分の言葉 */
const WORDS_SHOWN = 5;

/** 暦。いまの候と、一年の景色をたどる */
const KoyomiModal: React.FC<KoyomiModalProps> = ({ game, now, onPray, onOpenBirth, onClose }) => {
  const time = now.getTime();
  const today = getKou(time);
  const festival = getOwnFestival(game.state, time);
  const [selected, setSelected] = useState(today.index);
  const { prayers, birth } = game.state;
  const own = birth ? getBirthKou(birth).index : undefined;
  const coming = [...getComingFestivals(time), ...(birth ? [{ festival: BIRTHDAY, at: getNextBirthday(birth, time) }] : [])].sort((a, b) => a.at - b.at);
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
          <YearRing selected={selected} today={today.index} own={own} marked={prayed} onSelect={setSelected} />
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
        {selected === own && <p className="koyomi-own">あなたが生まれた候{isToday && '。本殿の前に、灯がともっています'}</p>}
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

        <button type="button" className="koyomi-birth" onClick={onOpenBirth}>
          <PartThumb id={own === undefined ? 'sign-birthday' : `sign-${own}`} size={64} />
          <span>
            <b>生まれの札</b>
            {birth ? `${getBirthKou(birth).name}の生まれ` : '生まれた日の季節を、1枚の札に'}
          </span>
          <Icon name="chevron" size={20} />
        </button>

        <section className="koyomi-coming">
          <h3>その日だけの所作がある日</h3>
          <ul>
            {coming.map(({ festival: { id, name, step }, at }) => (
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
