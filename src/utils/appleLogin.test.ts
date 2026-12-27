import { webcrypto } from 'crypto';
import { TextEncoder } from 'util';
import type { eraseAccount as Erase, signIn as SignIn } from './cloud';

const mockApple = jest.fn();
const mockClient = {
  auth: {
    signInWithIdToken: jest.fn(),
    getSession: jest.fn(),
    signOut: jest.fn()
  },
  functions: { invoke: jest.fn() },
  rpc: jest.fn()
};
let mockPlatform = 'ios';
jest.mock('@capacitor/core', () => ({
  ...jest.requireActual('@capacitor/core'),
  Capacitor: { isNativePlatform: () => true, getPlatform: () => mockPlatform }
}));
jest.mock('@capawesome/capacitor-apple-sign-in', () => ({
  AppleSignIn: { signIn: (options: unknown) => mockApple(options) },
  ErrorCode: { SignInCanceled: 'SIGN_IN_CANCELED' },
  SignInScope: { Email: 'EMAIL' }
}));
jest.mock('@supabase/supabase-js', () => ({ createClient: () => mockClient }));

const { signIn, eraseAccount } = require('./cloud') as { signIn: typeof SignIn; eraseAccount: typeof Erase };
const enter = (providers: string[]) =>
  mockClient.auth.getSession.mockResolvedValue({ data: { session: { user: { app_metadata: { providers } } } } });
const CANCEL = Object.assign(new Error('やめた'), { code: 'SIGN_IN_CANCELED' });

beforeAll(() => {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
  Object.defineProperty(globalThis, 'TextEncoder', { value: TextEncoder, configurable: true });
});
beforeEach(() => {
  mockPlatform = 'ios';
  mockApple.mockResolvedValue({ idToken: 'id', authorizationCode: 'once' });
  for (const call of [mockClient.auth.signInWithIdToken, mockClient.auth.signOut, mockClient.functions.invoke, mockClient.rpc]) {
    call.mockResolvedValue({ error: null });
  }
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

test('Apple にはハッシュを、預け先にはもとの値を渡す', async () => {
  await signIn('apple');
  const { nonce } = mockClient.auth.signInWithIdToken.mock.calls[0]?.[0];
  const digest = await webcrypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce));
  expect(mockApple.mock.calls[0]?.[0].nonce).toBe(Buffer.from(digest).toString('hex'));
});

test('Apple の画面でやめたら、何も起きない', async () => {
  mockApple.mockRejectedValue(CANCEL);
  await signIn('apple');
  expect(mockClient.auth.signInWithIdToken).not.toHaveBeenCalled();
});

test('退会では、Apple とのつながりを切ってから消す', async () => {
  enter(['google', 'apple']);
  expect(await eraseAccount()).toBe('done');
  expect(mockClient.functions.invoke).toHaveBeenCalledWith('revoke-apple', { body: { code: 'once' } });
  expect(mockClient.rpc).toHaveBeenCalledWith('erase_my_account');
});

test('Apple の画面でやめたら、退会もしない', async () => {
  enter(['apple']);
  mockApple.mockRejectedValue(CANCEL);
  expect(await eraseAccount()).toBe('canceled');
  expect(mockClient.rpc).not.toHaveBeenCalled();
});

test('つながりを切れなくても、退会は進める', async () => {
  enter(['apple']);
  mockClient.functions.invoke.mockResolvedValue({ error: new Error('圏外') });
  expect(await eraseAccount()).toBe('unlinked');
  mockApple.mockRejectedValue(new Error('こわれた'));
  expect(await eraseAccount()).toBe('unlinked');
  mockPlatform = 'android';
  expect(await eraseAccount()).toBe('unlinked');
  expect(mockClient.rpc).toHaveBeenCalledTimes(3);
});

test('Google だけの人には、Apple の画面を出さない', async () => {
  enter(['google']);
  expect(await eraseAccount()).toBe('done');
  expect(mockApple).not.toHaveBeenCalled();
});
