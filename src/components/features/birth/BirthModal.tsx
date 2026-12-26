import React, { useEffect, useState } from 'react';
import { BIRTH_STAGES } from '../../../constants/birth';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { describeBirth, getBirthTurn, getBranch, getStarYear } from '../../../utils/birth';
import { getKouDate } from '../../../utils/koyomi';
import Modal from '../../common/Modal';
import Moon from '../../common/Moon';
import { PartThumb } from '../../common/PartList';
import BirthForm from './BirthForm';
import './BirthModal.css';

interface BirthModalProps {
  game: ShrineGame;
  now: Date;
  onClose: () => void;
}

/** 生まれの札。生まれた日の候を主役に、干支、星、月を1枚に収める */
const BirthModal: React.FC<BirthModalProps> = ({ game, now, onClose }) => {
  const { birth } = game.state;
  const time = now.getTime();
  const [isEditing, setIsEditing] = useState(false);
  const [isErasing, setIsErasing] = useState(false);
  const { seeTurn } = game;
  useEffect(() => seeTurn(), [seeTurn]);

  if (!birth || isEditing) {
    return (
      <Modal title="生まれの札" onClose={onClose}>
        <div className="birth">
          <h2>生まれの札</h2>
          <p className="birth-lead">生まれた日の季節を、1枚の札にします。誕生日には、その日だけの灯ともしがあります。</p>
          <BirthForm
            initial={birth}
            now={time}
            onSave={date => {
              game.setBirth(date);
              setIsEditing(false);
            }}
          />
          <p className="birth-note">入れなくても、すべて遊べます。日付はこの端末にだけ残り、いつでも消せます。記録の控えを書き出すと、その中に入ります。</p>
        </div>
      </Modal>
    );
  }

  const { kou, eto, star, moon, days, counted, isNearTurn } = describeBirth(birth, time);
  const turn = getBirthTurn(birth, time);
  const next = BIRTH_STAGES[(turn.index + 1) % BIRTH_STAGES.length];
  const starYear = getStarYear(new Date(birth.year, birth.month - 1, birth.date, 12).getTime());
  // 次の立春。getKouDate は今年の分を返すので、過ぎていれば来年の分を聞く
  const spring = [time, time + 300 * 86400000].map(at => getKouDate(0, at)).find(at => at > time);

  return (
    <Modal title="生まれの札" onClose={onClose}>
      <div className="birth">
        <h2 className="visually-hidden">生まれの札</h2>
        <section className="birth-card" data-season={Math.floor(kou.index / 18)}>
          <p className="birth-date">
            {birth.year}年{birth.month}月{birth.date}日
          </p>
          <div className="birth-view">
            <PartThumb id={`sign-${kou.index}`} size={226} />
            <h3>
              {kou.name}
              <small>{kou.reading}</small>
            </h3>
          </div>
          <p className="birth-meaning">{kou.meaning}頃に、生まれました</p>
          <dl>
            <div>
              <dt>干支</dt>
              <dd>
                <PartThumb id={`eto-${getBranch(birth.year)}`} size={64} />
                <b>{eto.name}</b>
                {eto.reading}
              </dd>
            </div>
            <div>
              <dt>本命星</dt>
              <dd>
                <i style={{ background: star.color }} />
                <b>{star.name}</b>
                {star.reading}
              </dd>
            </div>
            <div>
              <dt>その日の月</dt>
              <dd>
                <Moon phase={moon.phase} size={64} />
                <b>{moon.name}</b>
                {moon.reading}
              </dd>
            </div>
          </dl>
          <p className="birth-days">
            生まれて<b>{days.toLocaleString('ja-JP')}</b>日目。数え年<b>{counted}</b>
          </p>
        </section>

        <section className="birth-turn">
          <h3>九年の巡り</h3>
          <ol>
            {BIRTH_STAGES.map(({ mark }, i) => (
              <li key={mark} aria-current={i === turn.index ? 'step' : undefined}>{mark}</li>
            ))}
          </ol>
          <p className="birth-year">
            今年は「{turn.year.mark}」の年
            <b>{turn.year.title}</b>
          </p>
          <p>{turn.year.note}。</p>
          <p>
            今月は「{turn.month.mark}」の月。{turn.month.title}頃です。
          </p>
          {spring && next && (
            <p className="birth-note">
              立春の{new Date(spring).getMonth() + 1}月{new Date(spring).getDate()}日に、「{next.mark}」の年へ進みます。
            </p>
          )}
        </section>

        <p className="birth-note">
          暦の上の並びを、季節の言葉に置きかえたものです。良し悪しを占うものではありません。
          {isNearTurn
            ? '節分や立春のころの生まれは、数え方で本命星が変わることがあります。ここでは、生まれた年の立春の日から新しい年に数えます。'
            : starYear !== birth.year && '立春より前の生まれなので、本命星は前の年で数えています。'}
        </p>

        {isErasing ? (
          <div className="birth-actions" role="group" aria-label="生まれた日を消す">
            <p>生まれた日を消しますか。残した言葉は消えません。</p>
            <button type="button" className="button button-small" onClick={() => setIsErasing(false)}>やめる</button>
            <button
              type="button"
              className="button button-small button-primary"
              onClick={() => {
                game.setBirth(null);
                setIsErasing(false);
              }}
            >
              消す
            </button>
          </div>
        ) : (
          <div className="birth-actions">
            <button type="button" className="button button-small" onClick={() => setIsEditing(true)}>日付を直す</button>
            <button type="button" className="button button-small" onClick={() => setIsErasing(true)}>生まれた日を消す</button>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default BirthModal;
