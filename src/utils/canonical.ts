// いつ、どの端末で計算しても同じになる JSON とハッシュと、時刻の順に並ぶ番号

import { JsonValue, Sha256 } from '../types/ledger';

/**
 * 正規化した JSON（RFC 8785）。鍵は UTF-16 の順に並べ、空白を入れない。
 * 値が undefined の鍵は無いものとし、JSON にできない値は投げる
 */
export const canonicalize = (value: JsonValue): string => {
  if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('数でない値は正規化できません');
  if (typeof value === 'string' && /\p{Surrogate}/u.test(value)) throw new Error('壊れた文字は正規化できません');
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`;
  if (typeof value === 'object' && value !== null) {
    if (Object.getPrototypeOf(value) !== Object.prototype) throw new Error('ただの値だけを正規化できます');
    const pairs = Object.keys(value)
      .filter(key => value[key] !== undefined)
      .sort()
      .map(key => `${canonicalize(key)}:${canonicalize(value[key] as JsonValue)}`);
    return `{${pairs.join(',')}}`;
  }
  const text = JSON.stringify(value);
  if (text === undefined) throw new Error('JSON にない値は正規化できません');
  return text;
};

// =============================================================================
// SHA-256
// =============================================================================

const toUtf8 = (text: string): Uint8Array =>
  Uint8Array.from(unescape(encodeURIComponent(text)), char => char.charCodeAt(0));

const toHex = (bytes: Uint8Array): string => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');

/** 素数の平方根か立方根の、小数部の上32ビット */
const PRIMES = Array.from({ length: 312 }, (_, n) => n).filter(n => n > 1 && !Array.from({ length: n }, (_, d) => d).some(d => d > 1 && n % d === 0));
const fraction = (root: number) => ((root % 1) * 4294967296) | 0;
const START = PRIMES.slice(0, 8).map(prime => fraction(Math.sqrt(prime)));
const ROUNDS = PRIMES.slice(0, 64).map(prime => fraction(Math.cbrt(prime)));

const spin = (value: number, by: number) => (value >>> by) | (value << (32 - by));

/** Web Crypto の無い所（https でないページなど）で使う、同じ計算 */
export const sha256Plain = (bytes: Uint8Array): Uint8Array => {
  const padded = new Uint8Array((((bytes.length + 8) >> 6) + 1) << 6);
  padded.set(bytes);
  padded[bytes.length] = 128;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(bytes.length / 536870912));
  view.setUint32(padded.length - 4, bytes.length << 3);

  const total = Int32Array.from(START);
  const words = new Int32Array(64);
  for (let block = 0; block < padded.length; block += 64) {
    const at = (list: Int32Array, i: number) => list[i] as number;
    for (let i = 0; i < 64; i += 1) {
      if (i < 16) {
        words[i] = view.getInt32(block + i * 4);
        continue;
      }
      const near = at(words, i - 2);
      const far = at(words, i - 15);
      words[i] =
        (spin(near, 17) ^ spin(near, 19) ^ (near >>> 10)) + at(words, i - 7) + (spin(far, 7) ^ spin(far, 18) ^ (far >>> 3)) + at(words, i - 16);
    }
    let [a, b, c, d, e, f, g, h] = Array.from(total) as [number, number, number, number, number, number, number, number];
    for (let i = 0; i < 64; i += 1) {
      const first = (h + (spin(e, 6) ^ spin(e, 11) ^ spin(e, 25)) + ((e & f) ^ (~e & g)) + (ROUNDS[i] as number) + at(words, i)) | 0;
      const second = ((spin(a, 2) ^ spin(a, 13) ^ spin(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      [h, g, f, e, d, c, b, a] = [g, f, e, (d + first) | 0, c, b, a, (first + second) | 0];
    }
    [a, b, c, d, e, f, g, h].forEach((value, i) => {
      total[i] = at(total, i) + value;
    });
  }
  const result = new DataView(new ArrayBuffer(32));
  total.forEach((value, i) => result.setInt32(i * 4, value));
  return new Uint8Array(result.buffer);
};

export const sha256 = async (text: string): Promise<Sha256> => {
  const bytes = toUtf8(text);
  const subtle = globalThis.crypto?.subtle;
  return toHex(subtle ? new Uint8Array(await subtle.digest('SHA-256', bytes)) : sha256Plain(bytes));
};

export const hashJson = (value: JsonValue): Promise<Sha256> => sha256(canonicalize(value));

// =============================================================================
// 番号
// =============================================================================

export const createSecret = (): string => toHex(globalThis.crypto.getRandomValues(new Uint8Array(32)));

let lastTime = 0;
let counter = 0;

/**
 * UUIDv7。先頭の48ビットが時刻なので、作った順に並ぶ。
 * 同じミリ秒のうちと、時計が戻ったときは、続きの12ビットを数えて順番を守る
 */
export const createUuidV7 = (now: number = Date.now()): string => {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  if (now > lastTime) {
    lastTime = now;
    // あとに数える余りを残して、半分より下から始める
    counter = (((bytes[6] as number) << 8) | (bytes[7] as number)) & 0x7ff;
  } else {
    counter += 1;
    if (counter > 0xfff) {
      lastTime += 1;
      counter = 0;
    }
  }
  const view = new DataView(bytes.buffer);
  view.setUint16(0, Math.floor(lastTime / 4294967296));
  view.setUint32(2, lastTime % 4294967296);
  view.setUint16(6, 0x7000 | counter);
  view.setUint8(8, 0x80 | (view.getUint8(8) & 0x3f));
  return toHex(bytes).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
};
