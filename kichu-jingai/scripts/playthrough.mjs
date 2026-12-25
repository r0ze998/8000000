/**
 * 実ブラウザでの通しプレイ検証。手元の Chrome をヘッドレスで起動し、実際のクリックとキー入力だけで 1 事件を遊ぶ。
 *   npm run play              本編を11区間（序章・幕間・寝ずの番を前後半・1幕・2幕・3幕の捜査・3幕の論戦・二つの結末・敗北とやり直し）、「別の夜」を4区間に分け、6本ずつ並列で検証
 *   npm run play -- --part rooms  全12部屋の全物証を一つずつ手に取る。3本並列（約1分半）
 *   npm run play -- --full    題字から結末まで切れ目なく1本で遊ぶ（約3分）
 *   共通: [--url http://localhost:5188] [--seed 10126（本編）] [--lang ja|en] [--policy expose|deal|mix] [--out 保存先] [--part story|acts|vigila|vigilb|1|2|3|3d|end|let|lose]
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
const SEED = arg('seed', '10126');
const LANG = arg('lang', 'ja');
const MAIN = SEED === '10126';
const EN = LANG === 'en';
const POLICY = arg('policy', 'mix');
const OUT = arg('out', join(tmpdir(), 'kichu-shots'));
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
mkdirSync(OUT, { recursive: true });
const PART = arg('part', has('full') ? 'full' : null);
if (!PART || PART === 'rooms') {
  const main = ['story', 'acts', 'vigila', 'vigilb', '1', '2', '3', '3d', 'end', 'let', 'lose'].map((p) => [p, SEED]);
  const jobs = PART ? ['rooms0', 'rooms1', 'rooms2'].map((p) => [p, SEED]) : MAIN ? [...main, ...['story', 'acts', '1', 'end'].map((p) => [p, '3'])] : main.filter(([p]) => p !== 'let' && !p.startsWith('vigil'));
  const codes = [];
  const lane = async () => { // 重くなりすぎないよう、同時に開くのは6本まで
    for (let job; (job = jobs.shift());) {
      const [p, seed] = job;
      codes.push(await new Promise((done) => {
        const c = spawn(process.execPath, [...process.execArgv, process.argv[1], ...process.argv.slice(2), '--part', p, '--seed', seed, '--out', join(OUT, seed === SEED ? p : `other-${p}`)], { stdio: 'inherit' });
        c.on('exit', (x) => done(x ?? 1));
      }));
    }
  };
  await Promise.all(Array.from({ length: 6 }, lane));
  console.log(codes.every((c) => c === 0) ? '全区間 成功' : '失敗した区間あり');
  process.exit(codes.every((c) => c === 0) ? 0 : 1);
}
const FIRST = { 1: 0, 2: 1, 3: 2, '3d': 2, end: 3, let: 3, lose: 0 }[PART] ?? 0;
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
/** 撮るたびに、文字のはみ出しと、英語画面に残った日本語を調べる（筆の飾り文字と、言語の選択肢は除く） */
const flaws = new Set();
const AUDIT = `(()=>{const out=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);while(w.nextNode()){const n=w.currentNode,e=n.parentElement,s=n.data.trim();if(!s||!e||e.closest('.ghost,script,style,.veil,[aria-hidden]')||!e.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
if(${EN}&&/[\\u3000-\\u30ff\\u4e00-\\u9fff\\uff01-\\uff5e]/.test(s)&&!e.closest('.hagu,.white,.strokes,.ki,.brief section i,[lang=ja],.langs'))out.push('日本語: '+s.slice(0,30));
const box=e.closest('.fuda,.btn,.tab,.pc,.cmd,.topic,.talkbox,.namecard em,.choose button,.half,.sheet,.sheet1,.notes figure,.vote,.vote q,.sitter,.gift,.brief section,.book,.uproar>div,.line7 button,.st,.slip,.rent>div,.phone');if(!box||e.closest('.dots,.cut,.kind'))continue;
const g=document.createRange();g.selectNodeContents(n);const r=g.getBoundingClientRect(),b=box.getBoundingClientRect();if(!r.width||!b.width)continue;const m=box.matches('.uproar>div')?24:4;
if(r.right>b.right+m||r.left<b.left-m||r.bottom>b.bottom+m||r.top<b.top-34)out.push('はみ出し '+box.className.split(' ')[0]+': '+s.slice(0,40)+' '+[r.left-b.left,b.right-r.right,b.bottom-r.bottom].map(Math.round));}return out})()`;
const shot = async (name) => {
  for (const f of (await ev(AUDIT)) ?? []) flaws.add(`${name} ${f}`);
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
  for (let i = 0; i < 240; i++) {
    if (await ev(`!!(${stop})`)) return;
    if (await ev(`!!document.querySelector('.prologue')`)) await tell('false', await ev(`document.querySelector('.acc')?'acc':'court'`)); // 論戦や告発の途中に挟まる場面
    else if (await ev(`!!document.querySelector('.dialogue')`)) await key('Enter');
    await sleep(70);
  }
  await shot('STUCK'); throw new Error(`会話が進まない: ${stop}`);
};
const G = 'window.__kichu.g';
const roomReady = () => until(`document.querySelector('.inv .relit[data-ready]')&&document.querySelector('.points.on')`, 15000, '部屋の描画');
const goRoom = async (tab) => {
  if (await ev(`document.querySelectorAll('.map .tab')[${tab}].classList.contains('on')`)) { await roomReady(); return; }
  await roomReady(); await click('.map .tab', tab); await until(`document.querySelectorAll('.map .tab')[${tab}].classList.contains('on')`); await roomReady(); await sleep(650);
};
/** 幕間と結末を、一行も飛ばさず通す。name が空なら飛ばす */
const tell = async (stop, name, pick = 0) => {
  await until(`document.querySelector('.prologue')||(${stop})`);
  if (!name) { if (await ev(`!!document.querySelector('.prologue')`)) { await sleep(150); await click('.skip'); await sleep(150); } return; }
  let last = '', stuck = 0, n = 0;
  while (await ev(`!!document.querySelector('.prologue')`)) {
    const s = await ev(`(()=>{const p=document.querySelector('.prologue');return p?{k:p.dataset.kind,b:p.dataset.beat}:null})()`);
    if (!s) break;
    if (s.b !== last) {
      last = s.b; stuck = 0; n++;
      const spoken = ['cap', 'shade', 'say', 'line', 'answer'].includes(s.k);
      if (spoken) await key('Enter');
      if (s.k !== 'hold') {
        await sleep({ letter: 2300, choose: 800, tear: 700, papers: 700, breaths: 1800, stroke: 1500, when: 700 }[s.k] ?? 380);
        const over = await ev(`[...document.querySelectorAll('.cap p,.shade p,.utter p,.talkbox p,.letter p,.slip p,.rent p,.choose button,.when b')].filter(e=>{const r=e.getBoundingClientRect();const b=e.closest('.talkbox,.letter>div,.slip')?.getBoundingClientRect()??{left:0,right:1600,top:0,bottom:900};if(e.closest('.letter')&&e.scrollHeight>e.clientHeight+2)return true;return r.left<b.left-1||r.right>b.right+1||r.top<b.top-1||r.bottom>b.bottom+1}).map(e=>e.textContent)`);
        if (over.length) throw new Error(`文字がはみ出す: ${over.join(' / ')}`);
        await shot(`${name}-${s.b}-${s.k}`);
      }
    } else if (++stuck > 90) { await shot('STUCK'); throw new Error(`物語が止まる: ${s.b} ${s.k}`); }
    if (s.k === 'choose') { await key(String(Math.min(pick, await ev(`document.querySelectorAll('.choose button').length-1`)) + 1)); await until(`document.querySelector('.prologue')?.dataset.beat!=='${s.b}'`); } else await key('Enter');
    await sleep(70);
  }
  perf[name] = `${n}場面`;
};
/** 幕間。いくつかの場面と、寝ずの番が続く。sit に渡した者のそばに座り、なければ番を終える */
const interlude = async (stop, name, pick = 0, sit = []) => {
  await until(`document.querySelector('.prologue,.vigil')||(${stop})`);
  for (let n = 0; !(await ev(`!!(${stop})`)); n++) {
    if (n > 9) throw new Error('幕間が終わらない');
    if (await ev(`!!document.querySelector('.vigil')`)) {
      await sleep(900); await shot(`vigil${n}`);
      for (const p of sit) {
        const before = await ev(`window.__kichu.g.bonds['${p}']??0`);
        await click(`.sitter:has(.p-${p})`); await until(`document.querySelector('.prologue')`); await tell('false', `${p}${before + 1}`, pick);
        await until(`document.querySelector('.gift')`); if (await ev(`window.__kichu.g.bonds['${p}']`) !== before + 1) throw new Error(`${p} の縁が進まない`);
        await sleep(800); await shot(`gift-${p}${before + 1}`);
      }
      if (sit.length && await ev(`document.querySelectorAll('.sitter:not(.shut)').length`)) throw new Error('二人と話したあとも、まだ座れる');
      await click('.vigil .go'); await sleep(150);
    } else if (await ev(`!!document.querySelector('.prologue')`)) await tell(`document.querySelector('.vigil')||(${stop})`, name ? `${name}-${n}` : '', pick);
    else await sleep(100);
  }
};
const perf = {};
/** 木魚問答。画面が示す拍に合わせて、本当に鍵盤を打つ。二つだけわざと外す */
const mondo = async (act) => {
  await talk(`document.querySelector('.mondo')`); let n = 0;
  while (await ev(`!!document.querySelector('.mondo:not(.ended)')`)) {
    const w = await ev(`(()=>{const d=Number(document.querySelector('.mondo')?.dataset.due||0);return d?d-performance.now():null})()`);
    if (w === null) { await sleep(80); continue; }
    if (w > 60) { if (n === 3 && w > 300) await shot(`mondo${act + 1}`); await sleep(Math.min(w - 25, 200)); if (w > 225) continue; }
    if (n < 2) await sleep(320); else await key(' ');
    n++; await sleep(30);
    if (n === 6) await shot(`mondo${act + 1}-hit`);
  }
  await sleep(500); await shot(`mondo${act + 1}-end`); perf[`mondo${act + 1}`] = await ev(`document.querySelectorAll('.tallyb .good,.tallyb .perfect').length`);
  await until(`!document.querySelector('.mondo')`, 5000);
};
const t0 = Date.now();

