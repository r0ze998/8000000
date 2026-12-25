import React, { useState } from 'react';
import { GameState } from '../../types';
import { exportBackup, needsBackup } from '../../utils/backup';
import './BackupPrompt.css';

/** 控えのない参拝がたまったときだけ、書き出しを勧める */
const BackupPrompt: React.FC<{ state: GameState; shrineName: string }> = ({ state, shrineName }) => {
  const [isNeeded] = useState(() => needsBackup(state));
  const [isDone, setIsDone] = useState(false);
  if (!isNeeded) return null;

  return (
    <div className="backup-prompt">
      <p role="status">{isDone ? '控えを書き出しました' : '記録はこの端末の中だけにあります'}</p>
      {!isDone && (
        <button
          type="button"
          className="button button-small"
          onClick={async () => setIsDone(await exportBackup(state, shrineName))}
        >
          控えを書き出す
        </button>
      )}
    </div>
  );
};

export default BackupPrompt;
