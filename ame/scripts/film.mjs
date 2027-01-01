/** 動画を一こまずつ撮って、投稿用の mp4 にする。node scripts/film.mjs a 1080 1350 [fps] [始め] [終わり] */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright'), [name = 'a', w = '1280', h = '720', fps = '30', from = '0', to = ''] = process.argv.slice(2), F = Number(fps), dir = `film-out/${name}_${w}_${from}`;
rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: Number(w), height: Number(h) } }); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 300)); });
await p.goto(`${process.env.BASE ?? 'http://127.0.0.1:4340/'}?film=${name}`); await p.waitForFunction(() => window.__film, null, { timeout: 90000 }); const sec = await p.evaluate(() => window.__film.sec), end = Math.round((to ? Number(to) : sec) * F), skip = Number(process.env.EVERY ?? 1); let k = 0;
for (let i = 0; i < end; i++) { const shot = i >= Number(from) * F && i % skip === 0, d = await p.evaluate(([f, s]) => { const m = window.__film; m.step(1 / f / 2); m.step(1 / f / 2); if (!s) return null; m.g.render(); return m.g.canvas.toDataURL('image/jpeg', 0.95); }, [F, shot]); if (d) writeFileSync(`${dir}/${String(k++).padStart(4, '0')}.jpg`, Buffer.from(d.slice(23), 'base64')); }
await b.close(); console.log(dir, k); if (!process.env.STILLS) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(F), '-i', `${dir}/%04d.jpg`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'slow', '-movflags', '+faststart', `film-out/${name}_${w}x${h}${from === '0' ? '' : `_${from}`}.mp4`]);
