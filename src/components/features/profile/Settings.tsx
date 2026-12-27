import React, { useRef, useState } from 'react';
import { APP_VERSION } from '../../../constants';
import { getGestures, MANNER_OPTIONS, nameGestures, OWN_LIMITS } from '../../../constants/manner';
import { Cloud } from '../../../hooks/useCloud';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { MannerSetting, SkySetting } from '../../../types';
import { BACKUP_ACCEPT, exportBackup, loadBackupMark, READ_ERROR, readBackup, Backup, markBackedUp } from '../../../utils/backup';
import { mayLoseRecords } from '../../../utils/deviceUtils';
import { formatDate } from '../../../utils/formatUtils';
import { isMourning } from '../../../utils/mourning';
import { canVibrate, isNative } from '../../../utils/native';
import { loadReminder, Reminder, REMINDER_HOURS, setReminder } from '../../../utils/reminders';
import { pinWidget, WIDGET_GUIDE } from '../../../utils/widget';
import KeepGuide from '../../common/KeepGuide';
import Modal from '../../common/Modal';
import CloudRow from './CloudRow';
import FestivalRow from './FestivalRow';
import MourningRow from './MourningRow';

interface SettingsProps {
  game: ShrineGame;
  cloud: Cloud;
  shrineName: string;
  onRename: () => void;
  onRestoreName: (name: string) => void;
}

const SKY_OPTIONS: Array<{ value: SkySetting; label: string }> = [
  { value: 'auto', label: '今の時刻' },
  { value: 'dawn', label: '朝' },
  { value: 'day', label: '昼' },
  { value: 'dusk', label: '夕' },
  { value: 'night', label: '夜' }
];

const OWN_ROWS: Array<{ key: keyof typeof OWN_LIMITS; label: string }> = [
  { key: 'bows', label: 'はじめの拝' },
  { key: 'claps', label: '拍手' },
  { key: 'lastBows', label: 'おわりの拝' }
];

