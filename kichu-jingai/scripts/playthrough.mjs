/**
 * 実ブラウザでの通しプレイ検証。手元の Chrome をヘッドレスで起動し、実際のクリックとキー入力だけで 1 事件を遊ぶ。
 *   npm run play              本編を18区間（序章・続きから・幕間・寝ずの番を前後半・1幕・遊び比べの1幕を6つ・2幕・3幕の捜査・3幕の論戦・二つの結末・敗北とやり直し）、「別の夜」を4区間に分け、6本ずつ並列で検証
 *   npm run play -- --part rooms  全12部屋の全物証を一つずつ手に取る。3本並列（約1分半）
 *   npm run play -- --full    題字から結末まで切れ目なく1本で遊ぶ（約3分）
 *   共通: [--url http://localhost:5188] [--seed 10126（本編）] [--lang ja|en] [--policy expose|deal|mix] [--out 保存先] [--view 844x390] [--who renji|hisako|haitani|makabe|chiyo（kura3）] [--part kura1|kura2|kura3|kura4|kura5|story|keep|acts|vigila|vigilb|1|act1a|act1b|act1c|act1d|act1e|act1f|act2a|act2b|act2c|act2d|2|3|3d|end|let|lose]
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
  const main = ['story', 'keep', 'acts', 'vigila', 'vigilb', '1', 'act1a', 'act1b', 'act1c', 'act1d', 'act1e', 'act1f', 'act2a', 'act2b', 'act2c', 'act2d', 'kura1', 'kura2', 'kura3', 'kura4', 'kura5', 'turn1', 'turn2', 'turn3', 'turn4', 'turn5', '2', '3', '3d', 'end', 'let', 'lose'].map((p) => [p, SEED]);
  const jobs = PART ? ['rooms0', 'rooms1', 'rooms2'].map((p) => [p, SEED]) : MAIN ? [...main, ...['story', 'acts', '1', 'end'].map((p) => [p, '3'])] : main.filter(([p]) => p !== 'let' && p !== 'keep' && !/^(act[12]|kura|turn)/.test(p) && !p.startsWith('vigil'));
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
const KURA = /^kura[1-5]$/.test(PART); // 蔵の一票。1 ひなの名を書いて破られ、蓮司を入れ、戸の前に座り、三幕の途中で証しを見せる。2 真壁を入れ、三幕の論戦で暴いて出す。3 夜明け前の電話で黙り通し、結末まで（--who で入れる者を選ぶ）。4 約束を破って証しを見せ、代わりに入った真壁を、夜明け前の電話で出す。5 本編の幕と幕をつないで進め、票と寝ずの番と電話の途中で閉じても、同じ所から続けられる
const SWAP = /^turn[1-5]$/.test(PART); // 試作「代わりに、入れ」。1 出した者が来る、2 暴いた者が来ず、ひなが来る（--who hina でひなに預ける）、3 借りのある者が来る、4 二幕の終わりから。戸の前と論戦の前、寝ずの番の縁で来る、5 黙り通して番が来ない
const FIRST = { 1: 0, 2: 1, 3: 2, '3d': 2, end: 3, let: 3, lose: 0 }[PART] ?? 0;
const TRIAL2 = /^act2[a-d]$/.test(PART); // 試作の二幕。d 論戦を通して頁が開くまで、a 三人とも疑ってひなに本当を言う、b 決めずにほかの名を言う、c 疑いながら言わず、告発から結末まで
const TRIAL = /^act1[a-f]$/.test(PART) || TRIAL2; // a はいままでの一幕を終えて、続けて試作を選ぶ。 試作の一幕。b 捜査、c 前半の論戦で問い詰めと足りない札、f 前半の論戦を解く、d 真壁の整理と見立て、e 後半の論戦から一幕の終わりまで
const LAST = { act1a: 0, act1b: 0, act1c: 0, act1d: 0, act1e: 0, act1f: 0, 1: 0, 2: 1, 3: 2, '3d': 2, lose: 0 }[PART] ?? 2;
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
const box=e.closest('.fuda,.btn,.tab,.pc,.cmd,.topic,.talkbox,.namecard em,.choose button,.half,.sheet,.sheet1,.notes figure,.vote,.vote q,.sitter,.gift,.brief section,.book,.uproar>div,.line7 button,.st,.slip,.rent>div,.phone,.pinned,.breakit,.cand,.watch,.who7 button,.why5 button,.scrollv,.trail,.q3');if(!box||e.closest('.dots,.cut,.kind'))continue;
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
const KEY = { ' ': ['Space', 32], Enter: ['Enter', 13], Tab: ['Tab', 9], Escape: ['Escape', 27], Shift: ['ShiftLeft', 16], f: ['KeyF', 70], l: ['KeyL', 76] };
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
/** 蔵から帰らなかった者（kura3） */
let LOST = null;
/** 会話だけを送る。場面が始まったら止まる */
const talk0 = async (stop) => { for (let i = 0; i < 200; i++) { if (await ev(`!!(${stop})`)) return; if (await ev(`!!document.querySelector('.dialogue')`)) await key('Enter'); await sleep(90); } await shot('STUCK'); throw new Error(`会話が進まない: ${stop}`); };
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
    if (s.k === 'sin') { await key('1'); await until(`!document.querySelector('.sins')`); } else if (s.k === 'choose') { await key(String(Math.min(pick, await ev(`document.querySelectorAll('.choose button').length-1`)) + 1)); await until(`document.querySelector('.prologue')?.dataset.beat!=='${s.b}'`); } else await key('Enter');
    await sleep(70);
  }
  perf[name] = `${n}場面`;
};
/** 幕間。いくつかの場面と、寝ずの番が続く。sit に渡した者のそばに座り、なければ番を終える */
const interlude = async (stop, name, pick = 0, sit = []) => {
  await until(`document.querySelector('.prologue,.vigil,.ballot')||(${stop})`);
  for (let n = 0; !(await ev(`!!(${stop})`)); n++) {
    if (n > 14) throw new Error('幕間が終わらない');
    if (await ev(`!!document.querySelector('.ballot')`)) { await sleep(900); await shot(`${name}-ballot`); await click('.cand.c-makabe'); await sleep(700); await click('.mine>.btn'); await until(`document.querySelector('.prologue')`); continue; }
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
  const [vw, vh] = arg('view', '1600x900').split('x').map(Number); // --view 844x390 で携帯の横向き
  await cdp('Emulation.setDeviceMetricsOverride', { width: vw, height: vh, deviceScaleFactor: vw < 1600 ? 2 : 1, mobile: false });
  const b0 = Date.now();
  if (has('calm')) await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('kichu-jingai/settings', '{"calm":true}')` });
await cdp('Page.navigate', { url: `${URL_}/?${PART === 'keep' || PART === 'kura5' ? '' : `seed=${SEED}&`}lang=${LANG}${TRIAL ? '&trial' : SWAP ? '&trial=turn' : ''}` });
  await until(`document.querySelector('.title')`, 20000, '題字');
  perf.boot = `${Date.now() - b0}ms`;
  await sleep(1400); await shot('title'); perf.title = await fps();
  await click(SWAP ? `.title .trial-${PART === 'turn4' ? 'dusk' : 'dawn'}` : TRIAL ? `.title .trial-${PART === 'act1a' ? 'a' : 'b'}` : '.title .btn.red');
  await until(`document.querySelector('.prologue')`);
  if (SWAP) {
    const turnIs = async (want) => { const t = await ev(`JSON.stringify(${G}.turn)`); if (t !== JSON.stringify(want)) throw new Error(`番が違う: ${t}`); };
    const hand = async (who, reason) => {
      await until(`document.querySelector('.hand7')`); await sleep(900); if (!(await ev(`document.querySelector('.mine>.btn').disabled`))) throw new Error('選ばずに預けられる');
      const over = await ev(`[...document.querySelectorAll('.hand7 .ties')].filter(e=>e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1).map(e=>e.textContent)`); if (over.length) throw new Error(`札からはみ出す: ${over}`);
      await shot('hand'); await click(`.hand7 .c-${who}`); await sleep(500); await shot('hand-on'); await click('.mine>.btn'); await until(`document.querySelector('.prologue')`); await turnIs({ state: 'in', holder: who, by: null });
    };
    const total = async () => { const n = await ev(`(()=>{const g=${G};return g.self+g.reserve+g.pool+Object.values(g.shares).reduce((a,b)=>a+b,0)})()`); if (n !== 1000) throw new Error(`取り分の合計 ${n}`); };
    const finish = async () => { // 告発を解いて、最後の頁と一覧を見る
      await ev(`import('/src/engine/index.ts').then(E=>{let g=E.accuse(${G},'hina').state;for(let i=0;i<3;i++)g=E.submitProof(g,g.found.find(id=>E.proofIsValid(g.case,i,id))).state;window.__kichu.setG(E.settle(g))})`);
      for (let n = 0; n < 6 && !(await ev(`!!document.querySelector('.trialend')`)); n++) { await until(`document.querySelector('.prologue,.trialend')`); if (await ev(`!!document.querySelector('.prologue')`)) await tell('false', ''); await sleep(400); }
      await sleep(500); await shot('trialend'); await click('.trialend .btn', 1); await until(`document.querySelector('.end')`); await sleep(500); await shot('ending');
      if (await ev(`document.querySelectorAll('.led .kura').length`) !== (PART === 'turn5' ? 1 : 2)) throw new Error('番のことが、結末に載らない');
    };
    if (PART === 'turn4') {
      await tell(`document.querySelector('.choose')`, 'digest', 0); // 蓮司も灰谷も黙る
      await until(`document.querySelector('.ballot')`); await sleep(900); await shot('ballot');
      await click('.cand.c-renji'); await sleep(700); await click('.mine>.btn'); await until(`document.querySelector('.prologue')`); await tell('false', '');
      for (let n = 0; n < 6 && !(await ev(`!!document.querySelector('.vigil')`)); n++) { await until(`document.querySelector('.prologue,.vigil')`); if (await ev(`!!document.querySelector('.prologue')`)) await tell('false', ''); await sleep(500); }
      await click('.sitter:has(.p-soichi)'); await until(`document.querySelector('.prologue')`); await tell('false', ''); await until(`document.querySelector('.gift')`); await click('.vigil .go');
      await until(`document.querySelector('.inv .banner')`); await closeBanner(); await until(`!document.querySelector('.banner')`); await roomReady(); await sleep(500);
      await click('.map .kura'); await until(`document.querySelector('.prologue')`); await tell('false', 'visit', 0); await until(`document.querySelector('.points.on')`); await sleep(500); await shot('you-next'); await turnIs({ state: 'due', holder: null, by: null });
      if (!(await ev(`!!document.querySelector('.watch:not(.open)')`))) throw new Error('次は自分だと、出ていない');
      await ev(`import('/src/ui/main/shortcut.ts').then(()=>import('/src/engine/index.ts')).then(E=>{let g=${G};for(const s of g.case.acts[2].spots.filter(s=>s.kind==='key'))g=E.search(g,s.id).state;g=E.startDebate(g).state;for(let n=0;n<60&&E.liesLeft(g);n++){const s=E.liveStatements(g).find(x=>x.lie),id=Object.keys(g.case.cards).find(k=>E.breaks(g.case.cards[k],s));g=E.strike(g.found.includes(id)?g:{...g,found:[...g.found,id]},s.id,id,false).state;if(g.pending)g=E.resolveSecret(g,'expose')}window.__kichu.setG(E.endDebate(g))})`);
      await until(`document.querySelector('.vigil')`); await sleep(500); await click('.vigil .go'); await until(`document.querySelector('.prologue')`); await tell('false', 'before'); await hand('soichi');
      await tell(`document.querySelector('.acc')`, 'in', 0); await until(`document.querySelector('.acc')`); await turnIs({ state: 'out', holder: 'soichi', by: 'soichi' }); await total(); return { turn: await ev(`${G}.turn`) };
    }
    await tell('false', 'digest', PART === 'turn3' ? 0 : 1);
    if (PART === 'turn3') await ev(`import('/src/ui/main/shortcut.ts').then(S=>window.__kichu.setG(S.shortcut('dawn',['renji','haitani'])))`);
    await until(`document.querySelector('.vigil')`); await sleep(900); await click('.vigil .go'); await until(`document.querySelector('.prologue')`);
    if (PART === 'turn5') { await tell('false', 'call', 1); await until(`document.querySelector('.acc')`); await turnIs(null); await finish(); return { kura: await ev(`${G}.kura`) }; }
    await tell('false', PART === 'turn1' ? 'call' : 'c', 0);
    const who = PART === 'turn1' ? 'renji' : PART === 'turn3' ? 'haitani' : arg('who', 'hisako'), by = PART === 'turn2' ? 'hina' : who;
    await hand(who); await tell(`document.querySelector('.acc')`, 'in', PART === 'turn2' ? 1 : 0); await until(`document.querySelector('.acc')`); await turnIs({ state: 'out', holder: who, by }); await total(); await finish();
    return { turn: await ev(`${G}.turn`) };
  }
  if (PART === 'keep') { // 閉じて開き直しても続きから遊べること、読み返しが下の場面を進めないこと
    const reopen = async (lang = LANG) => { await cdp('Page.navigate', { url: `${URL_}/?lang=${lang}&r=${Math.random()}` }); await until(`document.querySelector('.title .go')`, 9000, '続きから'); await sleep(700); };
    const now = () => ev(`(()=>{const g=${G};return JSON.stringify([g.phase,g.act,g.half,g.found,g.broken,g.beads,g.self,g.words])})()`);
    const beatNow = () => ev(`document.querySelector('.prologue').dataset.beat`);
    await sleep(1500); await key('Enter'); await sleep(400); await click('.relog'); await until(`document.querySelector('.log .heard p')`); await sleep(200); await shot('log-story');
    const beat = await beatNow(); await key('Enter'); await key(' '); await sleep(300);
    if (await beatNow() !== beat) throw new Error('読み返しの間に、場面が進む');
    await key('l'); await until(`!document.querySelector('.log')`); for (let n = 0; n < 3; n++) { await key('Enter'); await sleep(300); }
    if (await beatNow() === beat) throw new Error('読み返しのあと、場面が進まない');
    await click('.skip'); await until(`document.querySelector('.brief')`); await sleep(500); await shot('brief'); await click('.brief .btn'); await until(`document.querySelector('.inv')`, 9000);
    const step = (code) => ev(`import('/src/engine/index.ts').then(E=>{let g=${G};${code};window.__kichu.setG(g)})`);
    const check = async (name, sel, lang) => { await sleep(300); const a = await now(); await reopen(lang); await shot(`title-${name}`); await click('.title .go'); await until(`document.querySelector('${sel}')`, 9000, name); await sleep(500); const b = await now(); if (a !== b) throw new Error(`${name}: ${a} → ${b}`); await shot(`back-${name}`); };
    await step(`g=E.search(g,g.case.acts[0].spots.find(s=>s.kind==='key').id).state`); await check('search', '.inv');
    await step(`for(const s of g.case.acts[0].spots.filter(s=>s.kind==='key'&&!g.opened.includes(s.id)))g=E.search(g,s.id).state;g=E.startDebate(g).state;for(let n=0;n<9&&!g.broken.length;n++){const h=E.liveStatements(g).filter(s=>s.lie).flatMap(s=>E.handOf(g).filter(c=>E.breaks(g.case.cards[c],s)).map(c=>[s.id,c]))[0];if(h)g=E.strike(g,h[0],h[1],false).state;else for(const s of E.liveStatements(g))g=E.question(g,s.id)?.state??g}if(g.pending)g=E.resolveSecret(g,'expose')`);
    await check('debate', '.debate'); await closeBanner(); await until(`document.querySelector('.hand')`, 6000, '続きの論戦は、口上なしで始まる'); await sleep(400); await shot('debate-run');
    await sleep(1200); await key('Tab'); await until(`document.querySelector('.book')`); await ev(`[...document.querySelectorAll('.book .tb')].at(-2).click()`); await sleep(300); await shot('ledger-log');
    if (!(await ev(`!!document.querySelector('.book .heard p b')`))) throw new Error('証言が、控えに残らない');
    await key('Escape'); await until(`!document.querySelector('.book')`);
    const other = EN ? 'ja' : 'en'; await check('lang', '.debate', other); if (await ev(`document.documentElement.lang`) !== other) throw new Error('言語が替わらない');
    await step(`for(let n=0;n<60&&g.act===0;n++){if(g.pending)g=E.resolveSecret(g,'expose');else if(g.phase==='theory')g=E.writeGuess(g,{who:'renji',why:'money',card:'sight-renji'});else if(E.liesLeft(g)===0)g=E.endDebate(g);else{const h=E.liveStatements(g).filter(s=>s.lie).flatMap(s=>E.handOf(g).filter(c=>E.breaks(g.case.cards[c],s)).map(c=>[s.id,c]))[0];if(h)g=E.strike(g,h[0],h[1],false).state;else for(const s of E.liveStatements(g))g=E.question(g,s.id)?.state??g}}`);
    await until(`document.querySelector('.prologue')`); await check('interlude', '.prologue', LANG);
    await reopen(); await click('.title .new'); await sleep(200); await shot('title-sure'); if (await ev(`!!document.querySelector('.prologue')`)) throw new Error('確認なしに始まる');
    await click('.title .new'); await until(`document.querySelector('.prologue')`); return { kept: 4 };
  }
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
  /** 本編のいまの配役で、指定した幕まで解く。deals の者は黙り、ほかは暴く */
  const play = (upto, phase, deals = [], fresh = true) => ev(`(async()=>{const E=await import('/src/engine/index.ts'),A=await import('/src/ui/main/act1.ts');let g=${fresh ? `E.newGame(${SEED},A.recast)` : G};const D=${JSON.stringify(deals)};
    for(let n=0;n<400&&!(g.act===${upto}&&g.phase==='${phase}')&&g.phase!=='accuse';n++){
    if(g.pending)g=E.resolveSecret(g,D.includes(g.pending)?'deal':'expose');
    else if(g.phase==='investigate'){for(const s of g.case.acts[g.act].spots.filter(s=>s.kind==='key'))g=E.search(g,s.id).state;g=E.startDebate(g).state}
    else if(g.phase==='theory')g=E.roundOf(g)?.sift?E.closeSift(g,'hina'):E.writeGuess(g,{who:'renji',why:'money',card:'sight-renji'});
    else if(E.liesLeft(g)===0)g=E.endDebate(g);
    else{const h=E.liveStatements(g).filter(s=>s.lie).flatMap(s=>E.handOf(g).filter(c=>E.breaks(g.case.cards[c],s)).map(c=>[s.id,c]))[0];if(h)g=E.strike(g,h[0],h[1],false).state;else for(const s of E.liveStatements(g))g=E.question(g,s.id)?.state??g}}
    if(!(g.act===${upto}&&g.phase==='${phase}')&&g.phase!=='${phase}')throw new Error('解けない '+g.phase+g.act);window.__kichu.setG(${has('swap')}?{...g,swap:true}:g);return g.phase+g.act})()`); // --swap で、試作の規則のまま蔵の区間を通す
  const kuraIs = async (want) => { const k = await ev(`JSON.stringify(${G}.kura)`); if (!k.includes(want)) throw new Error(`蔵が ${want} でない: ${k}`); };
  // 前の配役（遊び比べの甲と、前の版の続き）を確かめる区間
  if (MAIN && ['1', '2', 'lose', 'acts', 'vigila', 'vigilb', 'full'].includes(PART)) { await until(`document.querySelector('.inv')`); await ev(`import('/src/engine/index.ts').then(E=>window.__kichu.setG(E.newGame(${SEED})))`); }
  if (KURA) {
    await until(`document.querySelector('.inv')`);
    const ballot = async () => { await until(`document.querySelector('.ballot')`, 15000, '最後の一枚'); await sleep(900); };
    const put = async (sel, name) => { await click(sel); await sleep(900); await shot(`ballot-${name}`); await click('.mine>.btn'); await until(`document.querySelector('.prologue')`); };
    const vigil = async (door) => {
      await tell(`document.querySelector('.vigil')`, ''); await until(`document.querySelector('.vigil')`); await sleep(1100); await shot('vigil-door');
      if (door) { await click('.sitter.door'); await until(`document.querySelector('.prologue')`); await tell('false', 'door', Number(door) - 1); await until(`document.querySelector('.gift')`); await sleep(800); await shot('vigil-sat'); if (!(await ev(`${G}.kura.sat`))) throw new Error('戸の前に座ったことが残らない'); }
      await click('.vigil .go');
    };
    const onto = async (sel) => { for (let n = 0; n < 6 && !(await ev(`!!document.querySelector('${sel}')`)); n++) { await until(`document.querySelector('.prologue,${sel}')`); if (await ev(`!!document.querySelector('.prologue')`)) await tell(`document.querySelector('${sel}')`, ''); await sleep(700); } await until(`document.querySelector('${sel}')`); };
    const act3 = async () => { await until(`document.querySelector('.inv .banner')`); await closeBanner(); await until(`!document.querySelector('.banner')`); await roomReady(); await sleep(600); };
    if (PART === 'kura1') {
      await play(2, 'investigate', ['renji', 'hisako']);
      await tell(`document.querySelector('.ballot')`, ''); if (await ev(`!!document.querySelector('.prologue')`)) await tell(`document.querySelector('.ballot')`, 'split');
      await ballot(); await shot('ballot'); if (!(await ev(`document.querySelector('.mine>.btn').disabled`))) throw new Error('書かずに置ける');
      await put('.cand.c-hina', 'hina'); await tell('false', 'torn'); await ballot(); if (await ev(`!!document.querySelector('.cand.c-hina')`)) throw new Error('破られた名が、まだ選べる');
      await put('.cand.c-renji', 'renji'); await tell('false', 'enter'); await kuraIs('"renji","state":"shut"');
      await vigil('3'); await act3(); await shot('act3-room'); if (await ev(`[...document.querySelectorAll('.stand .p-renji')].length`)) throw new Error('蔵の者が部屋にいる');
      await click('.stand'); await until(`document.querySelector('.asking')`); await click('.topic', 0); await sleep(500); await key('Enter'); await sleep(200); await shot('act3-guilt'); await talk(`!document.querySelector('.dialogue')`); await click('.topic.out'); await sleep(300);
      await click('.map .kura'); await until(`document.querySelector('.prologue')`); await tell('false', 'visit', 1); await kuraIs('shut'); await sleep(500);
      const before = await ev(`${G}.self`);
      await click('.map .kura'); await until(`document.querySelector('.prologue')`); await tell('false', 'visit2', 0); await sleep(100); await tell(`document.querySelector('.points.on')`, 'opened'); await kuraIs('open'); await sleep(500); await shot('act3-after');
      if (!(await ev(`${G}.self`) < before)) throw new Error('口止め料が返っていない');
      if (await ev(`!!document.querySelector('.map .kura')`)) throw new Error('開いたあとも、蔵の戸へ行ける');
      return ev(`({kura:${G}.kura,self:${G}.self,deals:${G}.deals})`);
    }
    if (PART === 'kura2') {
      await play(2, 'investigate', []); await tell(`document.querySelector('.ballot')`, ''); if (await ev(`!!document.querySelector('.prologue')`)) await tell(`document.querySelector('.ballot')`, 'split');
      await ballot(); await shot('ballot'); await put('.cand.c-makabe', 'makabe'); await tell('false', 'enter'); await vigil('1'); await act3(); await click('.map .kura'); await until(`document.querySelector('.prologue')`); await tell('false', 'visit'); await sleep(300);
      await play(2, 'debate', [], false); await until(`document.querySelector('.debate .banner')`); await sleep(500); await closeBanner(); await until(`document.querySelector('.dialogue')`);
      for (let n = 0; n < 30 && await ev(`!!document.querySelector('.dialogue')`); n++) { await key('Enter'); await sleep(300); await shot(`open${n}`); await key('Enter'); await sleep(250); }
      const began = Date.now(); let wired = false, cuts = 0, beaten = false;
      while (await ev(`${G}.kura.state==='shut'`)) {
        if (Date.now() - began > 170000) { await shot('STUCK'); throw new Error('論戦で、蔵が開かない'); }
        if (await ev(`!!document.querySelector('.choice')`)) { await sleep(300); await shot(`choice${cuts}`); await click('.half.ex'); await sleep(200); continue; }
        const s = await ev(`(async()=>{const E=await import('/src/engine/index.ts');const g=${G};if(!document.querySelector('.hand')||document.querySelector('.dialogue,.cut,.choice,.mondo,.prologue'))return{busy:1};const x=E.liveStatements(g).find(s=>s.id===document.querySelector('.say')?.dataset.st);if(!x)return{};return{who:x.speaker,dark:!!document.querySelector('.point.dark'),card:x.lie?E.handOf(g).findIndex(i=>E.breaks(g.case.cards[i],x))+1:0}})()`);
        if (s.busy) { if (await ev(`document.querySelector('.dialogue .wire.live')&&document.querySelector('.talkbox p').textContent.length>4`)) await shot(`phone-talk${cuts}`); if (!beaten && await ev(`!!document.querySelector('.dialogue.loud')&&!document.querySelector('.lies i:not(.torn)')`)) { beaten = true; await mondo(2); } else if (await ev(`!!document.querySelector('.prologue')`)) await tell('false', ''); else await key('Enter'); await sleep(110); continue; }
        if (s.who === 'makabe' && !wired) { wired = true; await sleep(300); await shot('phone-say'); }
        if (s.dark && s.card) { for (let m = 0; m < 3 && await ev(`!!document.querySelector('.murmur')`); m++) { try { await click('.murmur'); } catch { /* 流れて消えた */ } } await key(String(s.card)); await key(' '); cuts++; await sleep(500); } else await sleep(60);
      }
      await until(`document.querySelector('.dialogue')`); await talk0(`document.querySelector('.prologue')`); await tell('false', 'opened'); await sleep(600); await shot('after-open');
      return ev(`({kura:${G}.kura,stance:${G}.stance.makabe,broken:${G}.broken.length})`);
    }
    if (PART === 'kura4') {
      await play(2, 'investigate', ['haitani']); await tell(`document.querySelector('.ballot')`, ''); if (await ev(`!!document.querySelector('.prologue')`)) await tell(`document.querySelector('.ballot')`, 'split');
      await ballot(); const before = await ev(`${G}.self`); await put('.breakit', 'break'); await tell('false', 'break'); await kuraIs('"makabe","state":"shut"');
      if (await ev(`JSON.stringify([${G}.stance.haitani,${G}.deals.length,${G}.self<${before}])`) !== '["hostile",0,true]') throw new Error('約束を破ったことが残らない');
      await vigil('2'); await play(3, 'accuse', ['makabe'], false); await kuraIs('shut');
      await until(`document.querySelector('.vigil')`); await sleep(900); await shot('vigil3'); await click('.vigil .go'); await until(`document.querySelector('.prologue')`); await tell('false', 'call', 0); await until(`document.querySelector('.acc')`); await kuraIs('open'); // 電話から夜明け前までは、切れ目なく続く
      return ev(`({kura:${G}.kura,deals:${G}.deals})`);
    }
    if (PART === 'kura5') {
      const back = async (name, sel) => {
        await sleep(400); const a = await ev(`JSON.stringify([${G}.phase,${G}.act,${G}.kura,${G}.paid,${G}.self,${G}.deals])`);
        await cdp('Page.navigate', { url: `${URL_}/?lang=${LANG}&r=${Math.random()}` }); await until(`document.querySelector('.title .go')`, 9000, '続きから'); await sleep(600); await shot(`title-${name}`);
        await click('.title .go'); await until(`document.querySelector('${sel}')`, 9000, `続き ${name}`); await sleep(600); await shot(`back-${name}`);
        const b = await ev(`JSON.stringify([${G}.phase,${G}.act,${G}.kura,${G}.paid,${G}.self,${G}.deals])`); if (a !== b) throw new Error(`${name}: ${a} → ${b}`);
      };
      await play(1, 'investigate', ['renji']); await onto('.vigil'); await sleep(800); await click('.vigil .go');
      await until(`document.querySelector('.inv .banner')`, 15000); if (await ev(`${G}.kura||${G}.act!==1||!${G}.case.recast`)) throw new Error('二幕の始まりがおかしい');
      await play(2, 'investigate', ['hisako'], false); await onto('.ballot');
      await ballot(); await back('ballot', '.prologue'); await onto('.ballot');
      await ballot(); await put('.cand.c-renji', 'renji'); await tell('false', ''); await kuraIs('shut');
      await onto('.vigil'); await back('vigil', '.vigil'); await click('.vigil .go'); await act3();
      await back('act3', '.inv'); await play(3, 'accuse', ['makabe'], false); await until(`document.querySelector('.vigil')`); await sleep(800); await click('.vigil .go'); await until(`document.querySelector('.prologue')`); await sleep(600);
      await back('call', '.prologue'); await tell('false', 'called', 0); await until(`document.querySelector('.acc')`); await kuraIs('open');
      return ev(`({kura:${G}.kura,deals:${G}.deals})`);
    }
    // kura3：黙り通す
    const who = arg('who', 'renji'), deal = [who], pair = who === 'chiyo' || who === 'makabe' ? [] : [who];
    await play(2, 'investigate', pair); await tell(`document.querySelector('.ballot')`, ''); if (await ev(`!!document.querySelector('.prologue')`)) await tell(`document.querySelector('.ballot')`, '');
    await ballot(); await put(`.cand.c-${who}`, who); await tell('false', ''); await kuraIs('shut'); await vigil(''); await play(3, 'accuse', deal, false); await kuraIs('shut');
    await until(`document.querySelector('.vigil')`); await click('.vigil .go'); await until(`document.querySelector('.prologue')`);
    await sleep(700); await click('.skip'); await until(`document.querySelector('.choose')`, 4000, '飛ばしても、問いで止まる'); if (await ev(`!!document.querySelector('.skip')`)) throw new Error('問いを飛ばせる');
    await tell('false', 'call', 1); await until(`document.querySelector('.acc')`); await kuraIs('lost');
    LOST = who;
  }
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
  if (TRIAL2) {
    await until(`document.querySelector('.inv')`);
    /** 一手ずつ解いて進める。upto は、そこで止める幕 */
    const solve = (upto, phase) => ev(`(async()=>{const E=await import('/src/engine/index.ts');let g=${G};for(let n=0;n<200&&!(g.act===${upto}&&g.phase==='${phase}')&&g.phase!=='accuse';n++){
      if(g.pending)g=E.resolveSecret(g,'${POLICY === 'deal' ? 'deal' : 'expose'}');
      else if(g.phase==='investigate'){for(const s of g.case.acts[g.act].spots.filter(s=>s.kind==='key'))g=E.search(g,s.id).state;g=E.startDebate(g).state}
      else if(g.phase==='theory')g=E.writeGuess(g,{who:'renji',why:'money',card:'sight-renji'});
      else if(E.liesLeft(g)===0)g=E.endDebate(g);
      else{const h=E.liveStatements(g).filter(s=>s.lie).flatMap(s=>E.handOf(g).filter(c=>E.breaks(g.case.cards[c],s)).map(c=>[s.id,c]))[0];if(h)g=E.strike(g,h[0],h[1],false).state;else for(const s of E.liveStatements(g))g=E.question(g,s.id)?.state??g}}
      window.__kichu.setG(g);return g.phase+g.act})()`);
    await solve(1, 'investigate');
    // 一幕の終わりの頁と、一幕のあとの幕間
    await until(`document.querySelector('.trialend')`); await sleep(300); await click('.trialend .btn', 1); await interlude(`document.querySelector('.inv')`, '');
    await solve(1, PART === 'act2d' ? 'debate' : 'theory');
    if (PART === 'act2d') {
      await until(`document.querySelector('.debate .banner')`); await closeBanner(); await talk(`document.querySelector('.hand')`);
      const did = new Set(), began = Date.now();
      while (await ev(`${G}.phase==='debate'`)) {
        if (Date.now() - began > 110000) { await shot('STUCK'); throw new Error('論戦が進まない'); }
        const s = await ev(`(async()=>{const E=await import('/src/engine/index.ts');const g=${G};if(!document.querySelector('.hand')||document.querySelector('.dialogue,.cut,.choice,.mondo'))return{busy:1};const x=E.liveStatements(g).find(s=>s.id===document.querySelector('.say')?.dataset.st);if(!x||!document.querySelector('.point.dark'))return{};const h=E.handOf(g);return{id:x.id,near:x.near?h.findIndex(i=>x.near[i])+1:0,card:x.lie?h.findIndex(i=>E.breaks(g.case.cards[i],x))+1:0}})()`);
        if (s.busy) {
          if (await ev(`!!document.querySelector('.dialogue.loud')&&!document.querySelector('.lies i:not(.torn)')`)) await mondo(1);
          else if (await ev(`!!document.querySelector('.choice')`)) { await click('.half.ex'); await sleep(200); }
          else await key('Enter');
          await sleep(90); continue;
        }
        if (s.near && !did.has('near')) { did.add('near'); const b = await ev(`${G}.beads`); await key(String(s.near)); await key(' '); await until(`document.querySelector('.dialogue')`, 3000, '足りない札の返事'); await sleep(200); await key('Enter'); await sleep(250); await shot('near-hina'); if (await ev(`${G}.beads`) !== b) throw new Error('足りない札で数珠が減った'); await talk(`document.querySelector('.hand')`); continue; }
        if (s.near && !did.has('ask')) { did.add('ask'); await key('f'); await until(`document.querySelector('.dialogue')`, 3000, 'ひなの続きの話'); await sleep(200); await key('Enter'); await sleep(250); await shot('ask-hina'); await talk(`document.querySelector('.hand')`); continue; }
        if (s.card && did.size === 2) { for (let m = 0; m < 3 && await ev(`!!document.querySelector('.murmur')`); m++) { try { await click('.murmur'); } catch { /* 流れて消えた */ } } await key(String(s.card)); await key(' '); await sleep(500); } else await sleep(80);
      }
      if (did.size !== 2) throw new Error('ひなの発言を確かめていない');
    }
    await until(`document.querySelector('.sift')`); await sleep(700); await shot('sift');
    if (PART === 'act2d') return ev(`({phase:${G}.phase,act:${G}.act,broken:${G}.broken.length,misses:${G}.misses})`);
    if (!(await ev(`document.querySelector('.sift footer .btn.red').disabled`))) throw new Error('選ばずに疑える');
    const before = await ev(`JSON.stringify([${G}.beads,${G}.self])`);
    await click('.sift .cards button', 5); await sleep(300);
    if (PART === 'act2a') for (const [n, who] of [[0, 'renji'], [1, 'hisako']]) {
      if (n) await key(String(n + 1)); else await click('.conf', n);
      await sleep(350); await shot(`sift-pick-${who}`); await click('.sift footer .btn', 1); await until(`document.querySelector('.prologue')`); await tell('false', `aside-${who}`);
      await until(`document.querySelector('.sift')`); await sleep(900); await shot(`sift-after-${who}`);
      if (!(await ev(`document.querySelectorAll('.conf')[${n}].disabled&&${G}.asked.includes('${who}')`))) throw new Error('疑ったことが残らない');
    }
    if (PART === 'act2b') await click('.sift footer .btn', 0); else { await key('3'); await sleep(350); await shot('sift-pick-hina'); await click('.sift footer .btn', 1); }
    await until(`document.querySelector('.prologue')`);
    await tell(`document.querySelector('.whom')`, 'hina', { act2a: 0, act2b: 2, act2c: 1 }[PART]);
    if (PART === 'act2b') { await until(`document.querySelector('.whom')`); await sleep(500); await shot('whom'); await click('.whom .who7 button', 0); await until(`document.querySelector('.prologue')`); await tell('false', 'named'); }
    else { await sleep(100); if (await ev(`!!document.querySelector('.prologue')`)) await tell('false', 'ask', PART === 'act2a' ? 0 : 1); }
    await until(`document.querySelector('.trialend')`); await sleep(500); await shot('trialend2');
    if (await ev(`JSON.stringify([${G}.beads,${G}.self])`) !== before) throw new Error('疑っただけで、数珠か取り分が動いた');
    if (await ev(`JSON.stringify([${G}.picked,${G}.asked.length])`) !== { act2a: '["hina",2]', act2b: '[null,0]', act2c: '["hina",0]' }[PART]) throw new Error('頁に書いたことが残らない');
    await ev(`(()=>{navigator.clipboard.writeText=async(t)=>{window.__copied=t}})()`); await click('.trialend .btn', 0); await until(`window.__copied`); perf.report = await ev(`window.__copied.split('\\n').slice(0,6).join(' | ')`);
    await click('.trialend .btn', 1); await until(`document.querySelector('.prologue')`, 5000, '遺言の続き');
    await interlude(`document.querySelector('.inv')`, '');
    if (PART === 'act2a') { // 疑われた蓮司は、三幕でその話をする
      await closeBanner(); await until(`!document.querySelector('.banner')`); const tabs = await ev(`document.querySelectorAll('.map .tab:not(.kura)').length`); let met = false;
      for (let t = 0; t < tabs && !met; t++) { await goRoom(t); for (let n = 0; n < await ev(`document.querySelectorAll('.stand').length`) && !met; n++) { if (!(await ev(`!!document.querySelectorAll('.stand')[${n}].querySelector('.p-renji,.p-hisako')`))) continue; await click('.stand', n); await until(`document.querySelector('.asking')`); await sleep(400); await click('.topic', 0); await sleep(300); await key('Enter'); await sleep(500); await shot('grudge'); for (let m = 0; m < 5 && !met; m++) { met = await ev(`/さっきは|先ほど|earlier/.test(document.querySelector('.dialogue')?.textContent??'')`); if (!met) { await key('Enter'); await sleep(450); } } await shot('grudge2'); if (!met) throw new Error('疑ったことを、本人が覚えていない'); } }
      perf.met = met;
    }
    if (PART !== 'act2c') return ev(`({act:${G}.act,asked:${G}.asked,picked:${G}.picked})`);
    await solve(3, 'accuse');
  }
  if (MAIN && FIRST > 1) { await until(`document.querySelector('.inv')`); await play(FIRST, FIRST > 2 ? 'accuse' : 'investigate', POLICY === 'deal' ? ['renji', 'hisako'] : POLICY === 'expose' ? [] : ['soichi']); if (PART === 'let') await ev(`import('/src/engine/index.ts').then(E=>{let g=${G};for(const p of g.case.humans)g=E.sitWith(E.sitWith(g,p),p);window.__kichu.setG(g)})`); }
  else if (FIRST > 0) await ev(`(async()=>{const E=await import('/src/engine/index.ts');let g=E.newGame(${SEED}),n=0;for(let a=0;a<${FIRST};a++){for(const s of [...g.case.acts[a].spots].sort((x,y)=>(y.kind==='key')-(x.kind==='key')))g=E.search(g,s.id).state;g=E.startDebate(g).state;while(E.liesLeft(g)>0){const h=g.case.rounds[a].hand;const x=E.liveStatements(g).flatMap(s=>h.filter(i=>E.contradicts(g.case.cards[i].fact,s.claim)).map(i=>[s.id,i]))[0];g=E.strike(g,x[0],x[1],true).state;if(g.pending)g=E.resolveSecret(g,'${POLICY}'==='mix'?(n++%2?'deal':'expose'):'${POLICY}')}g=E.endDebate(g)}if(${PART === 'let'})for(const p of g.case.humans)g=E.sitWith(E.sitWith(g,p),p);window.__kichu.setG(g)})()`);
  for (let act = TRIAL2 || KURA ? 9 : FIRST; act <= LAST; act++) {
    if (PART === 'act1a') {
      await until(`document.querySelector('.inv')`);
      await ev(`import('/src/engine/index.ts').then(E=>{let g=${G};for(const s of g.case.acts[0].spots.filter(s=>s.kind==='key'))g=E.search(g,s.id).state;g=E.startDebate(g).state;for(const s of E.liveStatements(g).filter(s=>s.lie)){g=E.strike(g,s.id,E.handOf(g).find(c=>E.breaks(g.case.cards[c],s)),false).state;if(g.pending)g=E.resolveSecret(g,'expose')}window.__kichu.setG(E.endDebate(g))})`);
      await until(`document.querySelector('.trialend')`); await sleep(500); await shot('trialend-a');
      await click('.q3 .why5 button', 1); await ev(`(()=>{const c=navigator.clipboard;c.writeText=async(t)=>{window.__copied=t}})()`); // 手元のクリップボードは汚さない
      await click('.trialend .btn', 0); await until(`window.__copied?.includes(${JSON.stringify(EN ? 'A little' : '少しあった')})`, 3000, '答えを写す');
      await ev(`navigator.clipboard.writeText=()=>Promise.reject(new Error('no'))`); await click('.trialend .btn', 0); await until(`document.querySelector('.trialend .raw')`, 3000, '写せないときの控え'); await sleep(200); await shot('copy-failed');
      await click('.trialend .btn', 2); await until(`document.querySelector('.title .trial-b')`); await sleep(900); await shot('title-again'); await click('.title .trial-b');
      await until(`document.querySelector('.inv')`, 6000, '二つめは序章なしで捜査から'); await sleep(400);
      return ev(`({recast:${G}.case.recast,act:${G}.act,beads:${G}.beads})`);
    }
    if (TRIAL && PART !== 'act1b') { // 途中の区間は、その手前まで進めておく。c と f 前半の論戦、d 整理と見立て、e 後半の論戦
      await until(`document.querySelector('.inv')`);
      await ev(`import('/src/engine/index.ts').then(E=>{let g=${G};for(const s of g.case.acts[0].spots.filter(s=>s.kind==='key'))g=E.search(g,s.id).state;g=E.startDebate(g).state;if(${PART !== 'act1c'})for(const s of E.liveStatements(g))g=E.question(g,s.id)?.state??g;if(${PART !== 'act1c' && PART !== 'act1f'}){for(const s of E.liveStatements(g).filter(s=>s.lie)){g=E.strike(g,s.id,s.breakers[0],false).state;if(g.pending)g=E.resolveSecret(g,'expose')}g=E.endDebate(g)}if(${PART === 'act1e'})g=E.writeGuess(g,{who:'renji',why:'money',card:'sight-renji'});window.__kichu.setG(g)})`);
      await until(PART === 'act1d' ? `document.querySelector('.theory')` : `document.querySelector('.debate .banner')`);
    } else if (PART === 'lose' || PART === '3d') await ev(`import('/src/engine/index.ts').then(E=>{window.__kichu.setG(E.startDebate(${G}).state)})`);
    else {
    await interlude(`document.querySelector('.inv')`, act === FIRST || PART !== 'full' ? '' : `interlude${act}`, 0, PART === 'full' && MAIN && act ? ['renji', 'haitani'] : []);
    await until(`document.querySelector('.inv .banner')`); await closeBanner();
    await until(`!document.querySelector('.banner')`); await roomReady(); await sleep(500);
    await shot(`act${act + 1}-room`);
    if (act === 0) perf.room = await fps(1200);
    await click('.stand'); await until(`document.querySelector('.asking')`); await sleep(500); await shot(`act${act + 1}-ask`);
    for (const k of [0, 1]) { await click('.topic', k); await sleep(700); if (k) await shot(`act${act + 1}-talk`); await talk(`!document.querySelector('.dialogue')`); }
    await click('.topic.out'); await until(`!document.querySelector('.asking')`);
    const tabs = await ev(`document.querySelectorAll('.map .tab:not(.kura)').length`);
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
    if (PART !== 'act1d') {
    await until(`document.querySelector('.debate .banner')`); await sleep(700); await shot(`debate${act + 1}-banner`); await closeBanner();
    if (PART === 'act1b') return ev(`({phase:${G}.phase,found:${G}.found.length,ap:${G}.ap})`);
    if (PART === '3') { await talk(`document.querySelector('.hand')`); return ev(`({phase:${G}.phase,ap:${G}.ap,found:${G}.found.length})`); }
    await until(`document.querySelector('.dialogue')`); await sleep(500); await shot(`debate${act + 1}-open`); await key('Enter'); await key('Enter'); await sleep(500); await shot(`debate${act + 1}-open2`); await talk(`document.querySelector('.tut,.hand')`);
    if (act === 0 && PART !== 'act1e') { await until(`document.querySelector('.tut')`); await sleep(200); await shot('tutorial'); await key('Enter'); }
    await until(`document.querySelector('.hand')`);
    if (act === 0 && PART !== 'act1e') { perf.debate = await fps(3000); await key('f'); await sleep(200); await shot('press'); if (TRIAL) await talk(`document.querySelector('.hand')`); }
    }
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
    let cuts = 0, swats = 0, nears = 0; const again = new Set(); const began = Date.now();
    while (await ev(`['debate','theory'].includes(${G}.phase)&&${G}.act===${act}`)) {
      if (TRIAL && Date.now() - began > 120000) { await shot('STUCK'); throw new Error('論戦が進まない'); }
      if (PART === 'act1c' && nears && ['n1a', 'r1b', 'r1ai'].every((id) => again.has(id)) && await ev(`${G}.words.length`) === 2) return ev(`({misses:${G}.misses,beads:${G}.beads,words:${G}.words.length})`);
      if (PART === 'act1f' && await ev(`${G}.phase==='theory'`)) return ev(`({phase:${G}.phase,misses:${G}.misses,beads:${G}.beads,words:${G}.words.length})`);
      if (await ev(`${G}.phase==='theory'`)) { // 真壁の整理を見て、見立てを書く
        const half = await ev(`${G}.half`); let last = '';
        for (let n = 0; n < 900 && !(await ev(`!!document.querySelector('.guess')`)); n++) {
          const t = await ev(`document.querySelector('.talkbox .ghost')?.parentElement.textContent??''`);
          if (t && t !== last) { last = t; await key('Enter'); await sleep(900); await shot('board'); }
          else if (t === last || await ev(`!!document.querySelector('.talkbox .more.on')`)) await key('Enter');
          await sleep(60);
        }
        await sleep(500); await shot(`guess${half}-blank`);
        if (!(await ev(`document.querySelector('.guess footer .btn').disabled`))) throw new Error('空の見立てを書き留められる');
        await click('.who7 button', half ? 7 : await ev(`[...document.querySelectorAll('.who7 button')].findIndex(b=>b.querySelector('.p-renji'))`)); await click('.why5 button', half ? 4 : 0); await click('.why5.cards button', 2); await sleep(400); await shot(`guess${half}`);
        await click('.guess footer .btn'); await until(`document.querySelector('.theory>.dialogue')`); await sleep(500); await key('Enter'); await sleep(200); await shot(`wrote${half}`);
        await talk(`${G}.phase!=='theory'`);
        if (!half) { await until(`document.querySelector('.debate .banner')`); await sleep(700); await shot('second-banner'); await closeBanner(); await until(`document.querySelector('.dialogue')`); await talk(`document.querySelector('.hand')`); }
        if (PART === 'act1d') return { guesses: await ev(`${G}.guesses.length`), misses: await ev(`${G}.misses`), beads: await ev(`${G}.beads`) };
        cuts = 0; continue;
      }
      const st = await ev(`(async()=>{const E=await import('/src/engine/index.ts');const g=${G};if(g.phase!=='debate')return{over:1};if(E.liesLeft(g)===0)return{done:1};const x=document.querySelector('.say');const p=document.querySelector('.point.dark');if(!x||!p)return{};const s=E.liveStatements(g).find(s=>s.id===x.dataset.st);if(!s)return{};const h=E.handOf(g);const need=E.liveStatements(g).filter(q=>q.breakers&&!q.breakers.some(b=>h.includes(b))).flatMap(q=>q.breakers);const n=s.near?h.findIndex(i=>s.near[i])+1:0;return{id:s.id,word:need.includes(s.more?.gives),near:n,tip:!!s.lie&&!!s.more,card:h.findIndex(i=>E.breaks(g.case.cards[i],s))+1}})()`);
      if (st.word) { const n = await ev(`${G}.words.length`); await key('f'); await until(`document.querySelector('.dialogue')`); await sleep(300); await key('Enter'); await shot(`word-${st.id}`); await talk(`document.querySelector('.hand')`); if (await ev(`${G}.words.length`) !== n + 1) throw new Error('言質が手札に入らない'); await shot(`word-${st.id}-hand`); continue; }
      if (TRIAL && PART !== 'act1f' && st.near && nears < 3 && !again.has(`n${st.id}`)) { // 足りない札を投げても、数珠は減らない
        again.add(`n${st.id}`); nears++; const b = await ev(`${G}.beads`); await key(String(st.near)); await key(' '); await until(`document.querySelector('.dialogue')`, 3000, '足りない札の返事'); await sleep(200); await key('Enter'); await sleep(200); await shot(`near-${st.id}`); if (await ev(`${G}.beads`) !== b) throw new Error('足りない札で数珠が減った'); await talk(`document.querySelector('.hand')`); continue;
      }
      if (TRIAL && PART !== 'act1f' && st.tip && !again.has(st.id)) { // 二度問い詰めると、ひなが耳打ちする
        again.add(st.id); if (!(await ev(`!!document.querySelector('.point')`))) continue;
        await key('f'); await until(`document.querySelector('.dialogue,.aside')`, 3000, '問い詰めの返事');
        if (await ev(`!!document.querySelector('.dialogue')`)) { await talk(`document.querySelector('.hand')`); await sleep(60); await key('f'); await sleep(250); await shot(`tip-${st.id}`); }
        continue;
      }
      if (TRIAL && !st.id && !st.over && await ev(`!!document.querySelector('.dialogue')`)) { await talk(`document.querySelector('.hand')||${G}.phase!=='debate'`); continue; }
      if (st.done) { await talk(`${G}.phase!=='debate'`); if (TRIAL) continue; break; }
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
        if (await ev(`E_last()`.replace('E_last()', `(()=>{const d=document.querySelector('.dialogue.loud');return !!d&&document.querySelector('.lies i:not(.torn)')===null})()`))) { await sleep(350); await shot(`deny${slip}`); await mondo(act); }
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
  if (TRIAL && !TRIAL2) { // 一幕の終わりの頁。答えは入力でき、続きへ進める
    await until(`document.querySelector('.trialend')`); await sleep(500); await shot('trialend');
    await click('.q3 textarea'); await cdp('Input.insertText', { text: EN ? 'Not sure yet' : 'まだ分からない' }); await click('.q3 .why5 button', 0); await shot('trialend-filled');
    if (!(await ev(`document.querySelector('.q3 textarea').value.length>3`))) throw new Error('答えを書けない');
    await click('.trialend .btn', 1); await until(`document.querySelector('.prologue')`, 5000, '続きの幕間');
    return ev(`({act:${G}.act,found:${G}.found.length,guesses:${G}.guesses.length,misses:${G}.misses,beads:${G}.beads})`);
  }
  if (LAST < 2 || PART === '3d') { await until(`${G}.act===${LAST + 1}||${G}.phase==='accuse'`); return ev(`({act:${G}.act,phase:${G}.phase,self:${G}.self,misses:${G}.misses})`); }
  if (!KURA) await interlude(`document.querySelector('.acc')`, PART === 'full' ? 'dawn' : '', 0, PART === 'full' && MAIN ? ['chiyo', 'makabe'] : []);
  await until(`document.querySelector('.acc .banner')`); await closeBanner(); await until(`document.querySelector('.line7')`); await sleep(700); await shot('accuse');
  if (FAIL) {
    const wrong = await ev(`Object.keys(${G}.shares).indexOf(${G}.case.humans[0])`);
    const before = await ev(`${G}.beads`);
    await click('.line7 button', wrong); await click('.acc>.btn.red'); await sleep(900); await shot('accuse-wrong');
    await talk(`document.querySelector('.line7')`); await sleep(600);
    if (await ev(`${G}.beads`) !== before - 2) throw new Error('誤告発で数珠が減らない');
  }
  if (LOST && await ev(`!!document.querySelector('.line7 .p-${LOST}')`)) throw new Error('帰らなかった者が、告発の列にいる');
  await click('.line7 button', await ev(`Object.keys(${G}.shares).filter(p=>p!==${JSON.stringify(LOST)}).indexOf(${G}.case.ai)`)); await sleep(700); await shot('accuse-ai');
  await click('.acc>.btn.red');
  if (TRIAL2) for (let n = 0; n < 3; n++) { await until(`document.querySelector('.dialogue')`); await sleep(1500); await key('Enter'); await sleep(250); await shot(`pointed${n}`); if (n < 2) { await key('Enter'); await sleep(250); } }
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
  if (KURA && !(await ev(`!!document.querySelector('.led .kura.unreturned')`))) throw new Error('蔵のことが、結末に載らない');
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
