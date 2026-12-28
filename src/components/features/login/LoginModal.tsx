import React, { useState } from 'react';
import { Cloud } from '../../../hooks/useCloud';
import { LOGIN_METHODS } from '../../../utils/cloud';
import { formatDate } from '../../../utils/formatUtils';
import Modal from '../../common/Modal';
import MailForm from './MailForm';
import './Login.css';

/** 各社の決まりに合わせた印。色も形も変えない */
const GoogleMark = () => (
  <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);
const AppleMark = () => (
  <svg viewBox="0 0 384 512" width="17" height="20" aria-hidden="true">
    <path fill="currentColor" d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
  </svg>
);

interface LoginModalProps {
  cloud: Cloud;
  /** この端末の神社の名前。まだ無ければ null */
  shrineName: string | null;
  onClose: () => void;
}

/** ログイン、預かったことの知らせ、島の選びかたを、1枚の小窓で出す */
const LoginModal: React.FC<LoginModalProps> = ({ cloud, shrineName, onClose }) => {
  const { status, head, isTaken, message } = cloud;
  const [isMail, setIsMail] = useState(false);

  // パスワードを決め直すあいだは、もうログインしていても、終わるまで続ける
  if (isMail) {
    return (
      <Modal title="メールアドレスで続ける" onClose={onClose}>
        <MailForm isReturning={shrineName === null} onDone={() => setIsMail(false)} onBack={() => setIsMail(false)} />
      </Modal>
    );
  }

  if (status === 'choose' && head) {
    return (
      <Modal title="どちらの島をつづけますか" onClose={onClose}>
        <div className="modal-form login">
          <h2>どちらの島をつづけますか</h2>
          <button type="button" className="button login-island" onClick={() => cloud.choose('cloud')}>
            預けてある島
            <small>{head.shrineName ?? 'マイ神社'}（{formatDate(head.savedAt)}まで）</small>
          </button>
          <button type="button" className="button login-island" onClick={() => cloud.choose('device')}>
            この端末の島
            <small>{shrineName ?? 'マイ神社'}</small>
          </button>
          <p>選ばなかったほうの島は、あとから開けません。残したいときは、先に参拝帳の設定から控えを書き出してください。</p>
        </div>
      </Modal>
    );
  }

  if (cloud.isIn) {
    const isDone = status === 'saved';
    return (
      <Modal title="記録を預ける" onClose={onClose}>
        <div className="modal-form login" role="status">
          <h2>{isDone ? (isTaken ? 'おかえりなさい' : head ? 'お預かりしました' : 'ログインしました') : status === 'waiting' ? 'つながりませんでした' : 'つないでいます'}</h2>
          <p>
            {isDone
              ? isTaken
                ? '預けた島が戻りました。これからも、自動で預かります。'
                : head
                ? 'これからは、自動で預かります。新しい端末でも、ログインすると同じ島に戻れます。'
                : '預けた島は、まだありません。はじめた島から、自動で預かります。'
              : status === 'waiting'
                ? '記録はこの端末にあります。つながったときに、自動で預かります。'
                : '少しお待ちください。'}
          </p>
          <button type="button" className="button button-primary" onClick={onClose}>{shrineName === null && isDone ? '島をはじめる' : '閉じる'}</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="ログイン" onClose={onClose}>
      <div className="modal-form login">
        <h2>{shrineName === null ? '預けた島に戻る' : <>この島を、<br />預けておきませんか</>}</h2>
        {shrineName !== null && <p>端末を替えても、なくしても、<br />同じ島に戻れます。</p>}
        {LOGIN_METHODS.includes('google') && (
          <button type="button" className="login-button" onClick={() => cloud.signIn('google')}>
            <GoogleMark />
            Googleで続ける
          </button>
        )}
        {LOGIN_METHODS.includes('apple') && (
          <button type="button" className="login-button login-apple" onClick={() => cloud.signIn('apple')}>
            <AppleMark />
            Appleで続ける
          </button>
        )}
        {LOGIN_METHODS.includes('mail') && (
          <button type="button" className="login-button" onClick={() => setIsMail(true)}>メールアドレスで続ける</button>
        )}
        {message && <p role="alert">{message}</p>}
        <button type="button" className="login-later" onClick={onClose}>あとで</button>
        <small>
          祈りの言葉や願い、生まれた日は預からず、この端末にだけ残ります。続けると、
          <a href="terms.html">利用規約</a>と<a href="privacy.html">プライバシーポリシー</a>に同意したことになります。
        </small>
      </div>
    </Modal>
  );
};

export default LoginModal;
