import React, { useRef, useState } from 'react';
import { APP_VERSION } from '../../../constants';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { SkySetting } from '../../../types';
import { formatDate } from '../../../utils/formatUtils';
import { calculateStreak, countVisitedShrines } from '../../../utils/shrineGame';
import Modal from '../../common/Modal';
import GreatShrineBook from './GreatShrineBook';
import VisitSeal from './VisitSeal';
import './Profile.css';

interface ProfileProps {
  game: ShrineGame;
  shrineName: string;
  onRename: () => void;
  onRestoreName: (name: string) => void;
  onExplore: () => void;
  /** 地図でその神社を開く */
  onOpenShrine: (id: string) => void;
}

const SKY_OPTIONS: Array<{ value: SkySetting; label: string }> = [
  { value: 'auto', label: '今の時刻' },
  { value: 'dawn', label: '朝' },
  { value: 'day', label: '昼' },
  { value: 'dusk', label: '夕' },
  { value: 'night', label: '夜' }
];

const Profile: React.FC<ProfileProps> = ({ game, shrineName, onRename, onRestoreName, onExplore, onOpenShrine }) => {
  const { state } = game;
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [pendingBackup, setPendingBackup] = useState<{ game: unknown; shrineName?: unknown } | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const visits = [...state.visits].reverse();
  const prayedMinutes = Math.round(state.prayers.reduce((sum, prayer) => sum + prayer.duration, 0) / 60);
  const stats = [
    { label: '参拝した神社', value: countVisitedShrines(state), unit: '社' },
    { label: '祈った時間', value: prayedMinutes, unit: '分' },
    { label: '続いている日', value: calculateStreak(state, Date.now()), unit: '日' },
    { label: '文化資本', value: state.culturalCapital, unit: '' }
  ];

  const handleExport = () => {
    const blob = new Blob([JSON.stringify({ shrineName, game: state })], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `8000000-${formatDate(Date.now()).replace(/\//g, '-')}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data?.game) throw new Error('記録が入っていません');
      setBackupMessage(null);
      setPendingBackup(data);
    } catch {
      setBackupMessage('このファイルは読めませんでした。書き出したファイルを選んでください');
    }
  };

  const handleRestore = () => {
    const succeeded = game.restore(pendingBackup?.game);
    if (succeeded && typeof pendingBackup?.shrineName === 'string') onRestoreName(pendingBackup.shrineName.slice(0, 10));
    setBackupMessage(succeeded ? '記録を読み込みました' : 'このファイルは読めませんでした。書き出したファイルを選んでください');
    setPendingBackup(null);
  };

  return (
    <div className="profile page">
      <h1 className="page-title">参拝帳</h1>

      <dl className="profile-stats">
        {stats.map(stat => (
          <div key={stat.label}>
            <dt>{stat.label}</dt>
            <dd>
              {stat.value}
              <small>{stat.unit}</small>
            </dd>
          </div>
        ))}
      </dl>

      {visits.length > 0 ? (
        <ul className="profile-visits">
          {visits.map(visit => (
            <li key={visit.id}>
              <VisitSeal visit={visit} size={100} />
              <b>{visit.shrineName}</b>
              <span>{formatDate(visit.timestamp)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="profile-empty">
          <p>神社に着いて参拝すると、ここに印が並びます。</p>
          <button type="button" className="button button-small" onClick={onExplore}>
            神社をさがす
          </button>
        </div>
      )}
      <p className="profile-note">印はこのアプリの記録です。神社で授かる御朱印ではありません。</p>

      <GreatShrineBook visits={state.visits} onOpenShrine={onOpenShrine} />

      <section className="profile-settings">
        <h2>設定</h2>
        <div className="profile-row">
          <span>神社の名前</span>
          <button type="button" className="button button-small" onClick={onRename}>{shrineName}</button>
        </div>
        <label className="profile-row">
          <span>鈴の音</span>
          <input
            type="checkbox"
            role="switch"
            className="profile-switch"
            checked={state.settings.sound}
            onChange={event => game.updateSettings({ sound: event.target.checked })}
          />
        </label>
        <label className="profile-row">
          <span>空の色</span>
          <select
            className="profile-select"
            value={state.settings.sky}
            onChange={event => game.updateSettings({ sky: event.target.value as SkySetting })}
          >
            {SKY_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        <div className="profile-row profile-backup">
          <span>
            記録の控え
            <small>記録はこの端末のブラウザにだけあります。ブラウザのデータを消すと失われるので、ときどき書き出してください。</small>
          </span>
          <div>
            <button type="button" className="button button-small" onClick={handleExport}>書き出す</button>
            <button type="button" className="button button-small" onClick={() => fileRef.current?.click()}>読み込む</button>
          </div>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={handleFile} />
        </div>
        {backupMessage && <p className="profile-message" role="status">{backupMessage}</p>}
        <div className="profile-row">
          <span>最初からやり直す</span>
          <button type="button" className="button button-small" onClick={() => setIsResetting(true)}>記録を消す</button>
        </div>
      </section>

      <p className="profile-note">
        8000000 バージョン{APP_VERSION}。非公式のアプリで、各神社との提携はありません。ブロックチェーンにはまだつながっておらず、記録は外に送りません。
        神社の名前と位置は Wikidata（CC0）、大社の様式と祭神はウィキペディア日本語版（CC BY-SA）を参考にしています。社の写しは特徴をもとに簡略化したもので、正確な縮尺ではありません。
      </p>

      {pendingBackup && (
        <Modal title="記録を読み込む" onClose={() => setPendingBackup(null)}>
          <div className="modal-form">
            <h2>記録を読み込む</h2>
            <p>今の境内と参拝帳は、ファイルの内容に置き換わります。</p>
            <button type="button" className="button button-primary" onClick={handleRestore}>置き換える</button>
          </div>
        </Modal>
      )}
      {isResetting && (
        <Modal title="記録を消す" onClose={() => setIsResetting(false)}>
          <div className="modal-form">
            <h2>記録を消す</h2>
            <p>境内、部品、参拝帳がすべて消えます。元には戻せません。</p>
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                game.reset();
                setIsResetting(false);
              }}
            >
              すべて消す
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default Profile;
