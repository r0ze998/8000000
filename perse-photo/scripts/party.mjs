// 離れて遊ぶ通しの確認。手もとに仲介サーバーを立て、3人ぶんのブラウザで、画面の操作だけで遊ぶ
//   node scripts/party.mjs <画像の出力先> [play|leave] [URL=http://127.0.0.1:4331/] [場所=whitebox]
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { PeerServer } from 'peer';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out, part = 'play', base = 'http://127.0.0.1:4331/', place = 'whitebox'] = process.argv.slice(2), url = `${base}?place=${place}&round=9&w=192&h=108&broker=ws://127.0.0.1:${part === 'play' ? 9123 : 9125}/peerjs`;
fs.mkdirSync(out, { recursive: true });
const broker = PeerServer({ port: part === 'play' ? 9123 : 9125, host: '127.0.0.1', path: '/' });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
const errors = [], born = Date.now(), ok = (what, v) => console.log(v ? '○' : '×', `${Math.round((Date.now() - born) / 1000)}秒`, what, v === true ? '' : v);
const open = async (name, w, h) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, permissions: ['microphone'] }), p = await c.newPage();
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`)); p.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  await p.goto(url); await p.waitForSelector('[data-do=party]', { timeout: 60000 }); return p;
};
const snap = (p, n) => p.screenshot({ path: `${out}/${n}.png` });
const end = setTimeout(() => { console.log('時間切れ'); process.exit(1); }, 110000);
const [host, one, two] = await Promise.all([open('主', 960, 540), open('客1', 960, 540), open('客2', 480, 270)]);
await snap(host, '1-title');
await host.click('[data-do=party]'); await host.fill('[name=name]', 'はな'); await snap(host, '2-door'); await host.click('[data-do=host]');
await host.waitForSelector('.code b'); const code = (await host.textContent('.code b')).trim(); ok('部屋番号', code);
if (part === 'play') {
  await one.click('[data-do=party]'); await one.fill('[name=name]', '<b>x</b>'); await one.fill('[name=code]', 'zzzz'); await one.click('[data-do=join]');
  await one.waitForSelector('.oops', { timeout: 20000 }); ok('ない番号', await one.textContent('.oops')); await snap(one, '3-missing');
}
const enter = async (p, n) => { if (!await p.$('[name=code]')) await p.click('[data-do=party]'); await p.fill('[name=name]', n); await p.fill('[name=code]', code.toLowerCase()); await p.click('[data-do=join]'); await p.waitForSelector('.seats', { timeout: 20000 }); };
await enter(one, '<b>そら</b>'); await enter(two, 'うみ');
await host.waitForFunction(() => document.querySelectorAll('.seats .here').length === 3); ok('3人そろう', true);
if (part === 'play') {
await two.click('[data-do=mic]'); // 3人目は切っておく
for (const p of [host, one]) await p.waitForSelector('.micro[aria-pressed=true]');
await two.waitForFunction(() => window.voice()?.level.ki > 0.05 && window.voice().level.aka > 0.05, null, { timeout: 15000 }).then(() => ok('3人目に、2人の声が届く', true), () => ok('3人目に、2人の声が届く', false));
await snap(one, '4-lobby');
}
await host.click('[data-do=start]');
await two.waitForFunction(() => window.perse.duel, null, { timeout: 15000 }); await host.waitForTimeout(500); await snap(one, '5-count');
for (const p of [host, one, two]) if (await p.evaluate(() => document.querySelector('.menu').dataset.screen === 'pause')) await p.click('[data-do=resume]');
await host.waitForFunction(() => window.perse.now.tick > 30, null, { timeout: 20000 });
if (part === 'play') {
// 客1が主を狙って撮る
const made = await one.evaluate(async () => {
  const g = window.perse, c = g.controls, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  c.setAim(true); await wait(600);
  for (let i = 0; i < 40; i++) {
    const a = g.now.people.aka, t = Object.values(g.now.people).filter((p) => p.id !== 'aka' && !p.heldBy && p.scale > 0.6 && g.world.clear(a.eye, { ...p.at, y: p.at.y + 1 })).sort((x, y) => Math.hypot(x.at.x - a.at.x, x.at.z - a.at.z) - Math.hypot(y.at.x - a.at.x, y.at.z - a.at.z))[0];
    if (!t) { c.yaw += 0.3; await wait(100); continue; }
    const d = { x: t.at.x - a.eye.x, y: t.at.y - a.eye.y, z: t.at.z - a.eye.z };
    c.yaw = Math.atan2(-d.x, -d.z); c.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)) + Math.atan2(0.25, 0.64);
    for (let k = 0; k < 12 && !g.lock; k++) { c.pitch -= 0.015; await wait(60); }
    if (g.lock) { window.locked = g.lock; g.press('shoot'); await wait(900); if (g.duel.score.aka) return g.duel.score.aka; } else await wait(60);
  }
  return 0;
});
ok('客が撮って点が入る', made); await snap(one, '6-shot'); await snap(host, '7-host');
const same = async () => JSON.stringify(await Promise.all([host, one, two].map((p) => p.evaluate(() => JSON.stringify(window.perse.duel.score)))));
ok('途中の点', await same());
await Promise.all([host, one, two].map((p) => p.waitForSelector('.result', { timeout: 40000 }))); const s = JSON.parse(await same());
ok('3人とも同じ結果', s[0] === s[1] && s[1] === s[2]); console.log('  ', s[0]);
await one.waitForTimeout(600); await snap(one, '8-result');
await host.click('.again'); await one.waitForSelector('.result', { state: 'detached', timeout: 15000 }); ok('主の「もう1回」で全員が始まる', true);
} else {
await two.close(); await host.waitForFunction(() => !window.party().seat('midori').human, null, { timeout: 15000 }); ok('抜けた席に友達役が入る', true);
await host.close(); await one.waitForSelector('.oops', { timeout: 20000 }).then(async () => ok('主が抜けた', await one.textContent('.oops')), () => ok('主が抜けた', false));
}
console.log(errors.length ? `エラー ${[...new Set(errors)].join('\n')}` : 'エラーなし');
clearTimeout(end); await b.close(); broker.close?.(); process.exit(0);
