import { createHash, webcrypto } from 'crypto';
import { JsonValue } from '../types/ledger';
import { canonicalize, createUuidV7, hashJson, sha256, sha256Plain } from './canonical';

const setCrypto = (value: unknown) => Object.defineProperty(globalThis, 'crypto', { value, configurable: true });
beforeEach(() => setCrypto(webcrypto));

const node = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');

test('鍵の並びが違っても、同じ JSON とハッシュになる', async () => {
  const a = { 名: '杜', b: [1, { y: null, x: true }], a: 'あ' };
  const b = { a: 'あ', b: [1, { x: true, y: null }], 名: '杜' };
  expect(canonicalize(a)).toBe('{"a":"あ","b":[1,{"x":true,"y":null}],"名":"杜"}');
  expect(canonicalize(b)).toBe(canonicalize(a));
  expect(await hashJson(a)).toBe(await hashJson(b));
  expect(await hashJson(a)).toBe(node(canonicalize(a)));
  expect(await hashJson({ ...a, a: 'い' })).not.toBe(await hashJson(a));
  // 並びに意味のある配列は、入れ替えると別のもの
  expect(canonicalize([1, 2])).not.toBe(canonicalize([2, 1]));
});

test('RFC 8785 の例と同じ形になる', () => {
  expect(canonicalize({ numbers: [333333333.33333329, 1e30, 4.5, 2e-3, 1e-27, -0], string: '€$\u000f\nA\'B"\\\\"/', literals: [null, true, false] })).toBe(
    '{"literals":[null,true,false],"numbers":[333333333.3333333,1e+30,4.5,0.002,1e-27,0],"string":"€$\\u000f\\nA\'B\\"\\\\\\\\\\"/"}'
  );
  expect(canonicalize({ '€': 1, '\r': 2, '\ufb33': 3, '1': 4, '😀': 5, '\u0080': 6, ö: 7 })).toBe(
    '{"\\r":2,"1":4,"\u0080":6,"ö":7,"€":1,"😀":5,"\ufb33":3}'
  );
});

test('JSON にできない値は、黙って変えずに投げる', () => {
  expect(canonicalize({ a: undefined, b: 1 })).toBe('{"b":1}');
  [NaN, Infinity, '\ud800', [undefined], { a: () => 1 }, { a: new Date() }].forEach(value =>
    expect(() => canonicalize(value as unknown as JsonValue)).toThrow()
  );
});

test('Web Crypto が無くても、同じハッシュになる', async () => {
  const texts = ['', 'abc', '祈り🌸', ...[55, 56, 63, 64, 65, 119, 120, 1000].map(length => 'a'.repeat(length))];
  for (const text of texts) {
    expect(await sha256(text)).toBe(node(text));
    expect(Buffer.from(sha256Plain(new Uint8Array(Buffer.from(text, 'utf8')))).toString('hex')).toBe(node(text));
  }
  setCrypto(undefined);
  expect(await sha256('祈り🌸')).toBe(node('祈り🌸'));
});

test('番号は UUIDv7 で、同じ時刻でも時計が戻っても、作った順に並ぶ', () => {
  const now = Date.UTC(2027, 0, 1);
  const ids = Array.from({ length: 10000 }, (_, i) => createUuidV7(i === 5000 ? now - 60000 : now));
  ids.forEach(id => expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/));
  expect(parseInt((ids[0] as string).replace('-', '').slice(0, 12), 16)).toBe(now);
  expect([...ids].sort()).toEqual(ids);
  expect(new Set(ids).size).toBe(ids.length);
});