async function main() {
  for (const d of ['Page', 'Runtime', 'Network']) await cdp(`${d}.enable`);
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  const b0 = Date.now();
  if (has('calm')) await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('kichu-jingai/settings', '{"calm":true}')` });
await cdp('Page.navigate', { url: `${URL_}/?seed=${SEED}&lang=${LANG}` });
  await until(`document.querySelector('.title')`, 20000, '題字');
  perf.boot = `${Date.now() - b0}ms`;
  await sleep(1400); await shot('title'); perf.title = await fps();
  await click('.title .btn.red');
  await until(`document.querySelector('.prologue')`);
  if (PART === 'story') {
    // 序章を一行も飛ばさず、本物のキーとクリックだけで通す
    let beats = 0, last = '', stuck = 0; const seen = new Set();
    while (!(await ev(`!!document.querySelector('.brief')`))) {
      const s = await ev(`(()=>{const q=(x)=>document.querySelector(x);const t=q('.cap p,.shade p,.utter p,.talkbox p');return{k:q('.choose')?'choose':q('.cut')?'cut':q('.sins')?'sins':q('.dialogue')?'wrong':q('.peel')?'peel':q('.uproar')?'uproar':q('.letter')?'letter':q('.when')?'when':q('.namecard')?'card':q('.shade')?'shade':q('.cap')?'cap':q('.tv')?'tv':q('.talkbox,.utter')?'say':'still',t:t?.textContent??q('.when b,.letter,.choose h2')?.textContent??''}})()`);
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
      else if (s.k === 'choose') { await sleep(500); await key('1'); await until(`!document.querySelector('.choose')`); }
      else if (s.k === 'peel') { if (await ev(`!!document.querySelector('.claim.hint')`)) await key('3'); else await click('.claim', 0); await sleep(250); }
      else await key('Enter');
      await sleep(70);
    }
    perf.story = `${beats}場面`; await sleep(900); await shot('brief'); await click('.brief .btn'); await until(`document.querySelector('.inv .banner')`);
    return { beats };
  }
  if (PART === 'end' || PART === 'let') { // 自分の罪を書くところまで進め、結末に載ることを確かめる
    for (let n = 0; !(await ev(`!!document.querySelector('.sins')`)); n++) { if (n > 700) throw new Error('罪を書く場面に着かない'); await key('Enter'); await sleep(110); }
    await key('1'); await until(`!document.querySelector('.sins')`);
  }
  await sleep(600); await click('.skip'); await until(`document.querySelector('.brief')`); await sleep(300); await click('.brief .btn');
  let decisions = 0;
  if (PART.startsWith('rooms')) { // ありうる札をすべて集め、4部屋ずつ置いて巡る
    const N = Number(PART.at(-1));
    await until(`document.querySelector('.inv')`);
    const total = await ev(`(async()=>{const E=await import('/src/engine/index.ts');const m=new Map();for(let s=1;s<400;s++)for(const c of Object.values(E.generateCase(s).cards))m.set(c.art,c);
      const rs=['study','butsuma','kitchen','kura','garden','hanare','kyakuma','garage','bath','attic','chashitsu','cellar'].slice(${N}*4,${N}*4+4);const cs=[...m.values()].filter(c=>rs.includes(c.room));
      const g=E.newGame(7);const cards=Object.fromEntries(cs.map(c=>[c.art,{...c,id:c.art}]));const spots=[...cs.map(c=>({id:'k-'+c.art,room:c.room,kind:'key',cardId:c.art})),...rs.map(r=>({id:'b-'+r,room:r,kind:'money'}))];
      window.__kichu.setG({...g,ap:99,case:{...g.case,cards:{...g.case.cards,...cards},acts:[{...g.case.acts[0],rooms:rs,spots,ap:9,present:{}}]}});return m.size})()`);
    if (total !== 37) throw new Error(`物証の種類が ${total}`);
    await sleep(300); await closeBanner(); let n = 0;
    for (let tab = 0; tab < 4; tab++) {
      await goRoom(tab); await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 620, y: 420 }); await sleep(700); await shot(`room`);
      while (await ev(`!!document.querySelector('.point2.key')`)) {
        await click('.point2.key'); await until(`document.querySelector('.inspect .relit[data-ready]')`); await sleep(120); await key('Enter');
        await until(`document.querySelector('.inspect.found')`, 5000, '決め手'); await sleep(650); await shot(await ev(`document.querySelector('.markname b').textContent`));
        await until(`document.querySelector('.inspect.card')`); await sleep(250); await key('Enter'); await until(`!document.querySelector('.inspect')`); n++; await sleep(300);
      }
      for (const s of ['.point2.nook', '.point2.note']) { await click(s); await until(`document.querySelector('.found,.notepaper')`); await sleep(500); await key('Enter'); await until(`!document.querySelector('.found,.notepaper')`); }
    }
    return { items: n };
  }
  const skipTo = (n, bonds = {}) => ev(`(async()=>{const E=await import('/src/engine/index.ts');const g={...E.newGame(${SEED}),bonds:${JSON.stringify(bonds)}};window.__kichu.setG(${n}<3?{...g,act:${n},ap:g.case.acts[${n}].ap}:{...g,act:3,phase:'accuse'})})()`);
  if (PART === 'acts') { // 三つの幕間を続けて見る
    await until(`document.querySelector('.inv')`);
    for (const n of [1, 2, 3]) { await skipTo(n); await sleep(100); await interlude(n < 3 ? `document.querySelector('.inv')` : `document.querySelector('.acc')`, `interlude${n}`, n === 1 ? 2 : 0); }
    return { told: 3 };
  }
  if (PART.startsWith('vigil')) { // 寝ずの番の十二話を、二手に分けて全部聞く
    await until(`document.querySelector('.inv')`);
    const b = PART === 'vigilb', nights = b ? [['soichi', 'hisako'], ['soichi', 'hisako'], ['chiyo', 'makabe']] : [['renji', 'haitani'], ['renji', 'haitani'], ['chiyo', 'makabe']];
    for (const n of [1, 2, 3]) {
      await skipTo(n, n === 1 ? {} : n === 2 ? Object.fromEntries(nights[0].map((p) => [p, 1])) : b ? { chiyo: 1, makabe: 1 } : {}); await sleep(100);
      await interlude(n < 3 ? `document.querySelector('.inv')` : `document.querySelector('.acc')`, '', b ? 1 : 0, nights[n - 1]);
    }
    return { nights: 3 };
  }
  if (MAIN && (PART === 'end' || PART === 'let')) { // 夜食だけは食べておく。結末で返ってくる
    await until(`document.querySelector('.inv')`); await skipTo(1); await sleep(100);
    await tell('false', ''); await tell(`document.querySelector('.vigil')`, 'rice', PART === 'end' ? 1 : 0);
    await interlude(`document.querySelector('.inv')`, '');
  }
  if (FIRST > 0) await ev(`(async()=>{const E=await import('/src/engine/index.ts');let g=E.newGame(${SEED}),n=0;for(let a=0;a<${FIRST};a++){for(const s of [...g.case.acts[a].spots].sort((x,y)=>(y.kind==='key')-(x.kind==='key')))g=E.search(g,s.id).state;g=E.startDebate(g).state;while(E.liesLeft(g)>0){const h=g.case.rounds[a].hand;const x=E.liveStatements(g).flatMap(s=>h.filter(i=>E.contradicts(g.case.cards[i].fact,s.claim)).map(i=>[s.id,i]))[0];g=E.strike(g,x[0],x[1],true).state;if(g.pending)g=E.resolveSecret(g,'${POLICY}'==='mix'?(n++%2?'deal':'expose'):'${POLICY}')}g=E.endDebate(g)}if(${PART === 'let'})for(const p of g.case.humans)g=E.sitWith(E.sitWith(g,p),p);window.__kichu.setG(g)})()`);
  for (let act = FIRST; act <= LAST; act++) {
    if (PART === 'lose' || PART === '3d') await ev(`import('/src/engine/index.ts').then(E=>{window.__kichu.setG(E.startDebate(${G}).state)})`);
    else {
    await interlude(`document.querySelector('.inv')`, act === FIRST || PART !== 'full' ? '' : `interlude${act}`, 0, PART === 'full' && MAIN && act ? ['renji', 'haitani'] : []);
    await until(`document.querySelector('.inv .banner')`); await closeBanner();
    await until(`!document.querySelector('.banner')`); await roomReady(); await sleep(500);
    await shot(`act${act + 1}-room`);
    if (act === 0) perf.room = await fps(1200);
    await click('.stand'); await until(`document.querySelector('.asking')`); await sleep(500); await shot(`act${act + 1}-ask`);
    for (const k of [0, 1]) { await click('.topic', k); await sleep(700); if (k) await shot(`act${act + 1}-talk`); await talk(`!document.querySelector('.dialogue')`); }
    await click('.topic.out'); await until(`!document.querySelector('.asking')`);
    const tabs = await ev(`document.querySelectorAll('.map .tab').length`);
    let seen = 0;
    for (let tab = 0; tab < tabs; tab++) {
      await goRoom(tab);
      await shot(`act${act + 1}-room${tab}`);
      if (await ev(`!!document.querySelector('.point2.note')`)) { await click('.point2.note'); await until(`document.querySelector('.notepaper')`); await sleep(900); if (tab === 0) await shot(`act${act + 1}-note`); await key('Enter'); await until(`!document.querySelector('.notepaper')`); }
      while (await ev(`!!document.querySelector('.point2.key')`)) {
        // 一つめはマウスで灯りを運び、二つめからは決定キーに任せる
        if (seen % 2) { await until(`document.querySelector('.points.on')`); await ev(`document.querySelector('.point2.key').focus()`); await key('Enter'); } else await click('.point2.key');
        await until(`document.querySelector('.inspect .relit[data-ready]')`); await sleep(500);
        if (seen < 2) await shot(`act${act + 1}-seek`);
        // 撮影の間に、灯りが自然と決め手に当たって見つかることがある。そのときは何もしない
        if (await ev(`!document.querySelector('.inspect.seek')`)) { /* 発見済み */ }
        else if (seen % 2) await key('Enter');
        else {
          const m = await ev(`(()=>{const r=document.querySelector('.mark')?.getBoundingClientRect();return r?[r.x,r.y]:[300,200]})()`);
          for (let k = 1; k <= 8; k++) { await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 300 + (m[0] - 300) * k / 8, y: 200 + (m[1] - 200) * k / 8 }); await sleep(30); }
        }
        await until(`document.querySelector('.inspect.found,.inspect.card')`, 5000, '決め手'); await sleep(420); if (seen < 2) await shot(`act${act + 1}-mark`);
        await until(`document.querySelector('.inspect.card')`); await sleep(500); if (seen < 2) await shot(`act${act + 1}-card`);
        await key('Enter'); await until(`!document.querySelector('.inspect')`); seen++;
      }
    }
    while (await ev(`${G}.ap>0`)) {
      for (let tab = 0; tab < tabs; tab++) {
        await goRoom(tab);
        if (await ev(`${G}.ap>0&&!!document.querySelector('.point2.nook')`)) { await click('.point2.nook'); await until(`document.querySelector('.found')`); await sleep(500); if (act === 0) await shot('found'); await key('Enter'); await until(`!document.querySelector('.found')`); }
      }
    }
    if (act === 1) { await key('Tab'); await until(`document.querySelector('.book')`); await sleep(200); await shot('book-people'); await click('.book .tb', 1); await shot('book-cards'); await click('.book .tb', 2); await shot('book-rules'); await key('Escape'); await until(`!document.querySelector('.book')`); }
    await click('.map .btn');
    if (await ev(`!!document.querySelector('.panel .btn')`)) await click('.panel .btn');
    }
    await until(`document.querySelector('.debate .banner')`); await sleep(700); await shot(`debate${act + 1}-banner`); await closeBanner();
    if (PART === '3') { await talk(`document.querySelector('.hand')`); return ev(`({phase:${G}.phase,ap:${G}.ap,found:${G}.found.length})`); }
    await until(`document.querySelector('.dialogue')`); await sleep(500); await shot(`debate${act + 1}-open`); await key('Enter'); await key('Enter'); await sleep(500); await shot(`debate${act + 1}-open2`); await talk(`document.querySelector('.tut,.hand')`);
    if (act === 0) { await until(`document.querySelector('.tut')`); await sleep(200); await shot('tutorial'); await key('Enter'); }
    await until(`document.querySelector('.hand')`);
    if (act === 0) { perf.debate = await fps(3000); await key('f'); await sleep(200); await shot('press'); }
    if (PART === 'lose') {
      // 真実の発言に札を叩き続けて負け、やり直す
      for (let n = 0; await ev(`${G}.phase==='debate'`); n++) {
        if (n > 40) throw new Error('負けられない');
        await until(`document.querySelector('.point:not(.hide):not(.off)')`, 25000);
        const [text, bad] = await ev(`(async()=>{const E=await import('/src/engine/index.ts');const g=${G};const t=document.querySelector('.say')?.dataset.st;const s=E.liveStatements(g).find(s=>s.id===t);if(!s)return[null];const h=g.case.rounds[g.act].hand;return[t,h.findIndex(i=>!E.contradicts(g.case.cards[i].fact,s.claim))+1]})()`);
        if (text) { await key(String(bad)); await key(' '); await sleep(420); if (n === 0) await shot('bounce'); await sleep(420); if (n === 0) await shot('miss'); await sleep(1500); }
      }
      await until(`document.querySelector('.lost')`); await sleep(500); await shot('lost');
      await click('.lost .btn.red'); await until(`document.querySelector('.debate .banner')`); await closeBanner();
      await sleep(300); await talk(`document.querySelector('.tut,.hand')`); if (await ev(`!!document.querySelector('.tut')`)) await key('Enter');
      if (await ev(`${G}.beads`) < 4) throw new Error('やり直しで数珠が戻らない');
      return { lost: true, retried: true };
    }
    let cuts = 0, swats = 0;
    while (await ev(`${G}.phase==='debate'`)) {
      const st = await ev(`(async()=>{const E=await import('/src/engine/index.ts');const g=${G};if(g.phase!=='debate')return{over:1};if(E.liesLeft(g)===0)return{done:1};const x=document.querySelector('.say');const p=document.querySelector('.point.dark');if(!x||!p)return{};const s=E.liveStatements(g).find(s=>s.id===x.dataset.st);if(!s)return{};const h=g.case.rounds[g.act].hand;return{card:h.findIndex(i=>E.contradicts(g.case.cards[i].fact,s.claim))+1}})()`);
      if (st.done) { await talk(`${G}.phase!=='debate'`); break; }
      if (st.card) {
        // ざわめきが急所を覆っていたら、先に払う
        for (let m = 0; m < 3 && await ev(`!!document.querySelector('.murmur')`); m++) { if (!swats) await shot('murmur'); try { await click('.murmur'); swats++; } catch (e) { if (await ev(`!!document.querySelector('.murmur')`)) throw e; } } // 撮っている間に流れて消えたなら、払わずに進む
        if (!(await ev(`!!document.querySelector('.point.dark')`))) continue;
        await key(String(st.card));
        if (cuts === 0) await shot(`debate${act + 1}-say`);
        // クリックとキーの両方を使う
        if (cuts % 2) await click('.point.dark'); else await key(' ');
        if (cuts === 0) { await sleep(150); await shot(`throw${act + 1}`); }
        await until(`document.querySelector('.cut')`, 1500, '剥がし');
        const slip = act * 10 + cuts;
        if (cuts === 0 || (act === 2 && cuts === 2)) { await sleep(430); await shot(`cut${slip}-a`); await sleep(1150); await shot(`cut${slip}-b`); if (act === 0) perf.cut = await fps(500); }
        else { await sleep(1350); await key('Enter'); }
        await until(`!document.querySelector('.cut')`, 5000); await sleep(500); await shot(`confess${slip}`);
        if (await ev(`E_last()`.replace('E_last()', `(()=>{const d=document.querySelector('.dialogue.loud');return !!d&&document.querySelector('.lies i:not(.torn)')===null})()`))) await mondo(act);
        await talk(`document.querySelector('.choice')||document.querySelector('.hand')||${G}.phase!=='debate'`);
        if (await ev(`!!document.querySelector('.choice')`)) {
          await sleep(150); if (decisions < 2 || cuts === 0) await shot(`choice${slip}`);
          const c = POLICY === 'mix' ? (decisions % 2 ? 'deal' : 'expose') : POLICY; decisions++;
          await click(c === 'expose' ? '.half.ex' : '.half.de');
          await talk(`document.querySelector('.hand')||${G}.phase!=='debate'||(document.querySelector('.talkbox p')?.textContent.includes(${JSON.stringify((EN ? ['Three lies', 'One confession', 'Every lie has'] : ['三つの嘘が', 'ひとつだけ、', '嘘はすべて'])[act])}))`);
        }
        cuts++;
      } else await sleep(60);
    }
  }
  if (LAST < 2 || PART === '3d') { await until(`${G}.act===${LAST + 1}||${G}.phase==='accuse'`); return ev(`({act:${G}.act,phase:${G}.phase,self:${G}.self,misses:${G}.misses})`); }
  await interlude(`document.querySelector('.acc')`, PART === 'full' ? 'dawn' : '', 0, PART === 'full' && MAIN ? ['chiyo', 'makabe'] : []);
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
  await click('.res .btn'); await until(`document.querySelector('.etoki')`);
  for (let n = 0; n < 14 && await ev(`!!document.querySelector('.etoki')`); n++) { await sleep(1150); if (n % 2 || n === 0) await shot(`etoki${n}`); await key('Enter'); }
  await talk(`document.querySelector('.indo')`); await sleep(400);
  if (PART === 'let') { // 押さずに待つ。もうひとつの結末
    await sleep(5000); await shot('indo-let'); await until(`document.querySelector('.prologue')`, 9000, '手を放す');
  } else {
    const holding = key(' ', 2700); await sleep(1300); await shot('indo'); await holding;
    await until(`document.querySelector('.white')`); await sleep(200); await shot('white');
    await until(`document.querySelector('.dialogue')`); await sleep(1200); await shot('farewell');
    await talk(`document.querySelector('.prologue')`);
  }
  await tell(`document.querySelector('.end')`, 'epilogue'); await until(`document.querySelector('.end')`); await sleep(400); await shot('ending');
  if ((PART === 'end' || PART === 'let') && !(await ev(`document.querySelector('.log .me .sin')?.textContent===${JSON.stringify(EN ? 'I never told my father that my mother had died' : '母が死んだことを、父に知らせなかった')}&&document.querySelector('.log .me small')?.textContent===${JSON.stringify(EN ? 'Child' : '子')}`))) throw new Error('書いた罪が結末に載らない');
  const r = await ev(`(()=>{const g=${G};return{phase:g.phase,self:g.self,total:g.self+g.reserve+g.pool+Object.values(g.shares).reduce((a,b)=>a+b,0),dark:g.darkHits,misses:g.misses,beads:g.beads}})()`);
  if (r.phase !== 'won' || r.total !== 1000) throw new Error(`結末が不正: ${JSON.stringify(r)}`);
  if (MAIN && (await ev(`document.querySelectorAll('.end .led')[0].textContent.includes(${JSON.stringify(EN ? 'Turned self in' : '自首')})`)) !== (PART === 'let')) throw new Error('結末の分岐が、選んだとおりでない');
  if (PART === 'let') { await click('.end .btn', 2); await until(`document.querySelectorAll('.title .btn').length>3`, 5000, '題字に「別の夜」が出る'); await sleep(900); await shot('title-cleared'); return r; }
  if (PART === 'end' && MAIN) { // もう一度遊ぶと、幕間は寝ずの番だけになる
    await click('.end .btn', 1); await until(`document.querySelector('.inv .banner')`, 5000, 'もう一度'); await skipTo(1); await until(`document.querySelector('.vigil')`, 5000, '二周目の寝ずの番');
    return r;
  }
  await click('.end .btn'); await until(`document.querySelector('.inv .banner')`, 5000, '次の事件');
  return r;
}
let code = 0;
try {
  const r = await main();
  if (errors.length) throw new Error(`ブラウザ内エラー:\n${errors.join('\n')}`);
  if (flaws.size) throw new Error(`組版の不備:\n${[...flaws].join('\n')}`);
  if (external.length) throw new Error(`外部通信:\n${[...new Set(external)].join('\n')}`);
  console.log(`成功 区間=${PART} seed=${SEED} policy=${POLICY} ${Math.round((Date.now() - t0) / 1000)}秒`, JSON.stringify(r), '描画', JSON.stringify(perf));
} catch (e) { code = 1; console.error('失敗:', e.message, errors.join('\n')); }
console.log('画像:', OUT);
ws.close(); proc.kill(); await sleep(400);
try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch { /* Chrome の後始末待ち */ }
process.exit(code);
