import React, { useRef, useState } from 'react';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useShrineScene } from '../../hooks/useShrineScene';
import { PartId, PlacedPart, Season, Sky } from '../../types';
import { Backup, BACKUP_ACCEPT, READ_ERROR, readBackup } from '../../utils/backup';
import { mayLoseRecords } from '../../utils/deviceUtils';
import KeepGuide from './KeepGuide';
import Modal from './Modal';
import './Welcome.css';

const item = (x: number, y: number, partId: PartId, rotation: PlacedPart['rotation'] = 0): PlacedPart => ({
  x,
  y,
  partId,
  rotation
});

/** 育った境内の見本 */
const SAMPLE: PlacedPart[] = [
  item(0, 1, 'path-1'),
  item(0, 2, 'path-1'),
  item(0, 3, 'path-1'),
  item(0, 4, 'torii-1'),
  item(-1, 2, 'komainu-1'),
  item(1, 2, 'komainu-1'),
  item(-1, 3, 'lantern-stone'),
  item(1, 3, 'lantern-stone'),
  item(2, 1, 'temizu-1'),
  item(-2, 0, 'kagura-1'),
  item(-1, -1, 'sakura-1'),
  item(1, -1, 'sakura-1'),
  item(2, -2, 'pine-1'),
  item(-2, -2, 'maple-1'),
  item(0, -2, 'goshinboku-1'),
  item(-3, 2, 'bamboo-1'),
  item(-3, 1, 'bamboo-1'),
  item(3, -1, 'sakura-1'),
  item(3, 1, 'water-1'),
  item(3, 2, 'water-1'),
  item(3, 3, 'water-1'),
  item(2, 3, 'water-1'),
  item(2, 2, 'bridge-1', 1),
  item(-3, -1, 'cedar-1'),
  item(-4, 0, 'cedar-1'),
  item(4, 0, 'maple-1'),
  item(-2, 3, 'flower-1'),
  item(-3, 4, 'rock-1'),
  item(4, -3, 'cedar-1'),
  item(-1, 4, 'flag-1'),
  item(1, 4, 'flag-1')
];

interface WelcomeProps {
  sky: Sky;
  season: Season;
  onStart: (shrineName: string) => void;
  /** 控えから始める。読めなければ false */
  onRestore: (backup: Backup) => boolean;
}

const Welcome: React.FC<WelcomeProps> = ({ sky, season, onStart, onRestore }) => {
  const [name, setName] = useState('');
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const isWide = useMediaQuery('(min-width: 900px)');
  const { containerRef } = useShrineScene({
    radius: 4,
    placed: SAMPLE,
    sky,
    season,
    inset: isWide ? { top: 0, bottom: 0, left: 0, right: 460 } : { top: 0, bottom: 380, left: 0, right: 0 },
    interactive: false,
    autoRotate: true
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    // 記録を始めたあとでホーム画面に加えると引き継げないので、先に案内する
    if (mayLoseRecords()) setIsGuideOpen(true);
    else onStart(name);
  };

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (onRestore(await readBackup(file))) return;
    } catch {
      // 下で知らせる
    }
    setMessage(READ_ERROR);
  };

  return (
    <div className="welcome">
      <div ref={containerRef} className="welcome-scene" />
      <form className="welcome-panel" onSubmit={handleSubmit}>
        <h1>
          祈ると、木が育つ。
          <br />
          参拝すると、境内がひらける。
        </h1>
        <label className="welcome-label" htmlFor="welcome-name">
          あなたの神社の名前
        </label>
        <input
          id="welcome-name"
          className="text-input"
          value={name}
          maxLength={10}
          placeholder="マイ神社"
          autoComplete="off"
          onChange={event => setName(event.target.value)}
        />
        <button type="submit" className="button button-primary">
          神社をひらく
        </button>
        <button type="button" className="welcome-restore" onClick={() => fileRef.current?.click()}>
          記録の控えから続ける
        </button>
        <input ref={fileRef} type="file" accept={BACKUP_ACCEPT} hidden onChange={handleFile} />
        {message && <p className="welcome-note" role="alert">{message}</p>}
        <p className="welcome-note">
          登録は不要で、記録はこの端末の中だけに残ります。
          <a href="terms.html">利用規約</a>と<a href="privacy.html">プライバシーポリシー</a>に同意のうえ、お使いください。
        </p>
      </form>
      {isGuideOpen && (
        <Modal title="記録を残すために" onClose={() => setIsGuideOpen(false)}>
          <div className="modal-form">
            <h2>先に、ホーム画面へ</h2>
            <p>iPhoneとiPadでは、ブラウザのままだと、7日ほど開かないうちに記録が消えることがあります。ホーム画面から始めると、記録が残りやすくなります。</p>
            <KeepGuide />
            <button type="button" className="button" onClick={() => onStart(name)}>
              このままブラウザで始める
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default Welcome;
