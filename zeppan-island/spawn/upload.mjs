// 絵とフォントを Spawn の保管庫へ上げ、名前と大きさの対応表 assets.json を作る。上げ済みの物は飛ばす。
// 使い方: node spawn/upload.mjs [フォントのフォルダ] [裾を透かした絵のフォルダ]
import { execFile } from 'node:child_process'; import { createHash } from 'node:crypto';
import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs'; import { dirname, relative, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), art = resolve(here, '../src/assets'), table = resolve(here, 'assets.json');
const map = existsSync(table) ? JSON.parse(readFileSync(table, 'utf8')) : {};
/** webp の幅と高さ */
const size = (b) => { const k = b.toString('latin1', 12, 16); if (k === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; if (k === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; } return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; };
const jobs = globSync(art + '/**/*.webp').map((f) => [relative(art, f).replace(/\.webp$/, ''), f]);
if (process.argv[2]) for (const f of globSync(resolve(process.argv[2]) + '/*.ttf')) jobs.push(['font/' + f.split('/').at(-1).replace('.ttf', ''), f]);
if (process.argv[3]) for (const f of globSync(resolve(process.argv[3]) + '/*.webp')) jobs.push(['fade/' + f.split('/').at(-1).replace('.webp', ''), f]);
const todo = jobs.filter(([k, f]) => { const b = readFileSync(f), sha = createHash('sha256').update(b).digest('hex').slice(0, 16); if (map[k]?.sha === sha) return false; map[k] = { ...(map[k] ?? {}), sha, wh: f.endsWith('.webp') ? size(b) : undefined, cdn: null }; return true; });
const up = (f) => new Promise((ok, no) => execFile('spawn', ['upload', f], { cwd: resolve(here, '../spawn-world') }, (e, o, x) => { const m = /uploaded: (cdn\/\S+)/.exec(o); if (m) ok(m[1]); else no(new Error(f + ' ' + o + x)); }));
let bad = 0;
await Promise.all(Array.from({ length: 5 }, async () => { for (let j; (j = todo.shift());) { for (let t = 0; t < 3 && !map[j[0]].cdn; t++) try { map[j[0]].cdn = await up(j[1]); } catch (e) { if (t === 2) { bad++; delete map[j[0]]; console.log('失敗', String(e.message).slice(0, 300)); } else await new Promise((r) => setTimeout(r, 3000)); } } }));
writeFileSync(table, JSON.stringify(Object.fromEntries(Object.entries(map).sort()), null, 1) + '\n');
console.log(Object.keys(map).length, '件', '失敗', bad);
