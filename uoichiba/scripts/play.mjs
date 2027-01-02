/** 実ブラウザで、画面の操作だけで、季節を通す。一つだけなら SEASON=autumn か winter、夏から初競りまで続けてなら TO=42。初競りの結びは HATSU=ring か solo、back、pass。node scripts/play.mjs 1280 720 ／ 途中で閉じて続きから、買わない日、何でも買う日も通る。TO=2 で短く、TAG=札のファイル で途中の朝から、NAME で画の名、CAP=1 で必ず買う */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const W = Number(process.argv[2] ?? 1280), H = Number(process.argv[3] ?? 720), seed = process.env.SEED ?? '3', FALL = process.env.SEASON === 'autumn', COLD = process.env.SEASON === 'winter', HATSU = process.env.HATSU ?? 'ring', TO = Number(process.env.TO ?? (COLD ? 42 : FALL ? 28 : 14)), END = (d) => d === 14 || d === 28, NAME = process.env.NAME ?? '';
const dir = 'shots', base = process.env.BASE ?? 'http://127.0.0.1:4361/', Q = `?low&every=${process.env.EVERY ?? 10}&seed=${seed}`;
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: W < 600 }), bad = [];
let p; const once = new Set(), first = (k) => !once.has(k) && !!once.add(k);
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
    const q = e.getBoundingClientRect(), box = e.closest('.end,.sheet,.title'); if (q.height && q.height < 39) o.push(`低い釦 ${e.textContent} ${q.height}`);
    if (q.height && !box && (q.left < -1 || q.right > innerWidth + 1 || q.top < -1 || q.bottom > innerHeight + 1)) o.push(`外の釦 ${e.textContent}`); if (e.scrollWidth > e.clientWidth + 2) o.push(`字が切れる ${e.textContent}`);
  }
  const bs = [...document.querySelectorAll('button')].filter((e) => e.offsetParent && !e.closest('.end,.sheet')).map((e) => [e, e.getBoundingClientRect()]);
  for (let i = 0; i < bs.length; i++) for (let j = 0; j < i; j++) { const [x, a] = bs[i], [y, b] = bs[j]; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) o.push(`釦が重なる ${x.textContent}・${y.textContent}`); }
  for (const e of document.querySelectorAll('.bars3 span, .worth strong, .cap strong')) { const q = e.getBoundingClientRect(), c = e.closest('.notes,.end'); if (c && q.width && q.left + e.scrollWidth > c.getBoundingClientRect().right + 1) o.push(`札からはみ出す ${e.textContent}`); }
  for (const e of document.querySelectorAll('.notes *, .tale *, .stalls *, .rivals *')) if (parseFloat(getComputedStyle(e).fontSize) < 13) o.push(`小さい字 ${e.textContent.slice(0, 12)}`);
  const a = document.querySelector('aside')?.getBoundingClientRect(), f = document.querySelector('footer')?.getBoundingClientRect();
  if (a && f && a.bottom > f.top && true) o.push(`札と下の欄が重なる ${Math.round(a.bottom - f.top)}`); return o;
};
const shot = async (n) => { await get(() => window.__k?.stage.render()); await p.screenshot({ path: `${dir}/${NAME}${W}_${n}.png` }); for (const x of await get(look)) { console.log('見た目', n, x); bad.push(`${n}: ${x}`); } };
const click = (s) => p.click(s, { timeout: 20000 }), on = () => get(() => window.__k.act.shown);
const trace = async (pts, ms = 22) => { const q = pts.map(px); await p.mouse.move(...q[0]); await p.mouse.down(); for (const k of q.slice(1)) { await p.mouse.move(...k, { steps: 2 }); await wait(ms); } await wait(60); await p.mouse.up(); };

