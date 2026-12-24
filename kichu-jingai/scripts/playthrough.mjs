/**
 * 実ブラウザでの通しプレイ検証。手元の Chrome をヘッドレスで起動し、実際のクリックとキー入力だけで 1 事件を遊ぶ。
 *   npm run play              序章・1幕・2幕・3幕の捜査・3幕の論戦・告発・敗北とやり直し、の7区間を並列で検証（約1分半）
 *   npm run play -- --full    題字から結末まで切れ目なく1本で遊ぶ（約3分）
 *   共通: [--url http://localhost:5188] [--seed 3] [--policy expose|deal|mix] [--out 保存先] [--part story|1|2|3|3d|end|lose]
 * 区間実行では、前の幕までをエンジンで進めた状態から始める。
 * どの札が正しいかの判定にだけ、開発時に window.__kichu へ公開される状態を使う。
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const arg = (k, d) => { const i = process.argv.lastIndexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const has = (k) => process.argv.includes(`--${k}`);
const URL_ = arg('url', 'http://localhost:5188');
const SEED = arg('seed', '3');
const POLICY = arg('policy', 'mix');
const OUT = arg('out', join(tmpdir(), 'kichu-shots'));
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
mkdirSync(OUT, { recursive: true });
const PART = arg('part', has('full') ? 'full' : null);
if (!PART) {
  const codes = await Promise.all(['story', '1', '2', '3', '3d', 'end', 'lose'].map((p) => new Promise((done) => {
    const c = spawn(process.execPath, [...process.execArgv, process.argv[1], ...process.argv.slice(2), '--part', p, '--out', join(OUT, p)], { stdio: 'inherit' });
    c.on('exit', (x) => done(x ?? 1));
  })));
  console.log(codes.every((c) => c === 0) ? '全区間 成功' : '失敗した区間あり');
  process.exit(codes.every((c) => c === 0) ? 0 : 1);
}
const FIRST = { 1: 0, 2: 1, 3: 2, '3d': 2, end: 3, lose: 0 }[PART] ?? 0;
const LAST = { 1: 0, 2: 1, 3: 2, '3d': 2, lose: 0 }[PART] ?? 2;
const FAIL = PART === 'end' || PART === 'lose';
const profile = mkdtempSync(join(tmpdir(), 'kichu-chrome-'));
const proc = spawn(CHROME, [...(has('head') ? [] : ['--headless=new']), '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--mute-audio', '--window-size=1600,900', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const endpoint = await new Promise((res, rej) => {
  let b = '';
  proc.stderr.on('data', (d) => { b += d; const m = /DevTools listening on (ws:\/\/\S+)/.exec(b); if (m) res(m[1]); });
  setTimeout(() => rej(new Error('Chrome が起動しません')), 15000);
});
const port = new URL(endpoint).port;
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => { ws.onopen = r; });
let id = 0;
const wait = new Map();
const errors = [];
const external = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
  if (m.method === 'Network.requestWillBeSent' && !/^(data|blob|about):/.test(m.params.request.url) && !m.params.request.url.startsWith(URL_)) external.push(m.params.request.url);
};
const cdp = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => {
  const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result.exceptionDetails) throw new Error(`${expression}\n${r.result.exceptionDetails.exception?.description}`);
  return r.result.result.value;
};
let shotNo = 0;
const shot = async (name) => {
  const r = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
  writeFileSync(join(OUT, `${String(++shotNo).padStart(2, '0')}-${name}.jpg`), Buffer.from(r.result.data, 'base64'));
};
const closeBanner = async () => { if (await ev(`!!document.querySelector('.banner')`)) await key('Enter'); }; // 自動で閉じた後に押すと次の画面を飛ばしてしまう
const until = async (expr, ms = 15000, what = expr) => {
  const t = Date.now();
  while (Date.now() - t < ms) { if (await ev(`!!(${expr})`)) return; await sleep(40); }
  await shot('TIMEOUT');
  throw new Error(`待機切れ: ${what}`);
};
const KEY = { ' ': ['Space', 32], Enter: ['Enter', 13], Tab: ['Tab', 9], Escape: ['Escape', 27], Shift: ['ShiftLeft', 16], f: ['KeyF', 70] };
const key = async (k, hold = 0) => {
  const [code, vk] = KEY[k] ?? [`Digit${k}`, 48 + Number(k)];
  const text = k === 'Enter' ? '\r' : k.length === 1 ? k : undefined;
  await cdp('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk, text });
  if (hold) await sleep(hold);
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
};
/** 要素の中心を実際にクリックする。別の要素に覆われていれば失敗にする */
const click = async (sel, n = 0) => {
  const p = await ev(`(()=>{const e=document.querySelectorAll(${JSON.stringify(sel)})[${n}];if(!e)return null;const r=e.getClientRects()[0];const x=r.x+r.width/2,y=r.y+Math.min(r.height/2,60);const t=document.elementFromPoint(x,y);return{x,y,ok:e===t||e.contains(t),top:t?.className}})()`);
  if (!p) throw new Error(`要素がない: ${sel}`);
  if (!p.ok) { await shot('COVERED'); throw new Error(`${sel} が ${p.top} に覆われている`); }
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 });
  await sleep(60);
};
const fps = (ms = 1500) => ev(`new Promise(r=>{let n=0,w=0,l=performance.now();const s=l;const f=(t)=>{n++;w=Math.max(w,t-l);l=t;t-s<${ms}?requestAnimationFrame(f):r({fps:Math.round(n/${ms / 1000}),worst:Math.round(w)})};requestAnimationFrame(f)})`);
const talk = async (stop) => {
  for (let i = 0; i < 60; i++) {
    if (await ev(`!!(${stop})`)) return;
    if (await ev(`!!document.querySelector('.dialogue')`)) await key('Enter');
    await sleep(70);
  }
  await shot('STUCK'); throw new Error(`会話が進まない: ${stop}`);
};
const G = 'window.__kichu.g';
const perf = {};
const t0 = Date.now();

