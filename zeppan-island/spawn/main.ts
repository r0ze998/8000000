/** Spawn の入口。保存を読み終えてから、いつもの画面を立ち上げる */
import RULES from './gen/styles';
import { Ev, doc, frame, unpack, winSend } from './dom';

declare const on: (t: 'frame', f: (now: number, dt: number) => void) => void;
declare const spawn: (o: Record<string, unknown>) => { text: string };
declare const hostListen: (t: string, f: (e: { key: string; type: string; preventDefault?: () => void }) => void) => void;
declare const pointer: { x: number; y: number; touch?: boolean };

/** 起きた失敗は握りつぶさず、画面の上に一度だけ出す */
let told: { text: string } | null = null;
const tell = (e: unknown) => { const t = e instanceof Error ? `${e.message}\n${e.stack ?? ''}`.slice(0, 900) : String(e); if (!told) told = spawn({ style: 'position:absolute;left:8px;right:8px;top:8px;z-index:999;padding:10px;background:#7a1410;color:#fff;font-size:13px;white-space:pre-wrap;', text: t }); };

declare const canvas: { cutouts?: number[][]; safeArea: number[] };
const cv = canvas;
declare const __TRY__: boolean;
let jump: ((k: string) => boolean) | null = null;
let n = 0, sum = 0, cost = 0, worst = 0;
const clockIn = (dt: number, ms: number) => { n++; sum += dt; cost += ms; worst = Math.max(worst, ms); if (sum > 2) { (globalThis as { note?: (s: string) => void }).note?.(`${Math.round(n / sum)}fps 平均${(cost / n).toFixed(1)}ms 最大${worst.toFixed(0)}ms`); n = sum = cost = worst = 0; } };
let was = '', ready = false, redraw: (() => void)[] = [];
hostListen('keydown', (e) => { if (!ready || jump?.(e.key)) return; const v = new Ev('keydown', { key: e.key, isTrusted: true, target: doc.activeElement }); winSend(v); if (v.defaultPrevented) e.preventDefault?.(); if (e.key === 'Enter' && doc.activeElement !== doc.body) (doc.activeElement as { click(): void }).click(); });
hostListen('pointerdown', () => { if (ready) winSend(new Ev('pointerdown')); });
on('frame', (_now, dt) => { if (!ready || told) return; const px = pointer.x, py = pointer.y, at = px + ',' + py, moved = at !== was; was = at; try { const t0 = performance.now(); for (const f of redraw.splice(0)) f(); frame(dt, !!pointer.touch, moved, px, py); if (__TRY__) clockIn(dt, performance.now() - t0); } catch (e) { tell(e); } });

void (async () => {
  try {
    await unpack(['zeppan.save', 'zeppan.settings', 'zeppan.muted']);
    const [{ createElement, options }, { createRoot }, { App }] = await Promise.all([import('preact'), import('react-dom/client'), import('../src/ui/App')]);
    (options as { debounceRendering?: (f: () => void) => void }).debounceRendering = (f) => { redraw.push(f); };   // 描き直しはフレームの中で行い、失敗も拾う
    createRoot(doc.body as unknown as Element).render(createElement(App as never, null) as never); ready = true;
    if (__TRY__) { const b = spawn({ style: 'position:absolute;right:4px;bottom:4px;z-index:900;font-size:11px;color:#fff;background:#0008;white-space:pre;pointer-events:none;', text: '' }); (globalThis as { note?: (s: string) => void }).note = (t) => { b.text += t + '\n'; }; }
    if (__TRY__) (globalThis as { note?: (s: string) => void }).note?.('切り欠き ' + JSON.stringify((globalThis as unknown as { canvas: { cutouts: unknown; safeArea: unknown } }).canvas?.cutouts ?? cv.cutouts) + ' 安全域 ' + JSON.stringify(cv.safeArea));
    if (__TRY__) jump = (await import('./try')).jump;
    // よく使う絵を、見えない所で先に取り寄せておく
    const ahead = (list: string[], w: number, h: number) => spawn({ style: 'position:absolute;left:0;top:0;width:2px;height:2px;overflow:hidden;opacity:.01;pointer-events:none;', text: '', children: list.map((u) => ({ style: `position:absolute;left:0;top:0;width:${w}px;height:${h}px;background:url('${u}') center / cover;`, text: '' })) });
    setTimeout(() => ahead(RULES.early, 90, 126), 800); setTimeout(() => ahead(RULES.later, 300, 420), 3000);
  } catch (e) { tell(e); }
})();
