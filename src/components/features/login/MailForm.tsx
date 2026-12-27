import React, { useState } from 'react';
import { askReset, changePassword, checkReset, confirmMail, logInByMail, MailStep, PASSWORD_LENGTH, signUpByMail, toMailMessage } from '../../../utils/mailLogin';

/** code は登録の確認。reset は番号と新しいパスワード。番号は通り、パスワードだけ断られたら renew */
type Step = 'login' | 'signup' | 'forgot' | 'code' | 'reset' | 'renew';

const LABELS: Record<Step, { title: string; action: string }> = {
  login: { title: 'メールアドレスでログイン', action: 'ログイン' },
  signup: { title: 'メールアドレスで登録', action: '登録する' },
  forgot: { title: 'パスワードを忘れたとき', action: '番号を送る' },
  code: { title: 'メールの番号を入れる', action: '確かめる' },
  reset: { title: '新しいパスワード', action: 'これにする' },
  renew: { title: '新しいパスワード', action: 'これにする' }
};

interface MailFormProps {
  /** 預けた島に戻る入口なら、ログインから。はじめて預けるなら、登録から */
  isReturning: boolean;
  onDone: () => void;
  onBack: () => void;
}

/** メールアドレスとパスワード。欄は、その段に要るものだけを出す */
const MailForm: React.FC<MailFormProps> = ({ isReturning, onDone, onBack }) => {
  const [step, setStep] = useState<Step>(isReturning ? 'login' : 'signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { title, action } = LABELS[step];
  const hasCode = step === 'code' || step === 'reset';
  const isNew = step === 'signup' || step === 'reset' || step === 'renew';

  const move = (next: Step) => {
    setStep(next);
    setMessage(null);
    setCode('');
  };

  const submit = async () => {
    const address = email.trim();
    const follow = (result: MailStep, next: Step) => (result === 'done' ? onDone() : move(next));
    setIsBusy(true);
    setMessage(null);
    try {
      if (step === 'login') follow(await logInByMail(address, password), 'code');
      if (step === 'signup') follow(await signUpByMail(address, password), 'code');
      if (step === 'code') follow(await confirmMail(address, code), 'code');
      if (step === 'forgot') {
        setPassword('');
        follow(await askReset(address), 'reset');
      }
      if (step === 'reset') {
        // 番号が通ると島が戻り、画面が替わることがある。間を置かずに変える
        await checkReset(address, code);
        setStep('renew');
        follow(await changePassword(password), 'renew');
      }
      if (step === 'renew') follow(await changePassword(password), 'renew');
    } catch (error) {
      setMessage(toMailMessage(error));
    }
    setIsBusy(false);
  };

  return (
    <form
      className="modal-form login"
      onSubmit={event => {
        event.preventDefault();
        if (!isBusy) submit();
      }}
    >
      <h2>{title}</h2>
      {hasCode ? (
        <>
          <p>{email.trim()} に送った6桁の番号を入れてください。届かないときは、迷惑メールも見てください。</p>
          <input
            key={step}
            className="text-input login-code"
            aria-label="6桁の番号"
            value={code}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            autoFocus
            onChange={event => setCode(event.target.value.replace(/\D/g, ''))}
          />
        </>
      ) : (
        step !== 'renew' && (
          <input
            className="text-input"
            type="email"
            aria-label="メールアドレス"
            placeholder="メールアドレス"
            value={email}
            autoComplete="email"
            autoCapitalize="none"
            required
            onChange={event => setEmail(event.target.value)}
          />
        )
      )}
      {(step === 'login' || isNew) && (
        <input
          key={isNew ? 'new' : 'current'}
          className="text-input"
          type="password"
          aria-label="パスワード"
          placeholder={isNew ? `パスワード（${PASSWORD_LENGTH}文字以上）` : 'パスワード'}
          value={password}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          minLength={isNew ? PASSWORD_LENGTH : undefined}
          required
          onChange={event => setPassword(event.target.value)}
        />
      )}
      {message && <p role="alert">{message}</p>}
      <button type="submit" className="button button-primary" disabled={isBusy}>{isBusy ? 'お待ちください' : action}</button>
      <div className="login-links">
        {step === 'login' && <button type="button" onClick={() => move('signup')}>はじめて登録する</button>}
        {step === 'login' && <button type="button" onClick={() => move('forgot')}>パスワードを忘れた</button>}
        {step === 'signup' && <button type="button" onClick={() => move('login')}>登録済みの方</button>}
        {step !== 'renew' && <button type="button" onClick={() => (step === 'login' || step === 'signup' ? onBack() : move('login'))}>戻る</button>}
      </div>
    </form>
  );
};

export default MailForm;
