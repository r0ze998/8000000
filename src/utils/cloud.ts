// ログインと、記録を預けること。鍵の無い組み立てでは何も出さず、いまの遊びがそのまま続く

import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { STORAGE_KEYS } from '../constants';
import { GameState } from '../types';
import { createSecret, sha256 } from './canonical';
import { hash } from './hash';
import { loadFromLocalStorage, saveToLocalStorage } from './index';
import { isNative, quietly } from './native';
import { SeedMasks } from './snapshot';

export type LoginProvider = 'google' | 'apple';

// どちらも公開してよい値。守りは表の決まり（supabase/migrations）が受け持つ
const CLOUD_URL = process.env.REACT_APP_SUPABASE_URL ?? '';
const CLOUD_KEY = process.env.REACT_APP_SUPABASE_KEY ?? '';
export const hasCloud = Boolean(CLOUD_URL && CLOUD_KEY);

export type LoginMethod = LoginProvider | 'mail';
const METHODS: LoginMethod[] = ['google', 'apple', 'mail'];

/** 用意のできたログインだけを出す。書かれていなければ、すべて。Apple は iPhone の標準の画面を使うので、iPhone だけ */
export const readMethods = (text: string | undefined, platform: string): LoginMethod[] => {
  const names = text?.split(',').map(name => name.trim()) ?? [];
  const known = METHODS.filter(method => names.includes(method));
  return (known.length ? known : METHODS).filter(method => method !== 'apple' || platform === 'ios');
};
export const LOGIN_METHODS = readMethods(process.env.REACT_APP_LOGIN_METHODS, Capacitor.getPlatform());

/** ログインの画面から、アプリへ戻る先。iOS と Android の設定、Supabase の Redirect URLs とそろえる */
export const LOGIN_CALLBACK = 'app.yaoyorozu.shrine://login';

/** 使う人だけが部品を読みこむ */
let client: Promise<SupabaseClient> | null = null;
export const getClient = (): Promise<SupabaseClient> => {
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(CLOUD_URL, CLOUD_KEY, { auth: { flowType: 'pkce', detectSessionInUrl: !isNative() } })
  );
  return client;
};

// =============================================================================
// ログイン
// =============================================================================

/** iPhone の標準の画面で、Apple に確かめてもらう。やめたときは null */
const askApple = async (nonce?: string) => {
  const { AppleSignIn, ErrorCode, SignInScope } = await import('@capawesome/capacitor-apple-sign-in');
  try {
    return await AppleSignIn.signIn({ scopes: [SignInScope.Email], nonce });
  } catch (error) {
    if ((error as { code?: string }).code === ErrorCode.SignInCanceled) return null;
    throw error;
  }
};

const signInWithApple = async (): Promise<void> => {
  // Apple にはハッシュだけを渡す。証を盗んでも、もとの値が無ければ使えない
  const nonce = createSecret();
  const client = await getClient();
  const answer = await askApple(await sha256(nonce));
  if (!answer) return;
  const { error } = await client.auth.signInWithIdToken({ provider: 'apple', token: answer.idToken, nonce });
  if (error) throw error;
};

export const signIn = async (provider: LoginProvider): Promise<void> => {
  if (provider === 'apple') return signInWithApple();
  const { data, error } = await (await getClient()).auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: isNative() ? LOGIN_CALLBACK : window.location.origin + window.location.pathname,
      skipBrowserRedirect: isNative(),
      // 前の人のまま入らないよう、毎回えらんでもらう
      queryParams: { prompt: 'select_account' }
    }
  });
  if (error) throw error;
  if (isNative() && data.url) await Browser.open({ url: data.url });
};

/**
 * 戻ってきたアドレスから引きかえの番号を取り出す。ログインのものでなければ null、やめたか失敗なら code が空。
 * Supabase は「login」のうしろに斜線を足して返すことがある
 */
