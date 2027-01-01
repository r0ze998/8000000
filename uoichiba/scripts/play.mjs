/** 実ブラウザで、画面の操作だけで七日を通す。node scripts/play.mjs 1280 720 ／ 途中で閉じて続きから、買わない日、何でも買う日も通る。DAYS=2 で短く */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const W = Number(process.argv[2] ?? 1280), H = Number(process.argv[3] ?? 720), seed = process.env.SEED ?? '3', DAYS = Number(process.env.DAYS ?? 7);
const dir = 'shots', base = process.env.BASE ?? 'http://127.0.0.1:4361/', Q = `?low&every=${process.env.EVERY ?? 10}&seed=${seed}`;
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: W < 600 }), bad = [];
let p, reopened = false;
const fresh = async () => {
  p = await c.newPage(); p.on('pageerror', (e) => bad.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon|fonts|ERR_/.test(m.text())) bad.push(m.text()); });
  await p.goto(base + Q); await p.waitForSelector('[data-go=new]');
};
const wait = (ms) => p.waitForTimeout(ms), get = (f, a) => p.evaluate(f, a), until = (f, t = 60000) => p.waitForFunction(f, null, { timeout: t, polling: 150 });
const px = ([x, y]) => [((x + 1) / 2) * W, ((1 - y) / 2) * H], ok = (n, v) => { console.log(v ? 'ok  ' : 'NG  ', n); if (!v) bad.push(n); };
/** はみ出し・小さすぎる釦・画面の外の釦を、撮るたびに確かめる */
const look = () => {
  const o = []; if (document.documentElement.scrollWidth > innerWidth) o.push('横にはみ出す');
  for (const e of document.querySelectorAll('button')) {
    const q = e.getBoundingClientRect(), box = e.closest('.end,.sheet,.title'); if (q.height < 39) o.push(`低い釦 ${e.textContent} ${q.height}`);
    if (!box && (q.left < -1 || q.right > innerWidth + 1 || q.top < -1 || q.bottom > innerHeight + 1)) o.push(`外の釦 ${e.textContent}`); if (e.scrollWidth > e.clientWidth + 2) o.push(`字が切れる ${e.textContent}`);
  }
  const a = document.querySelector('aside')?.getBoundingClientRect(), f = document.querySelector('footer')?.getBoundingClientRect();
  if (a && f && a.bottom > f.top && a.right > innerWidth * 0.4) o.push(`札と下の欄が重なる ${Math.round(a.bottom - f.top)}`); return o;
};
const shot = async (n) => { await get(() => window.__k?.stage.render()); await p.screenshot({ path: `${dir}/${W}_${n}.png` }); for (const x of await get(look)) { console.log('見た目', n, x); bad.push(`${n}: ${x}`); } };
const click = (s) => p.click(s, { timeout: 20000 }), on = () => get(() => window.__k.act.shown), money = () => get(() => window.__k.act.w.cash);
const trace = async (pts, ms = 22) => { const q = pts.map(px); await p.mouse.move(...q[0]); await p.mouse.down(); for (const k of q.slice(1)) { await p.mouse.move(...k, { steps: 2 }); await wait(ms); } await wait(60); await p.mouse.up(); };

