// gpu.json に書いた計測と録画を、順番にこなす。結果は gpu-out/ に置く
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const todo = JSON.parse(fs.readFileSync('scripts/gpu.json', 'utf8')), GL = process.env.GL ?? 'metal', BASE = process.env.BASE ?? 'http://127.0.0.1:4331';
fs.mkdirSync('gpu-out', { recursive: true });
const results = [];
for (const b of todo.bench) {
  const browser = await chromium.launch({ channel: 'chromium', args: ['--use-gl=angle', `--use-angle=${GL}`, '--ignore-gpu-blocklist', '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
  const page = await browser.newPage({ viewport: { width: b.w, height: b.h }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log('例外', e.message));
  await page.goto(`${BASE}/?bench&${b.query}`);
  const ok = await page.waitForFunction(() => document.title === 'done', undefined, { timeout: 200000 }).then(() => true, () => false);
  const text = await page.evaluate(() => document.querySelector('.stat')?.textContent ?? '');
  results.push({ ...b, ok, text });
  console.log(b.query, b.w, b.h, ok, text);
  await page.screenshot({ path: `gpu-out/bench${results.length}.png` });
  await browser.close();
}
fs.writeFileSync('gpu-out/bench.json', JSON.stringify(results, null, 1));
await Promise.all(todo.record.map(async (r) => {
  execFileSync('node', ['scripts/shoot.mjs', `gpu-out/${r.name}`, r.query, String(r.every), String(r.seconds), String(r.w), String(r.h)], { stdio: 'inherit', env: { ...process.env, GL, BASE } });
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(60 / r.every), '-i', `gpu-out/${r.name}/%05d.jpg`, '-i', `gpu-out/${r.name}/sound.wav`, '-shortest', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', `gpu-out/${r.name}.mp4`], { stdio: 'inherit' });
  fs.renameSync(`gpu-out/${r.name}/log.json`, `gpu-out/${r.name}.json`);
  fs.rmSync(`gpu-out/${r.name}`, { recursive: true });
}));