export const readCallback = (url: string): { code: string | null } | null => {
  if (!url.startsWith(LOGIN_CALLBACK)) return null;
  const rest = /^\/?[?#]([^#]*)/.exec(url.slice(LOGIN_CALLBACK.length));
  return rest && { code: new URLSearchParams(rest[1]).get('code') };
};

/** アプリに戻ってきたら、ログインを仕上げる */
export const listenLogin = (onFail: () => void): (() => void) => {
  if (!isNative()) return () => undefined;
  const used = new Set<string>();
  const finish = async (url: string, isLaunch: boolean) => {
    const callback = readCallback(url);
    if (!callback) return;
    // Android では、アプリが前に出ると閉じる
    Browser.close().catch(() => undefined);
    const { code } = callback;
    if (code && used.has(code)) return;
    if (code) used.add(code);
    const { error } = code ? await (await getClient()).auth.exchangeCodeForSession(code) : { error: new Error('やめた') };
    // 開いたときのアドレスは、画面を読み直しても残る。済んだ番号なら黙っておく
    if (error && !isLaunch) onFail();
  };
  const run = (url: string, isLaunch: boolean) => finish(url, isLaunch).catch(() => onFail());
  const listener = App.addListener('appUrlOpen', ({ url }) => run(url, false));
  // ログインのあいだにアプリが終わっていた
  quietly(App.getLaunchUrl().then(launch => (launch?.url ? run(launch.url, true) : undefined)));
  return () => quietly(listener.then(handle => handle.remove()));
};

export const signOut = async (): Promise<void> => {
  const { error } = await (await getClient()).auth.signOut({ scope: 'local' });
  if (error) throw error;
};

/** done: 退会した / unlinked: 退会したが、Apple とのつながりは自分で切ってもらう / canceled: やめた */
export type EraseResult = 'done' | 'unlinked' | 'canceled';

/** 退会。預けた記録もログインも消える。端末の記録は残す */
export const eraseAccount = async (): Promise<EraseResult> => {
  const client = await getClient();
  const { data } = await client.auth.getSession();
  let isLinked: boolean = data.session?.user.app_metadata.providers?.includes('apple') ?? false;
  if (isLinked && Capacitor.getPlatform() === 'ios') {
    try {
      const answer = await askApple();
      if (!answer) return 'canceled';
      const { error } = await client.functions.invoke('revoke-apple', { body: { code: answer.authorizationCode } });
      isLinked = Boolean(error);
    } catch (error) {
      // つながりを切れなくても、退会は必ず進める
      console.warn('Apple とのつながりを切れませんでした:', error);
    }
  }
  const { error } = await client.rpc('erase_my_account');
  if (error) throw error;
  await signOut().catch(() => undefined);
  return isLinked ? 'unlinked' : 'done';
};

// =============================================================================
// 預ける、読む
// =============================================================================

export interface CloudHead {
  id: string;
  savedAt: number;
  shrineName: string | null;
}

export const readHead = async (): Promise<CloudHead | null> => {
  const { data, error } = await (await getClient())
    .from('game_snapshots')
    .select('id, created_at, shrine_name')
    .eq('kind', 'sanitized')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(1);
  if (error) throw error;
  const row = data[0];
  return row ? { id: row.id, savedAt: Date.parse(row.created_at), shrineName: row.shrine_name } : null;
};

export const readContent = async (id: string): Promise<unknown> => {
  const { data, error } = await (await getClient()).from('game_snapshots').select('content_json').eq('id', id).single();
  if (error) throw error;
  return data.content_json;
};

/** 預けて、その番号を返す。ほかの端末が先に進めていたら 'newer' */
export const writeContent = async (content: GameState, shrineName: string, base: string | null, isForced: boolean): Promise<string | 'newer'> => {
  const { data, error } = await (await getClient()).rpc('save_snapshot', {
    content,
    version: content.version,
    name: shrineName,
    base,
    is_forced: isForced
  });
  if (error?.code === 'PT409') return 'newer';
  if (error) throw error;
  return data;
};

// =============================================================================
// 端末の覚え
// =============================================================================

export interface CloudMark {
  userId: string;
  /** この端末が最後に預けたか、戻した控え */
  base: string | null;
  /** そのときの記録の要約。変わっていなければ、預けなくてよい */
  progress: number | null;
  /** 木の種を替えるための、端末だけの値 */
  secret: string;
  masks: SeedMasks;
}

export const loadMark = (userId: string): CloudMark => {
  const value = loadFromLocalStorage<CloudMark | null>(STORAGE_KEYS.CLOUD, null);
  const isKnown = typeof value?.secret === 'string' && typeof value.masks === 'object' && value.masks !== null;
  const secret = isKnown ? value.secret : Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
  const kept = { secret, masks: isKnown ? value.masks : {} };
  return isKnown && value.userId === userId
    ? { userId, base: value.base, progress: value.progress, ...kept }
    : { userId, base: null, progress: null, ...kept };
};

export const saveMark = (mark: CloudMark | null): void => {
  saveToLocalStorage(STORAGE_KEYS.CLOUD, mark);
};

/** 預け直すかを決める要約。開くだけで変わるもの（来客、留守の跡、思い出）は入れない */
export const toProgress = (state: GameState, shrineName: string): number => {
  const { away, guests, photos, memory, arrival, activePrayer, settings, vows, mourning, birth, customShrines, treeNames, ...rest } = state;
  return hash(JSON.stringify([shrineName, rest]));
};

export const hasRecords = (state: GameState): boolean => state.prayers.length > 0 || state.visits.length > 0;

export type SyncStep = 'save' | 'take' | 'choose' | 'rest';

/** 預けた控えと端末の記録を見くらべて、次にすることを決める */
export const planSync = (head: CloudHead | null, mark: CloudMark, isOwn: boolean, progress: number): SyncStep => {
  if (!head) return isOwn ? 'save' : 'rest';
  if (!isOwn) return 'take';
  const isChanged = progress !== mark.progress;
  if (head.id === mark.base) return isChanged ? 'save' : 'rest';
  // ほかの端末だけが進んでいる
  return mark.base && !isChanged ? 'take' : 'choose';
};