async function reopen() {
  reopened = true; await until(() => window.__k.act.w.lot?.calls >= 4 || window.__k.act.busy); const was = await get(() => JSON.stringify(window.__k.act.w));
  await p.close(); await fresh(); ok('閉じても「つづきから」が出る', await p.isVisible('[data-go=resume]')); await shot('4r_title'); await click('[data-go=resume]'); await until(() => window.__k);
  ok('競りの途中から、同じ値で続く', await get((s) => { const a = JSON.parse(s), n = window.__k.act.w; return a.day === n.day && a.at === n.at && n.lot.price >= a.lot.price && n.cash === a.cash; }, was));
  if (!(await get(() => window.__k.act.w.lot?.over))) await click('[data-go=hand]').catch(() => {});
}
/** target 番から先の魚に、cap 円まで手を上げる。null なら全部見送る */
async function bidding(target, cap, d) {
  for (let guard = 0; guard < 6; guard++) {
    await until(() => window.__k.act.shown !== 'bid' || (!window.__k.act.busy && !window.__k.act.w.lot.over)); if ((await on()) !== 'bid') return;
    const at = await get(() => window.__k.act.w.at), moved = `window.__k.act.shown !== 'bid' || window.__k.act.w.at !== ${at}`;
    if (target === null || at < target) { await click('[data-go=skip]'); await until(moved); continue; }
    await click('[data-go=hand]'); if (d === 1) { await wait(900); await shot('1e_bid'); } if (d === 4 && !reopened) await reopen();
    await until(`window.__k.act.busy || window.__k.act.shown !== 'bid' || window.__k.act.w.lot.price > ${cap}`, 90000);
    if (!(await get(() => window.__k.act.busy)) && (await on()) === 'bid') { await shot(`${d}f_over`); await click('[data-go=hand]').catch(() => {}); }
    await until(moved, 90000);
  }
}
async function knife(d) {
  await wait(700); await shot(`${d}g_cut`);
  for (let i = 0; i < 3; i++) {
    await until(`window.__k.act.shown === 'cut' && !window.__k.act.busy && window.__k.act.w.off.length === ${i} && window.__k.act.marks().length > 5`); await wait(500); await trace(await get(() => window.__k.act.marks()));
    if (i === 1 && d === 3) { await until(() => window.__k.act.w.off.length === 2); await p.close(); await fresh(); await click('[data-go=resume]'); await until(() => window.__k); ok('包丁の途中から続く', await get(() => window.__k.act.w.off.length === 2 && window.__k.act.shown === 'cut')); await wait(500); await shot('3g_resume'); }
  }
  await until(() => window.__k.act.shown === 'open' && window.__k.act.note === 'seen'); await wait(1300); await shot(`${d}h_open`);
}
async function selling(d) {
  await click('[data-go=sell]'); await wait(1900); if (d >= 5 && (await p.isVisible('[data-go=hide]'))) await click('[data-go=hide]'); await shot(`${d}i_sell`);
  for (let k = 0; k < 4; k++) {
    await until(() => !window.__k.act.busy);
    const s = await get(() => { let best = null, y = -1; for (const e of document.querySelectorAll('[data-sell]')) if (!e.disabled) { const v = parseFloat(e.querySelector('small').textContent); if (v > y) { y = v; best = e.dataset.sell; } } return best; });
    await click(`[data-sell="${s}"]`); await wait(350);
  }
}
async function scout(d) {
  if (d >= 2) {
    await click('[data-go=people]'); await wait(500); if (d === 2) await shot('2c_people'); await click('[data-watch=old]'); await wait(d === 2 ? 2600 : 600); if (d === 2) await shot('2c_watch');
    if (d !== 4) { await click('[data-talk=sushi]'); await wait(1500); if (d === 2) await shot('2c_talk'); }
  }
  const n = await get(() => window.__k.act.w.fish.length), id = d === 5 ? 1 : Math.min(d % 2, n - 1); await click(`[data-fish="${id}"]`); await wait(d === 1 ? 1500 : 500); if (d === 1) await shot('1c_near');
  for (const k of d === 1 ? ['tail', 'dig'] : ['dig', 'belly', 'tail']) if (await p.isEnabled(`[data-look=${k}]`)) { await click(`[data-look=${k}]`); await wait(d < 3 ? 1500 : 500); if (d < 3) await shot(`${d}d_${k}`); }
  await click('[data-cap=up]'); await shot(`${d}d_card`); if (d === 2) { await click('[data-go=book]'); await shot('2d_book'); await click('[data-go=close]'); } return id;
}
async function day(d) {
  await until(() => window.__k); await wait(900); ok(`${d}日目が始まる`, (await get(() => window.__k.act.w.day)) === d); await shot(`${d}a_dawn`);
  const news = await get(() => window.__k.act.w.news.map((n) => n.kind).join()); if (news) console.log('便り', news);
  for (const o of await p.$$('[data-order]')) if (d !== 6) await o.click();
  await click('[data-go=market]'); await wait(700); if (d <= 2 || d === 7) await shot(`${d}b_hall`);
  const id = await scout(d), before = await money(); await click('[data-go=bid]'); await bidding(d === 6 ? null : d === 2 ? 0 : id, d === 2 || d === 5 || d === 7 ? 1e9 : 3600, d);
  if ((await on()) === 'cut') { await knife(d); await selling(d); }
  await until(() => window.__k.act.shown === 'why'); await wait(500); await shot(`${d}j_why`); if (W < 600 || d === 2) { await get(() => document.querySelector('.end').scrollTo(0, 9999)); await shot(`${d}j_why2`); }
  const r = await get(() => { const w = window.__k.act.w, l = w.past.at(-1); return { yen: l.yen, bought: l.bought, main: l.account?.main ?? '-', cash: w.cash }; });
  console.log(`${d}日目`, JSON.stringify(r)); ok('手元の金が、もうけの分だけ動く', r.cash - before === r.yen); await click('[data-go=next]'); await wait(300);
}
const t0 = Date.now();
try {
  await fresh(); await wait(800); await shot('0_title'); await click('[data-go=new]'); for (let d = 1; d <= DAYS; d++) await day(d);
  if (DAYS === 7) {
    await until(() => window.__k?.act.shown === 'end'); await wait(600); await shot('8_end'); ok('七日を終えた画面', (await p.textContent('.end')).includes('七日を終えて'));
    await p.reload(); await p.waitForSelector('[data-go=new]'); ok('終わった週は、続きに出ない', !(await p.isVisible('[data-go=resume]')));
  }
} catch (e) { bad.push(String(e).slice(0, 400)); await shot('error').catch(() => {}); }
console.log(`${Math.round((Date.now() - t0) / 1000)}秒`, bad.length ? `問題 ${bad.length}: ${[...new Set(bad)].join(' | ')}` : '問題なし');
await b.close(); process.exit(bad.length ? 1 : 0);
