import { generateKeyPairSync, verify, webcrypto } from 'crypto';
import { TextEncoder } from 'util';

const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const ENV: Record<string, string> = {
  SUPABASE_URL: 'https://example.test',
  APPLE_TEAM_ID: 'TEAM',
  APPLE_KEY_ID: 'KEY',
  APPLE_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
};

/** この環境には Request と Response が無いので、使う所だけをまねる */
class FakeResponse {
  status: number;
  constructor(readonly body: string, { status }: { status: number }) {
    this.status = status;
  }
}
const ask = (headers: Record<string, string>, body: unknown) =>
  ({ method: 'POST', headers: { get: (name: string) => headers[name] ?? null }, json: async () => body }) as unknown as Request;
const MEMBER = { authorization: 'Bearer me', apikey: 'key' };

let handle: (request: Request) => Promise<Response>;
let calls: { url: string; form: URLSearchParams }[];
let failing: string | null;

beforeAll(() => {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
  Object.assign(globalThis, {
    TextEncoder,
    Response: FakeResponse,
    Deno: { env: { get: (name: string) => ENV[name] }, serve: (given: typeof handle) => { handle = given; } },
    fetch: async (url: string, options: { body?: URLSearchParams }) => {
      calls.push({ url, form: options.body as URLSearchParams });
      return { ok: failing === null || !url.includes(failing), status: 400, json: async () => ({ refresh_token: 'refresh' }) };
    }
  });
  require('../../supabase/functions/revoke-apple/index.ts');
});
beforeEach(() => {
  calls = [];
  failing = null;
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

test('一度きりの番号を引きかえて、Apple とのつながりを切る', async () => {
  expect((await handle(ask(MEMBER, { code: 'once' }))).status).toBe(200);
  expect(calls.map(({ url }) => url)).toEqual([
    'https://example.test/auth/v1/user', 'https://appleid.apple.com/auth/token', 'https://appleid.apple.com/auth/revoke'
  ]);
  expect(calls[1]?.form.get('code')).toBe('once');
  expect(calls[2]?.form.get('token')).toBe('refresh');

  // 署名は、対の鍵で確かめられる
  const [head, claims, sign] = (calls[2]?.form.get('client_secret') as string).split('.') as [string, string, string];
  expect(JSON.parse(Buffer.from(head, 'base64url').toString())).toEqual({ alg: 'ES256', kid: 'KEY' });
  expect(JSON.parse(Buffer.from(claims, 'base64url').toString())).toMatchObject({ iss: 'TEAM', sub: 'app.yaoyorozu.shrine', aud: 'https://appleid.apple.com' });
  expect(verify('sha256', Buffer.from(`${head}.${claims}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(sign, 'base64url'))).toBe(true);
});

test('ログインしていない人は使えない', async () => {
  expect((await handle(ask({}, { code: 'once' }))).status).toBe(401);
  failing = '/auth/v1/user';
  expect((await handle(ask(MEMBER, { code: 'once' }))).status).toBe(401);
  expect(calls.some(({ url }) => url.includes('apple'))).toBe(false);
});

test('番号が無いとき、Apple に断られたときは、失敗を返す', async () => {
  expect((await handle(ask(MEMBER, {}))).status).toBe(400);
  failing = '/auth/token';
  expect((await handle(ask(MEMBER, { code: 'old' }))).status).toBe(502);
  expect(calls.some(({ url }) => url.includes('/revoke'))).toBe(false);
});
