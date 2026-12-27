// メールアドレスとパスワードでのログイン。確認は、メールのリンクではなく番号でする。
// 別の端末でメールを開いても進められ、アプリへ戻りそこねることも無い

import { getClient } from './cloud';

export const PASSWORD_LENGTH = 8;

/** 次に出す画面。code は、届いた番号を入れる */
export type MailStep = 'done' | 'code';

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'メールアドレスかパスワードが違います',
  email_exists: 'このメールアドレスは登録済みです。ログインをお試しください',
  user_already_exists: 'このメールアドレスは登録済みです。ログインをお試しください',
  email_address_invalid: 'メールアドレスを確かめてください',
  validation_failed: 'メールアドレスを確かめてください',
  weak_password: 'もう少し長く、推測されにくいパスワードにしてください',
  same_password: '前と違うパスワードにしてください',
  otp_expired: '番号が違うか、期限が切れています',
  over_email_send_rate_limit: 'メールを続けて送れません。少し待ってからお試しください',
  over_request_rate_limit: '少し待ってからお試しください'
};

/** 画面に出す言葉。知らない失敗は、つながらなかったことにする */
export const toMailMessage = (error: unknown): string =>
  MESSAGES[(error as { code?: string } | null)?.code ?? ''] ?? 'つながりませんでした。電波のよい所でお試しください';

const sendCode = async (email: string): Promise<MailStep> => {
  const { error } = await (await getClient()).auth.resend({ type: 'signup', email });
  if (error) throw error;
  return 'code';
};

export const logInByMail = async (email: string, password: string): Promise<MailStep> => {
  const { error } = await (await getClient()).auth.signInWithPassword({ email, password });
  // 登録の途中でやめていた
  if (error?.code === 'email_not_confirmed') return sendCode(email);
  if (error) throw error;
  return 'done';
};

export const signUpByMail = async (email: string, password: string): Promise<MailStep> => {
  const { data, error } = await (await getClient()).auth.signUp({ email, password });
  if (error) throw error;
  if (data.session) return 'done';
  // 登録済みのときは、失敗ではなく、結びつきの無い人が返る
  if (!data.user?.identities?.length) throw Object.assign(new Error('登録済み'), { code: 'email_exists' });
  return 'code';
};

export const confirmMail = async (email: string, token: string): Promise<MailStep> => {
  const { error } = await (await getClient()).auth.verifyOtp({ email, token, type: 'signup' });
  if (error) throw error;
  return 'done';
};

/** 登録の無いアドレスでも、同じように進む。だれが登録しているかを教えないため */
export const askReset = async (email: string): Promise<MailStep> => {
  const { error } = await (await getClient()).auth.resetPasswordForEmail(email);
  if (error) throw error;
  return 'code';
};

export const checkReset = async (email: string, token: string): Promise<void> => {
  const { error } = await (await getClient()).auth.verifyOtp({ email, token, type: 'recovery' });
  if (error) throw error;
};

export const changePassword = async (password: string): Promise<MailStep> => {
  const { error } = await (await getClient()).auth.updateUser({ password });
  if (error) throw error;
  return 'done';
};