async function main() {
  for (const d of ['Page', 'Runtime', 'Network']) await cdp(`${d}.enable`);
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  const b0 = Date.now();
  await cdp('Page.navigate', { url: `${URL_}/?seed=${SEED}` });
  await until(`document.querySelector('.title')`, 20000, '題字');
  perf.boot = `${Date.now() - b0}ms`;
  await sleep(1400); await shot('title'); perf.title = await fps();
  await click('.title .btn.red');
  await until(`document.querySelector('.prologue')`);
  if (PART === 'story') {
    // 序章を一行も飛ばさず、本物のキーとクリックだけで通す
    let beats = 0, last = '', stuck = 0; const seen = new Set();
    while (!(await ev(`!!document.querySelector('.brief')`))) {
      const s = await ev(`(()=>{const q=(x)=>document.querySelector(x);const t=q('.cap p,.shade p,.talkbox p');return{k:q('.cut')?'cut':q('.sins')?'sins':q('.dialogue')?'wrong':q('.peel')?'peel':q('.uproar')?'uproar':q('.letter')?'letter':q('.when')?'when':q('.namecard')?'card':q('.shade')?'shade':q('.cap')?'cap':q('.tv')?'tv':q('.talkbox')?'say':'still',t:t?.textContent??q('.when b,.letter')?.textContent??''}})()`);
      const sig = s.k + s.t;
      if (sig !== last) {
        beats++; stuck = 0; last = sig; await ev(`Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity&&a.effect.target.closest('.namecard,.letter,.sins,.peel,.talkbox')).map(a=>a.finished.catch(()=>0))).then(()=>1)`); // 登場の動きが止まってから測る
        const over = await ev(`[...document.querySelectorAll('.cap p,.shade p,.talkbox p,.letter p,.namecard b,.namecard em,.envelope span,.claim span,.when b')].filter(e=>{const r=e.getBoundingClientRect();const b=e.closest('.talkbox,.envelope,.claim,.letter>div')?.getBoundingClientRect()??{left:0,right:1600,top:0,bottom:900};return r.left<b.left-1||r.right>b.right+1||r.top<b.top-1||r.bottom>b.bottom+1||(e.matches('.envelope span,.claim span')&&(e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+12))}).map(e=>{const r=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect();return e.textContent+JSON.stringify([r.x,r.y,r.right,r.bottom,p.x,p.y,p.right,p.bottom,e.scrollWidth,e.clientWidth,e.scrollHeight,e.clientHeight].map(Math.round))})`);
        if (over.length) throw new Error(`文字がはみ出す: ${over.join(' / ')}`);
        const n = s.k + (s.k === 'cap' || s.k === 'letter' || s.k === 'when' || s.k === 'shade' ? s.t.slice(0, 6) : '');
        if (s.k !== 'still' && s.k !== 'cut' && (!seen.has(n) || s.k === 'card')) { seen.add(n); if (s.k !== 'when') await key('Enter'); await sleep(s.k === 'letter' ? 2000 : 900); await shot(`story-${s.k}`); }
        else if (s.k === 'cut') { await sleep(1500); await shot('story-cut'); }
      } else if (++stuck > 60) { await shot('STUCK'); throw new Error(`序章が止まる: ${sig}`); }
      if (s.k === 'sins') { await click('.envelope', 1); await until(`!document.querySelector('.sins')`); }
      else if (s.k === 'peel') { if (await ev(`!!document.querySelector('.claim.hint')`)) await key('3'); else await click('.claim', 0); await sleep(250); }
      else await key('Enter');
      await sleep(70);
    }
    perf.story = `${beats}場面`; await sleep(900); await shot('brief'); await click('.brief .btn'); await until(`document.querySelector('.inv .banner')`);
    return { beats };
  }
  if (PART === 'end') { // 自分の罪を書くところまで進め、結末に載ることを確かめる
    for (let n = 0; !(await ev(`!!document.querySelector('.sins')`)); n++) { if (n > 200) throw new Error('罪を書く場面に着かない'); await key('Enter'); await sleep(110); }
    await key('1'); await until(`!document.querySelector('.sins')`);
  }
  await sleep(600); await click('.skip'); await until(`document.querySelector('.brief')`); await sleep(300); await click('.brief .btn');
  let decisions = 0;
  if (FIRST > 0) await ev(`(async()=>{const E=await import('/src/engine/index.ts');let g=${G},n=0;for(let a=0;a<${FIRST};a++){for(const s of [...g.case.acts[a].spots].sort((x,y)=>(y.kind==='key')-(x.kind==='key')))g=E.search(g,s.id).state;g=E.startDebate(g).state;while(E.liesLeft(g)>0){const h=g.case.rounds[a].hand;const x=E.liveStatements(g).flatMap(s=>h.filter(i=>E.contradicts(g.case.cards[i].fact,s.claim)).map(i=>[s.id,i]))[0];g=E.strike(g,x[0],x[1],true).state;if(g.pending)g=E.resolveSecret(g,'${POLICY}'==='mix'?(n++%2?'deal':'expose'):'${POLICY}')}g=E.endDebate(g)}window.__kichu.setG(g)})()`);
  for (let act = FIRST; act <= LAST; act++) {
    if (PART === 'lose' || PART === '3d') await ev(`import('/src/engine/index.ts').then(E=>{window.__kichu.setG(E.startDebate(${G}).state)})`);
    else {
    await until(`document.querySelector('.inv .banner')`); await closeBanner();
    await until(`!document.querySelector('.banner')`); await sleep(300);
    await shot(`act${act + 1}-room`);
    if (act === 0) perf.room = await fps(800);
    await click('.stand'); await sleep(900); await shot(`act${act + 1}-talk`); await talk(`!document.querySelector('.dialogue')`);
    for (let tab = 0; tab < await ev(`document.querySelectorAll('.map .tab').length`); tab++) {
      await click('.map .tab', tab); await sleep(120);
      if (act !== 1) await shot(`act${act + 1}-room${tab}`);
      while (await ev(`!!document.querySelector('.spot.key:not(.done)')`)) {
        await click('.spot.key:not(.done)'); await until(`document.querySelector('.found')`); await sleep(450);
        if (tab === 0) await shot(`act${act + 1}-card`);
        await key('Enter'); await until(`!document.querySelector('.found')`);
      }
    }
    while (await ev(`${G}.ap>0`)) {
      for (let tab = 0; tab < await ev(`document.querySelectorAll('.map .tab').length`); tab++) {
        await click('.map .tab', tab);
        if (await ev(`${G}.ap>0&&!!document.querySelector('.spot:not(.done)')`)) { await click('.spot:not(.done)'); await sleep(300); await key('Enter'); await until(`!document.querySelector('.found')`); }
      }
    }
    if (act === 1) { await key('Tab'); await until(`document.querySelector('.book')`); await sleep(200); await shot('book-people'); await click('.book .tb', 1); await shot('book-cards'); await click('.book .tb', 2); await shot('book-rules'); await key('Escape'); await until(`!document.querySelector('.book')`); }
    await click('.map .btn');
    if (await ev(`!!document.querySelector('.panel .btn')`)) await click('.panel .btn');
    }
    await until(`document.querySelector('.debate .banner')`); await sleep(700); await shot(`debate${act + 1}-banner`); await closeBanner();
    if (PART === '3') { await until(`document.querySelector('.hand')`); return ev(`({phase:${G}.phase,ap:${G}.ap,found:${G}.found.length})`); }
    if (act === 0) { await until(`document.querySelector('.tut')`); await sleep(200); await shot('tutorial'); await key('Enter'); }
    await until(`document.querySelector('.hand')`);
    if (act === 0) { perf.debate = await fps(3000); await key('f'); await sleep(200); await shot('press'); }
    if (PART === 'lose') {
      // 真実の発言に札を叩き続けて負け、やり直す
      for (let n = 0; await ev(`${G}.phase==='debate'`); n++) {
        if (n > 40) throw new Error('負けられない');
        await until(`document.querySelector('.point:not(.hide)')`, 20000);
        const [text, bad] = await ev(`(async()=>{const E=await import('/src/engine/index.ts');const g=${G};const t=document.querySelector('.say .txt').textContent;const s=E.liveStatements(g).find(s=>s.text.replace(/\\[\\[|\\]\\]/g,'')===t);const h=g.case.rounds[g.act].hand;return[t,h.findIndex(i=>!E.contradicts(g.case.cards[i].fact,s.claim))+1]})()`);
        if (text) { await key(String(bad)); await key(' '); await sleep(300); if (n === 0) await shot('miss'); await sleep(900); }
      }
      await until(`document.querySelector('.lost')`); await sleep(500); await shot('lost');
      await click('.lost .btn.red'); await until(`document.querySelector('.debate .banner')`); await closeBanner();
      await sleep(300); if (await ev(`!!document.querySelector('.tut')`)) await key('Enter');
      if (await ev(`${G}.beads`) < 4) throw new Error('やり直しで数珠が戻らない');
      return { lost: true, retried: true };
    }
    let cuts = 0;
    while (await ev(`${G}.phase==='debate'`)) {
      const st = await ev(`(async()=>{const E=await import('/src/engine/index.ts');const g=${G};if(g.phase!=='debate')return{over:1};if(E.liesLeft(g)===0)return{done:1};const x=document.querySelector('.say .txt');const p=document.querySelector('.point.dark');if(!x||!p)return{};const t=x.textContent;const s=E.liveStatements(g).find(s=>s.text.replace(/\\[\\[|\\]\\]/g,'')===t);if(!s)return{};const h=g.case.rounds[g.act].hand;return{card:h.findIndex(i=>E.contradicts(g.case.cards[i].fact,s.claim))+1}})()`);
      if (st.done) { await talk(`${G}.phase!=='debate'`); break; }
      if (st.card) {
        await key(String(st.card));
        if (cuts === 0) await shot(`debate${act + 1}-say`);
        // クリックとキーの両方を使う
        if (cuts % 2) await click('.point.dark'); else await key(' ');
        await until(`document.querySelector('.cut')`, 1500, '剥がし');
        const slip = act * 10 + cuts;
        if (cuts === 0 || (act === 2 && cuts === 2)) { await sleep(430); await shot(`cut${slip}-a`); await sleep(1150); await shot(`cut${slip}-b`); if (act === 0) perf.cut = await fps(500); }
        else { await sleep(1350); await key('Enter'); }
        await until(`!document.querySelector('.cut')`, 5000); await sleep(500); await shot(`confess${slip}`);
        await talk(`document.querySelector('.choice')||document.querySelector('.hand')||${G}.phase!=='debate'`);
        if (await ev(`!!document.querySelector('.choice')`)) {
          await sleep(150); if (decisions < 2 || cuts === 0) await shot(`choice${slip}`);
          const c = POLICY === 'mix' ? (decisions % 2 ? 'deal' : 'expose') : POLICY; decisions++;
          await click(c === 'expose' ? '.half.ex' : '.half.de');
          await talk(`document.querySelector('.hand')||${G}.phase!=='debate'||(document.querySelector('.talkbox p')?.textContent.includes(['三つの嘘が','ひとつだけ、','嘘はすべて'][${act}]))`);
        }
        cuts++;
      } else await sleep(60);
    }
  }
  if (LAST < 2 || PART === '3d') { await until(`${G}.act===${LAST + 1}||${G}.phase==='accuse'`); return ev(`({act:${G}.act,phase:${G}.phase,self:${G}.self,misses:${G}.misses})`); }
  await until(`document.querySelector('.acc .banner')`); await closeBanner(); await until(`document.querySelector('.line7')`); await sleep(700); await shot('accuse');
  if (FAIL) {
    const wrong = await ev(`Object.keys(${G}.shares).indexOf(${G}.case.humans[0])`);
    const before = await ev(`${G}.beads`);
    await click('.line7 button', wrong); await click('.acc>.btn.red'); await sleep(900); await shot('accuse-wrong');
    await talk(`document.querySelector('.line7')`); await sleep(600);
    if (await ev(`${G}.beads`) !== before - 2) throw new Error('誤告発で数珠が減らない');
  }
  await click('.line7 button', await ev(`Object.keys(${G}.shares).indexOf(${G}.case.ai)`)); await sleep(700); await shot('accuse-ai');
  await click('.acc>.btn.red');
  for (let s = 0; s < 3; s++) {
    await talk(`document.querySelector('.proof')`); await sleep(500); await shot(`proof${s + 1}`);
    const i = await ev(`(async()=>{const E=await import('/src/engine/index.ts');const g=${G};return g.found.findIndex(id=>E.proofIsValid(g.case,g.proofs.length,id))})()`);
    await click('.proof .fuda', i); await until(`document.querySelector('.cut')`); await sleep(1700); await shot(`proof${s + 1}-cut`);
    await until(`!document.querySelector('.cut')`, 5000); await sleep(800); await shot(`proof${s + 1}-leak`);
  }
  await talk(`document.querySelector('.votes')`); await until(`document.querySelector('.res')`, 12000); await sleep(300); await shot('votes');
  await click('.res .btn'); await until(`document.querySelector('.indo')`); await sleep(400);
  const holding = key(' ', 2700); await sleep(1300); await shot('indo'); await holding;
  await until(`document.querySelector('.white')`); await sleep(200); await shot('white');
  await until(`document.querySelector('.dialogue')`); await sleep(1200); await shot('farewell');
  await talk(`document.querySelector('.end')`); await sleep(400); await shot('ending');
  if (PART === 'end' && !(await ev(`document.querySelector('.log .me .sin')?.textContent==='母が死んだことを、父に知らせなかった'`))) throw new Error('書いた罪が結末に載らない');
  const r = await ev(`(()=>{const g=${G};return{phase:g.phase,self:g.self,total:g.self+g.reserve+g.pool+Object.values(g.shares).reduce((a,b)=>a+b,0),dark:g.darkHits,misses:g.misses,beads:g.beads}})()`);
  if (r.phase !== 'won' || r.total !== 1000) throw new Error(`結末が不正: ${JSON.stringify(r)}`);
  await click('.end .btn'); await until(`document.querySelector('.inv .banner')`, 5000, '次の事件');
  return r;
}
let code = 0;
try {
  const r = await main();
  if (errors.length) throw new Error(`ブラウザ内エラー:\n${errors.join('\n')}`);
  if (external.length) throw new Error(`外部通信:\n${[...new Set(external)].join('\n')}`);
  console.log(`成功 区間=${PART} seed=${SEED} policy=${POLICY} ${Math.round((Date.now() - t0) / 1000)}秒`, JSON.stringify(r), '描画', JSON.stringify(perf));
} catch (e) { code = 1; console.error('失敗:', e.message, errors.join('\n')); }
console.log('画像:', OUT);
ws.close(); proc.kill(); await sleep(400);
try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch { /* Chrome の後始末待ち */ }
process.exit(code);