/** 途中で閉じて、続きから */
async function again(why) { const was = await get(() => JSON.stringify(window.__k.act.w)); await p.close(); await fresh(); ok(`${why}：「つづきから」が出る`, await p.isVisible('[data-go=resume]')); await shot(`r_${why}`); await click('[data-go=resume]'); await until(() => window.__k); ok(`${why}：同じ所から続く`, await get((s) => { const a = JSON.parse(s), n = window.__k.act.w; return a.day === n.day && a.cash === n.cash && a.at === n.at && a.items.length === n.items.length && (!a.lot || !n.lot || n.lot.price >= a.lot.price); }, was)); await wait(700); await shot(`r_${why}2`); }
/** target 番から先の魚に、cap 円まで手を上げる。null なら全部見送る */
async function bidding(target, cap, d) {
  for (let guard = 0; guard < 8; guard++) {
    await until(() => window.__k.act.shown !== 'bid' || (!window.__k.act.busy && !window.__k.act.w.lot.over)); if ((await on()) !== 'bid') return;
    const at = await get(() => window.__k.act.w.at), moved = `window.__k.act.shown !== 'bid' || window.__k.act.w.at !== ${at}`; if (first('bid')) { await wait(500); await shot(`${d}e_bid0`); }
    if (target === null || at < target || !(await p.isEnabled('[data-go=hand]'))) { await click('[data-go=skip]'); await until(moved); continue; }
    await click('[data-go=hand]'); const t = Date.now(); if ((d === 4 || d === 18 || d === 42) && first(`again${d}`)) { await until(() => window.__k.act.w.lot?.calls >= 4 || window.__k.act.busy); await again('競り'); if ((await on()) === 'bid' && !(await get(() => window.__k.act.w.lot?.over || window.__k.act.hand))) await click('[data-go=hand]').catch(() => {}); }
    await until(`window.__k.act.busy || window.__k.act.shown !== 'bid' || window.__k.act.w.at !== ${at} || window.__k.act.w.lot.price > ${cap}`, 90000);
    if ((await on()) === 'bid' && !(await get(() => window.__k.act.busy)) && (await get(() => window.__k.act.w.at)) === at) { if (first('over')) await shot(`${d}f_over`); if (await get(() => window.__k.act.hand)) await click('[data-go=hand]').catch(() => {}); } await until(moved, 90000); console.log(`  競り ${((Date.now() - t) / 1000).toFixed(0)}秒`);
  }
}
async function knife(d) {
  for (let m = 0; m < 2; m++) {
    await wait(500); if (await p.isVisible('[data-go=leave]')) { if (first('leave')) await shot(`${d}g_leave`); await click('[data-go=leave]'); ok('包丁を任せられる', true); }
    else if (first(`cut${m}`)) await shot(`${d}g_cut${m}`);
    for (let i = 0; i < 3 && (await on()) === 'cut' && !(await get(() => window.__k.act.w.phase === 'open')); i++) { await until(`window.__k.act.shown === 'cut' && !window.__k.act.busy && window.__k.act.w.haul[window.__k.act.w.cur].off.length === ${i} && window.__k.act.marks().length > 5`); await wait(450); await trace(await get(() => window.__k.act.marks())); if (i === 1 && d === 3) { await until(() => window.__k.act.w.haul[0].off.length === 2); await again('包丁'); } }
    await until(() => window.__k.act.shown === 'open' && window.__k.act.note === 'seen'); await wait(900); if (first(`open${m}`)) await shot(`${d}h_open${m}`); await click('[data-go=sell]'); await until(() => window.__k.act.shown !== 'open'); if ((await on()) !== 'cut') return;
  }
}
/** 骨切り。一定の拍で押す */
async function bones(d, sloppy) { await click('[data-go=bone]'); await wait(700); if (first('bone')) await shot(`${d}k_bone0`); await p.focus('[data-go=chop]'); for (let i = 0; i < 27 && (await get(() => window.__k.act.bones && window.__k.act.bones.u < 1)); i++) { await p.keyboard.press('Space'); await wait(sloppy ? 120 + (i % 4) * 260 : 290); if (i === 12 && first('bone1')) await shot(`${d}k_bone1`); } await p.waitForSelector('[data-go=bone-done]', { timeout: 20000 }); if (first('bone2')) await shot(`${d}k_bone2`); await click('[data-go=bone-done]'); await wait(300); }
/** 秋。人と話をする。譲る・組む・手を引いてもらうを、日ごとに試す */
async function pact(d) {
  for (const k of d % 3 === 0 ? ['pair', 'call', 'yield'] : d % 3 === 1 ? ['call', 'pair', 'yield'] : ['yield', 'call', 'pair']) { const q = `[data-pact=${k}]`; if (!(await p.isVisible(q)) || !(await p.isEnabled(q))) continue; await click(q); await wait(200); if (k !== 'call') { if (first('ask')) await shot(`${d}c_ask`); const n = await get(() => window.__k.act.w.fish.length); const f = (i) => `[data-pact-fish="${i}"]`; let i = k === 'pair' ? Math.min(d % 2, n - 1) : n - 1; if (!(await p.isEnabled(f(i)))) i = i ? i - 1 : 1; await click(f(i)); } await wait(700); if (first(k)) await shot(`${d}c_${k}`); ok(`${k}の話ができる`, (await get(() => window.__k.act.w.deal?.kind)) === k); return; }
}
/** 初競りの朝。人に頼み、噂を見る */
async function gather() {
  for (const r of ['old', 'sushi', 'rookie']) { await click(`[data-watch=${r}]`); await wait(500); const k = HATSU === 'ring' ? ['pair', 'call'] : HATSU === 'solo' ? ['call'] : HATSU === 'back' && r === 'sushi' ? ['back'] : []; for (const x of k) { const q = `[data-ask=${x}]`; if ((await p.isVisible(q)) && (await p.isEnabled(q))) { if (first('askday')) await shot('42c_ask'); await click(q); await wait(700); await shot(`42c_${x}`); break; } } }
}
async function guji(d) {
  await click('[data-go=guji]'); await wait(700); await shot(`${d}c_guji`); for (let i = 0; i < (d % 4) * 5 && (await p.isEnabled('[data-go=paper-more]')); i++) await click('[data-go=paper-more]'); if (await p.isEnabled('[data-go=tender]')) { await click('[data-go=tender]'); await wait(400); if (first(`papers${await get(() => window.__k.act.w.slips.at(-1).who === 'me')}`)) await shot(`${d}c_papers`); } else return; ok('紙が開く', await get(() => window.__k.act.w.slips.at(-1).day === window.__k.act.w.day));
}
async function selling(d) {
  await wait(1300); if (first(`sell${Math.min(d, 9)}`)) await shot(`${d}i_sell`); if (await p.isVisible('[data-go=bone]')) { if (await p.isVisible('[data-go=bone-more]')) await click('[data-go=bone-more]'); await bones(d, d % 2); await shot(`${d}i_sell_hamo`); } if (d === 9 || d === 19) await again('売り場');
  let kept = 0; for (let k = 0; k < 24 && (await on()) === 'sell' && !(await get(() => window.__k.act.w.phase === 'why')); k++) {
    await until(() => !window.__k.act.busy); if (await p.isVisible('[data-go=serve]')) { await shot(`${d}i_serve`); await click('[data-go=serve]'); ok('料亭へ届けた', true); await wait(900); continue; } if (await p.isVisible('[data-go=salt]') && k % 2 === 0) { if (first('salt')) await shot(`${d}i_guji`); await click('[data-go=salt]'); await wait(300); continue; } if (await p.isVisible('[data-go=shut]')) { await click('[data-go=shut]'); break; } if (!kept && (await p.isVisible('[data-go=keep]')) && (await p.isEnabled('[data-go=keep]'))) { kept++; await click('[data-go=keep]'); await wait(300); if (first('kept')) await shot(`${d}i_kept`); continue; }
    if (d > 4 && d % 2 && k > 2 && (await p.isVisible('[data-go=rest-sell]')) && (await p.isEnabled('[data-go=rest-sell]'))) { if (first('restsell')) await shot(`${d}i_rest`); await click('[data-go=rest-sell]'); await wait(900); if (await p.isVisible('[data-go=shut]')) await click('[data-go=shut]'); break; }
    if (d % 3 === 2 && (await p.isVisible('[data-go=hide]'))) { await click('[data-go=hide]'); if (first('hide')) await shot(`${d}i_hide`); } await click('[data-sell].best'); await wait(250);
  }
}
async function scout(d) {
  if (await p.isVisible('[data-go=hamo]')) { await click('[data-go=hamo]'); for (let i = 0; i < 2 && (await p.isEnabled('[data-go=hamo-more]')); i++) await click('[data-go=hamo-more]'); if (first('hamo')) await shot(`${d}c_hamo`); }
  if (d >= 2) { await click('[data-go=people]'); await wait(400); if (first('people')) await shot(`${d}c_people`); if (d > 14 && (await p.isEnabled('[data-watch=big]'))) { await click('[data-watch=big]'); await wait(300); if (first('big')) await shot(`${d}c_big`); } await click('[data-watch=old]'); await wait(d === 2 ? 2200 : 300); if (first('old')) await shot(`${d}c_old`); if (d !== 4) { await click('[data-watch=sushi]'); await wait(first('sushi') ? 1500 : 200); if (d === 2) await shot(`${d}c_sushi`); } if (d === 42) await gather(); else if (await p.isVisible('[data-ride]')) { await click('[data-go=people]'); await click('[data-go=people]'); await wait(500); if (first('ride')) await shot(`${d}c_ride`); const b = (await p.$$('[data-ride]:not([disabled])'))[0]; if (b) { await b.click(); await wait(300); ok('老舗の船に乗れる', await get(() => window.__k.act.w.deal?.ride === true)); } } else if (d > 17) await pact(d); }
  if (await p.isVisible('[data-go=guji]')) await guji(d);
  const n = await get(() => window.__k.act.w.fish.length), id = Math.min(d % 2, n - 1); await click(`[data-fish="${id}"]`); await wait(d < 3 ? 1300 : 300); if (first('near')) await shot(`${d}d_near`);
  for (const k of d === 1 ? ['tail', 'dig'] : ['dig', 'belly', 'tail']) if (await p.isEnabled(`[data-look=${k}]`)) { await click(`[data-look=${k}]`); await wait(d < 3 ? 1300 : 300); if (first(k)) await shot(`${d}d_${k}`); }
  if (await p.isVisible('[data-cap=up]')) await click('[data-cap=up]'); await shot(`${d}d_card`); if (first('book')) { await click('[data-go=book]'); await shot(`${d}d_book`); await click('[data-go=close]'); } return id;
}
async function evening(d, n) {
  await until(() => window.__k?.act.shown === 'shop'); await wait(900); await shot(`${d}m_eve`); if (!END(d)) { if (await p.isVisible('[data-go=repay]') && (await p.isEnabled('[data-go=repay]'))) await click('[data-go=repay]'); const S = ['sushi', 'kappo', 'shokudo', 'shidashi']; for (let i = 0; i < n; i++) await click(`[data-visit=${S[(d + i) % 4]}]`); ok(`${n}軒まで回れる`, !(await p.isEnabled(`[data-visit=${S[(d + n) % 4]}]`)));
    { const q = await p.$('[data-pledge]'); if (q) { if (first('pledge')) await shot(`${d}m_pledge`); await q.click(); await wait(300); ok('初競りの約束ができる', await get(() => window.__k.act.w.pledges.length > 0)); } }
    for (const u of ['cold', 'tank', 'helper', 'second']) if (await p.isEnabled(`[data-up=${u}]`)) { await click(`[data-up=${u}]`); await wait(700); await shot(`${d}m_${u}`); break; } } await click('[data-go=dawn]');
}
async function day(d) {
  await until(() => window.__k?.act.shown === 'order'); await wait(600); ok(`${d}日目が始まる`, (await get(() => window.__k.act.w.day)) === d); await shot(`${d}a_dawn`); for (const o of await p.$$('[data-order]')) if (d % 6) await o.click(); if (await p.isVisible('[data-feast]')) { await click('[data-feast]'); await shot(`${d}a_feast`); } if (await p.isVisible('[data-go=rest]')) { await click('[data-go=rest]'); await evening(d, 3); return; } await click('[data-go=market]'); await wait(500); if (d === 1 || d === 7) await shot(`${d}b_hall`);
  const before = await get(() => window.__k.act.w.past.length && window.__k.act.w.cash), id = await scout(d); void before; await click('[data-go=bid]'); await bidding(d === 42 ? (HATSU === 'ring' || HATSU === 'solo' ? 0 : null) : d % 6 === 0 ? null : d === 2 ? 0 : id, d === 42 || process.env.CAP || d % 5 === 2 ? 1e9 : 3600, d); if ((await on()) === 'cut') await knife(d); if ((await on()) === 'sell') await selling(d);
  await until(() => window.__k.act.shown === 'why'); await wait(400); await shot(`${d}j_why`); const r = await get(() => { const w = window.__k.act.w, l = w.past.at(-1), a = w.haul.map((h) => h.account), sum = a.every((x) => x.hoped + x.lines.reduce((p, k) => p + k.yen, 0) === x.real); return { yen: l.yen, real: l.result, main: a[0]?.verdict ?? '-', cash: w.cash, owed: w.owed, haul: a.length, sum }; }); console.log(`${d}日目`, JSON.stringify(r)); ok('内訳を足すと、儲けに合う', r.sum); if (first('tab') && r.haul > 1) { await click('[data-tab="1"]'); await shot(`${d}j_tab`); } if (first(`low${r.real < 0}`)) { await get(() => { document.querySelectorAll('details').forEach((x) => { x.open = true; }); document.querySelector('.end').scrollTo(0, 9999); }); await wait(100); await shot(`${d}j_why2`); } if (d === 42) console.log('結び', await p.getAttribute('[data-why]', 'data-close')); await click('[data-go=next]');
  if (d >= 7 && d < 42) await evening(d, 1);
}
const t0 = Date.now();
try {
  await fresh(); await wait(600); await shot('0_title'); let start = 1; if (process.env.TAG) { await click('[data-go=tag]'); await p.fill('#tag', readFileSync(process.env.TAG, 'utf8')); await click('[data-go=tag-open]'); await until(() => window.__k); start = await get(() => window.__k.act.w.day); } else if (COLD) { await click('[data-go=new-winter]'); start = 29; } else if (FALL) { await click('[data-go=new-autumn]'); start = 15; } else await click('[data-go=new]'); for (let d = start; d <= TO; d++) { await day(d); if (d === 14 && TO > 14) { await until(() => window.__k?.act.shown === 'end'); await shot('z_summer'); await click('[data-go=autumn]'); } if (d === 28 && TO > 28) { await until(() => window.__k?.act.shown === 'end'); await shot('z_autumn'); await click('[data-go=winter]'); } }
  if (TO === 42) { await until(() => window.__k?.act.shown === 'end'); await wait(500); await shot('z_winter'); ok('一年を終えた画面', (await p.textContent('.end')).includes('一年を終えて')); await p.reload(); await p.waitForSelector('[data-go=new]'); ok('終わった一年は、続きに出ない', !(await p.isVisible('[data-go=resume]'))); await click('[data-go=ending]'); await until(() => window.__k?.act.shown === 'end'); ok('一年の結びは、あとから見返せる', true); }
  if (TO === 28) { await until(() => window.__k?.act.shown === 'end'); await wait(500); await shot('z_autumn'); ok('秋を終えた画面', (await p.textContent('.end')).includes('秋の十四日を終えて')); await p.reload(); await p.waitForSelector('[data-go=new]'); ok('終わった秋は、続きに出ない', !(await p.isVisible('[data-go=resume]'))); await click('[data-go=ending]'); await until(() => window.__k?.act.shown === 'end'); ok('秋の結びは、あとから見返せる', true); }
  if (TO === 14) { await until(() => window.__k?.act.shown === 'end'); await wait(500); await shot('z_end'); ok('夏を終えた画面', (await p.textContent('.end')).includes('十四日を終えて')); await p.reload(); await p.waitForSelector('[data-go=new]'); ok('終わった夏は、続きに出ない', !(await p.isVisible('[data-go=resume]'))); await click('[data-go=ending]'); await until(() => window.__k?.act.shown === 'end'); ok('夏の結びは、あとから見返せる', true); await click('[data-go=menu]'); await click('[data-go=demo]'); for (let i = 1; i <= 3; i++) { await p.waitForSelector('[data-why]'); await wait(700); await shot(`y_demo${i}`); await click('[data-go=next]'); } await p.waitForSelector('[data-go=new]'); ok('見本を見ても、保存は変わらない', await p.isVisible('[data-go=ending]')); }
} catch (e) { bad.push(String(e).slice(0, 400)); await shot('error').catch(() => {}); }
console.log(`${Math.round((Date.now() - t0) / 1000)}秒`, bad.length ? `問題 ${bad.length}: ${[...new Set(bad)].slice(0, 30).join(' | ')}` : '問題なし');
await b.close(); process.exit(bad.length ? 1 : 0);