const Settings: React.FC<SettingsProps> = ({ game, cloud, shrineName, onRename, onRestoreName }) => {
  const { state } = game;
  const { manner, ownManner } = state.settings;
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [pendingBackup, setPendingBackup] = useState<Backup | null>(null);
  const [reminder, setShownReminder] = useState(loadReminder);
  const [reminderMessage, setReminderMessage] = useState<string | null>(null);
  const [widgetMessage, setWidgetMessage] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const mark = loadBackupMark();

  const handleReminder = async (next: Reminder) => {
    try {
      const isAllowed = await setReminder(next, state);
      setShownReminder(isAllowed ? next : null);
      setReminderMessage(isAllowed ? null : '通知が許可されていません。端末の設定で、このアプリに許可すると使えます');
    } catch {
      setReminderMessage('お知らせを設定できませんでした');
    }
  };

  const handleWidget = async () => {
    const isSupported = await pinWidget().catch(() => false);
    setWidgetMessage(isSupported ? null : WIDGET_GUIDE);
  };

  const handleExport = async () => {
    if (await exportBackup(state, shrineName)) setBackupMessage('記録の控えを書き出しました');
  };

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      setPendingBackup(await readBackup(file));
      setBackupMessage(null);
    } catch {
      setBackupMessage(READ_ERROR);
    }
  };

  const handleRestore = () => {
    const restored = game.restore(pendingBackup?.game, pendingBackup?.ledger);
    if (restored) markBackedUp(restored);
    if (restored && typeof pendingBackup?.shrineName === 'string') onRestoreName(pendingBackup.shrineName.slice(0, 10));
    setBackupMessage(restored ? '記録を読み込みました' : READ_ERROR);
    setPendingBackup(null);
  };

  return (
    <>
      <section className="profile-settings">
        <div className="profile-row">
          <span>神社の名前</span>
          <button type="button" className="button button-small" onClick={onRename}>{shrineName}</button>
        </div>
        <label className="profile-row">
          <span>
            音
            <small>鈴、水、息、柏手などの小さな音</small>
          </span>
          <input
            type="checkbox"
            role="switch"
            className="profile-switch"
            checked={state.settings.sound}
            onChange={event => game.updateSettings({ sound: event.target.checked })}
          />
        </label>
        {canVibrate() && (
          <label className="profile-row">
            <span>
              振動
              <small>水にふれる、息を吸う、手を打つときに、わずかに震えます</small>
            </span>
            <input
              type="checkbox"
              role="switch"
              className="profile-switch"
              checked={state.settings.haptics}
              onChange={event => game.updateSettings({ haptics: event.target.checked })}
            />
          </label>
        )}
        <label className="profile-row">
          <span>
            分身
            <small>境内を歩き、祈りの場にも立ちます</small>
          </span>
          <input
            type="checkbox"
            role="switch"
            className="profile-switch"
            checked={state.settings.showAvatar}
            onChange={event => game.updateSettings({ showAvatar: event.target.checked })}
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
        <label className="profile-row profile-row-tall">
          <span>
            納めるときの作法
            <small>{MANNER_OPTIONS.find(option => option.value === manner)?.note}</small>
          </span>
          <select
            className="profile-select"
            value={manner}
            onChange={event => game.updateSettings({ manner: event.target.value as MannerSetting })}
          >
            {MANNER_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        {manner === 'own' && (
          <div className="profile-manner" role="group" aria-label="自分で決めた作法">
            {OWN_ROWS.map(({ key, label }) => (
              <label key={key}>
                {label}
                <select
                  className="profile-select"
                  value={ownManner[key]}
                  onChange={event => game.updateSettings({ ownManner: { ...ownManner, [key]: Number(event.target.value) } })}
                >
                  {Array.from({ length: OWN_LIMITS[key] + 1 }, (_, count) => (
                    <option key={count} value={count}>{count ? `${count}回` : key === 'claps' ? '合掌' : 'なし'}</option>
                  ))}
                </select>
              </label>
            ))}
            {ownManner.claps > 0 && (
              <label>
                音を立てない
                <input
                  type="checkbox"
                  role="switch"
                  className="profile-switch"
                  checked={ownManner.isHushed}
                  onChange={event => game.updateSettings({ ownManner: { ...ownManner, isHushed: event.target.checked } })}
                />
              </label>
            )}
            <p role="status">{nameGestures(getGestures(state.settings, state.ujigami))}</p>
          </div>
        )}
        <FestivalRow game={game} />
        <MourningRow game={game} />
        {isNative() && (
          <label className="profile-row profile-row-tall">
            <span>
              お知らせ
              <small>「変わったときだけ」は、暦の替わり目と行事の日の朝に届きます。許可すると、祈りの途中で画面を離れたときも、終わりをお知らせします</small>
            </span>
            <select
              className="profile-select"
              value={reminder ?? ''}
              onChange={({ target: { value } }) => handleReminder(value === 'letters' ? value : value ? Number(value) : null)}
            >
              <option value="">出さない</option>
              <option value="letters">変わったときだけ</option>
              {REMINDER_HOURS.map(hour => (
                <option key={hour} value={hour}>毎日 {hour}時ごろ</option>
              ))}
            </select>
          </label>
        )}
        {reminderMessage && <p className="profile-message" role="status">{reminderMessage}</p>}
        {isNative() && (
          <div className="profile-row">
            <span>
              ホーム画面の境内
              <small>自分の境内を、ウィジェットとしてホーム画面に置けます</small>
            </span>
            <button type="button" className="button button-small" onClick={handleWidget}>置く</button>
          </div>
        )}
        {widgetMessage && <p className="profile-message" role="status">{widgetMessage}</p>}
        {cloud.isAvailable && <CloudRow cloud={cloud} shrineName={shrineName} />}
        <div className="profile-row profile-backup">
          <span>
            記録の控え
            <small>
              {isNative()
                ? '記録はこの端末の中にあります。アプリを消すか、端末を替えると失われることがあります。'
                : '記録はこの端末のブラウザにだけあります。ブラウザのデータを消すか、端末を替えると失われます。'}
              ときどき書き出し、新しい端末で読み込んでください。
            </small>
            <small>控えには、書いた言葉や願い{state.birth && '、生まれた日'}も入ります。人に渡すときはご注意ください。</small>
            <small>{mark ? `前回の控え: ${formatDate(mark.timestamp)}` : 'まだ控えを書き出していません'}</small>
          </span>
          <div>
            <button type="button" className="button button-small" onClick={handleExport}>書き出す</button>
            <button type="button" className="button button-small" onClick={() => fileRef.current?.click()}>読み込む</button>
          </div>
          <input ref={fileRef} type="file" accept={BACKUP_ACCEPT} hidden onChange={handleFile} />
        </div>
        {backupMessage && <p className="profile-message" role="status">{backupMessage}</p>}
        {mayLoseRecords() && (
          <div className="profile-keep">
            <b>iPhoneとiPadでは、ホーム画面から開いてください</b>
            <p>ブラウザのままだと、7日ほど開かないうちに記録が消えることがあります。</p>
            <KeepGuide />
            <p>ホーム画面のアプリには、今の記録が引き継がれません。先に控えを書き出し、ホーム画面から開いたあとに読み込んでください。</p>
          </div>
        )}
        <div className="profile-row">
          <span>最初からやり直す</span>
          <button type="button" className="button button-small" onClick={() => setIsResetting(true)}>記録を消す</button>
        </div>
      </section>

      <p className="profile-note">
        8000000 バージョン{APP_VERSION}。非公式のアプリで、各神社との提携はありません。ブロックチェーンにはまだつながっておらず、記録は{cloud.isAvailable ? 'ログインしたときだけ預かります' : '外に送りません'}。
        神社の名前と位置は{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
          © OpenStreetMap contributors
        </a>
        （ODbL）と Wikidata（CC0）で、合わせた一覧は{' '}
        <a href="https://github.com/r0ze998/8000000/blob/main/public/data/shrines.json" target="_blank" rel="noopener noreferrer">
          だれでも同じ条件で使えます
        </a>
        。大社の様式と祭神、例祭の日はウィキペディア日本語版（CC BY-SA）を参考にしています。社の写しは特徴をもとに簡略化したもので、正確な縮尺ではありません。
      </p>

      <nav className="profile-links" aria-label="このアプリについて">
        <a href="terms.html">利用規約</a>
        <a href="privacy.html">プライバシーポリシー</a>
        <a href="contact.html">お問い合わせ</a>
      </nav>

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
            <p>
              {cloud.isIn
                ? 'この端末の境内、部品、参拝帳がすべて消え、ログアウトします。預けた記録は残るので、ログインすると戻せます。'
                : '境内、部品、参拝帳がすべて消えます。元には戻せません。'}
            </p>
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                cloud.leave().catch(error => console.warn('ログアウトできませんでした:', error));
                game.reset();
                setIsResetting(false);
              }}
            >
              すべて消す
            </button>
          </div>
        </Modal>
      )}
    </>
  );
};

export default Settings;
