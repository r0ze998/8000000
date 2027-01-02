// 画面を1枚ずつ写して、録画や静止画にする。時計ではなく刻みで進めるので、遅い機械でも同じ動画になる
//   node scripts/shoot.mjs <行き先のフォルダ> "<URLのクエリ>" [何刻みごと=2] [最大の秒=40] [幅=960] [高さ=540] [式（1枚目の前に動かす）]
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out, query, every = '2', most = '40', w = '960', h = '540', before] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', process.env.GL ? `--use-angle=${process.env.GL}` : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 600)); });
page.on('pageerror', (e) => console.log('例外', e.message));
await page.goto(`${process.env.BASE ?? 'http://127.0.0.1:4330'}/?manual&${query}`);
await page.waitForFunction(() => document.title === 'ready', undefined, { timeout: 240000 });
await page.evaluate(() => window.advance(1));
await page.waitForTimeout(+(process.env.WARM ?? 1500)); // スプラットの並べ替えが届くのを待つ
if (before) console.log('式', await page.evaluate(before));
const frames = Math.round((+most * 60) / +every), began = Date.now();
for (let i = 0; i < frames; i++) {
  const more = await page.evaluate((n) => window.advance(n), +every);
  await page.screenshot({ path: `${out}/${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 });
  if (!more) break;
}
fs.writeFileSync(`${out}/sound.wav`, Buffer.from(await page.evaluate(() => window.wav(window.perse.log, window.perse.time)), 'base64'));
fs.writeFileSync(`${out}/log.json`, JSON.stringify(await page.evaluate(() => window.perse.log)));
console.log('終わり', fs.readdirSync(out).length - 2, '枚', ((Date.now() - began) / 1000).toFixed(0), '秒');
await browser.close();
