import React, { useState } from 'react';
import { Cloud, CloudStatus } from '../../../hooks/useCloud';
import { formatDate } from '../../../utils/formatUtils';
import { EraseResult } from '../../../utils/cloud';
import Modal from '../../common/Modal';
import LoginModal from '../login/LoginModal';

const NOTES: Record<CloudStatus, string> = {
  loading: '確かめています',
  out: 'ログインすると、端末を替えても同じ島に戻れます',
  syncing: '預けています',
  saved: '自動で預かっています',
  choose: '預けてある島と、この端末の島がちがいます',
  waiting: 'つながったときに、自動で預かります'
};

const ERASED: Record<EraseResult, string | null> = {
  done: '退会しました。預けた記録は消えました',
  unlinked: '退会しました。預けた記録は消えました。Appleの一覧にも残る場合は、iPhoneの「設定」のいちばん上の名前から「Appleでサインイン」を開くと消せます',
  canceled: null
};

/** 記録を預ける。ログアウトと退会もここから */
const CloudRow: React.FC<{ cloud: Cloud; shrineName: string }> = ({ cloud, shrineName }) => {
  const { status, head, isIn } = cloud;
  const [isOpen, setIsOpen] = useState(false);
  const [isErasing, setIsErasing] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const settle = async (task: () => Promise<string | null>, failed: string) => {
    setIsWaiting(true);
    try {
      setMessage(await task());
      setIsErasing(false);
    } catch (error) {
      console.warn(failed, error);
      setMessage(failed);
    }
    setIsWaiting(false);
  };

  return (
    <>
      <div className="profile-row profile-backup">
        <span>
          島を預ける
          <small>{NOTES[status]}{status === 'saved' && head && `（${formatDate(head.savedAt)}）`}</small>
          <small>祈りの言葉、願い、生まれた日、木や島につけた名前は預かりません。</small>
        </span>
        <div>
          {!isIn && <button type="button" className="button button-small" onClick={() => setIsOpen(true)}>ログイン</button>}
          {status === 'choose' && <button type="button" className="button button-small" onClick={() => setIsOpen(true)}>選ぶ</button>}
          {isIn && (
            <>
              <button
                type="button"
                className="button button-small"
                disabled={isWaiting}
                onClick={() => settle(() => cloud.signOut().then(() => 'ログアウトしました。記録はこの端末に残っています'), 'ログアウトできませんでした')}
              >
                ログアウト
              </button>
              <button type="button" className="button button-small" disabled={isWaiting} onClick={() => setIsErasing(true)}>退会</button>
            </>
          )}
        </div>
      </div>
      {message && !isErasing && <p className="profile-message" role="status">{message}</p>}
      {isOpen && <LoginModal cloud={cloud} shrineName={shrineName} onClose={() => setIsOpen(false)} />}
      {isErasing && (
        <Modal title="退会" onClose={() => setIsErasing(false)}>
          <div className="modal-form">
            <h2>退会</h2>
            <p>預けた記録とアカウントを、すべて消します。元には戻せません。この端末の島は、そのまま残ります。</p>
            {message && <p role="alert">{message}</p>}
            <button
              type="button"
              className="button button-primary"
              disabled={isWaiting}
              onClick={() => settle(() => cloud.erase().then(result => ERASED[result]), '退会できませんでした。電波のよい所でお試しください')}
            >
              退会する
            </button>
          </div>
        </Modal>
      )}
    </>
  );
};

export default CloudRow;
