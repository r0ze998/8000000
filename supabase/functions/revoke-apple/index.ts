// 退会のとき、Apple とのつながりを切る。アプリが Apple の画面で受け取った一度きりの番号を、取り消しに使う。
// 番号も、引きかえた鍵も残さない。要る値は Supabase の Secrets に置く:
// APPLE_TEAM_ID、APPLE_KEY_ID、APPLE_PRIVATE_KEY（.p8 の中身）

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (request: Request) => Promise<Response>): void };

const APPLE = 'https://appleid.apple.com';
const APP_ID = 'app.yaoyorozu.shrine';
const HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Content-Type': 'application/json'
};

const reply = (status: number, result: string) => new Response(JSON.stringify({ result }), { status, headers: HEADERS });

const read = (name: string): string => {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} がありません`);
  return value;
};

const encode = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Apple に見せる、5分だけの署名 */
const createSecret = async (): Promise<string> => {
  const pem = read('APPLE_PRIVATE_KEY').replace(/-----[^-]+-----|\\n|\s/g, '');
  const key = await crypto.subtle.importKey(
    'pkcs8',
    Uint8Array.from(atob(pem), letter => letter.charCodeAt(0)),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
  const now = Math.floor(Date.now() / 1000);
  const text = [
    { alg: 'ES256', kid: read('APPLE_KEY_ID') },
    { iss: read('APPLE_TEAM_ID'), iat: now, exp: now + 300, aud: APPLE, sub: APP_ID }
  ].map(part => encode(new TextEncoder().encode(JSON.stringify(part)))).join('.');
  const sign = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(text));
  return `${text}.${encode(new Uint8Array(sign))}`;
};

const post = async (path: string, form: Record<string, string>): Promise<Response> => {
  const response = await fetch(APPLE + path, { method: 'POST', body: new URLSearchParams(form) });
  if (!response.ok) throw new Error(`Apple ${path} ${response.status}`);
  return response;
};

/** ログインしている人だけが使える */
const isMember = async (request: Request): Promise<boolean> => {
  const authorization = request.headers.get('authorization');
  const apikey = request.headers.get('apikey');
  if (!authorization || !apikey) return false;
  return (await fetch(`${read('SUPABASE_URL')}/auth/v1/user`, { headers: { authorization, apikey } })).ok;
};

export const handle = async (request: Request): Promise<Response> => {
  if (request.method === 'OPTIONS') return reply(200, 'ok');
  try {
    if (!(await isMember(request))) return reply(401, 'ログインしていません');
    const { code } = await request.json();
    if (typeof code !== 'string' || !code || code.length > 1000) return reply(400, '番号がありません');
    const app = { client_id: APP_ID, client_secret: await createSecret() };
    const { refresh_token: token } = await (await post('/auth/token', { ...app, code, grant_type: 'authorization_code' })).json();
    await post('/auth/revoke', { ...app, token, token_type_hint: 'refresh_token' });
    return reply(200, 'ok');
  } catch (error) {
    console.error('Apple とのつながりを切れませんでした:', error instanceof Error ? error.message : 'unknown');
    return reply(502, '切れませんでした');
  }
};

Deno.serve(handle);
