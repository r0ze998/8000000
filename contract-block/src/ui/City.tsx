import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { address, audit, danger, isVip, kindOf, opportunities, plotsOf, type Kind, type Plot } from '../engine';
import { Icon, Sign, Who } from './bits';
import { Face } from './faces';
import { fx } from './fx';
import { NEON, Scene, type LotLook } from './scene';
import { cr, pct } from './text';
import { pickOf } from './Tray';
import { useStore } from './store';

/** 1列に積む狭い画面では、操作の結果が出る所まで送る */
export function reveal(selector: string) {
  if (matchMedia('(max-width: 960px)').matches) requestAnimationFrame(() => document.querySelector(selector)?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
}

export function City() {
  const st = useStore(), g = st.game!, box = useRef<HTMLDivElement>(null), host = useRef<HTMLDivElement>(null), scene = useRef<Scene | null>(null), [size, setSize] = useState(''), [pts, setPts] = useState<{ x: number; y: number }[]>([]);
  const night = st.play?.mode === 'night', taped = st.play?.taped ?? [];
  useEffect(() => { const s = new Scene(host.current!); scene.current = s; s.start(); setSize('ready'); return () => { s.stop(); scene.current = null; }; }, []);
  useEffect(() => { const o = new ResizeObserver(([e]) => setSize(`${e!.contentRect.width}x${e!.contentRect.height}`)); o.observe(box.current!); return () => o.disconnect(); }, []);
  const looks = g.plots.map((p) => ({ plot: p.id, kind: st.builder?.plot === p.id ? kindOf(st.builder.draft) : p.contract ? kindOf(p.contract) : null, vip: isVip(p.id), you: p.owner === 'you', taped: !p.owner || taped.includes(p.id), busy: Math.min(1, ((night ? st.play!.flows[p.id]?.in : p.in || p.lastIn) ?? 0) / 900) }));
  const key = JSON.stringify(looks);
  useLayoutEffect(() => {
    const el = box.current!, s = scene.current; if (!s) return;
    const at = [...el.querySelectorAll<HTMLElement>('.lot')];
    setPts(at.map((l) => ({ x: l.offsetLeft + l.offsetWidth / 2, y: l.offsetTop + l.offsetHeight * 0.55 })));
    s.set((JSON.parse(key) as Omit<LotLook, 'x' | 'y' | 'w' | 'h'>[]).map((l, i) => ({ ...l, x: at[i]!.offsetLeft, y: at[i]!.offsetTop, w: at[i]!.offsetWidth, h: at[i]!.offsetHeight })), el.offsetWidth, el.offsetHeight);
  }, [key, size]);
  useEffect(() => scene.current?.setNight(night), [night, size]);
  const pair = (st.play?.mode === 'deal' ? st.play.pair : st.tray).map((t) => ({ plot: t.plot, kind: g.plots[t.plot]!.contract ? kindOf(g.plots[t.plot]!.contract!) : 'pact' as Kind })), wire = JSON.stringify(pair);
  useEffect(() => { const w = JSON.parse(wire) as typeof pair; fx.setWires(w.slice(1).map((b, i) => ({ a: w[i]!.plot, b: b.plot, ca: NEON[w[i]!.kind], cb: NEON[b.kind], hot: st.busy }))); return () => fx.setWires([]); }, [wire, st.busy]);
  const zoom = st.focus === null ? undefined : { transform: 'scale(1.09)', transformOrigin: `${12.5 + (st.focus % 4) * 25}% ${12.5 + Math.floor(st.focus / 4) * 25}%` };
  return (
    <div className={`city ${night ? 'is-night' : ''}`} ref={box} style={zoom} role="group" aria-label="4×4の街">
      <div ref={host} className="scene" aria-hidden="true" />
      <Links pts={pts} />
      {g.plots.map((p) => <Lot key={p.id} p={p} />)}
    </div>
  );
}

/** 組み込みの配線。寄りかかっている店から、呼び出される店へ伸びる。関わる店を見ているときだけ明るくなる */
function Links({ pts }: { pts: { x: number; y: number }[] }) {
  const st = useStore(), g = st.game!, eye = st.peek ?? st.sel;
  return (
    <svg className="links" aria-hidden="true">
      {g.plots.map((p) => {
        const call = (st.builder?.plot === p.id ? st.builder.draft : p.contract)?.call, a = pts[p.id], b = call && pts[call.plot];
        if (!call || !a || !b || !p.owner) return null;
        const on = eye === p.id || eye === call.plot || st.play?.flash === p.id, m = { x: (a.x + b.x) / 2 + (b.y - a.y) * 0.14, y: (a.y + b.y) / 2 - (b.x - a.x) * 0.14 };
        return <g key={p.id} className={`${call.holder} ${on ? 'is-on' : ''} ${g.plots[call.plot]!.contract ? '' : 'is-dead'}`}><path d={`M${a.x} ${a.y}Q${m.x} ${m.y} ${b.x} ${b.y}`} /><circle cx={b.x} cy={b.y} r="5" /></g>;
      })}
    </svg>
  );
}

function Lot({ p }: { p: Plot }) {
  const st = useStore(), g = st.game!, play = st.play;
  const draft = st.builder?.plot === p.id ? st.builder.draft : null, c = draft ?? p.contract, k = c && kindOf(c), breaking = play?.taped.includes(p.id) ?? false, taped = !p.owner || breaking;
  const slot = st.tray.findIndex((t) => t.plot === p.id), night = play?.mode === 'night';
  const f = play?.flows[p.id] ?? { in: 0, out: 0 }, mark = forecast(st).get(p.id), risky = p.owner && !taped && danger(g, p.owner) === 3;
  const cls = ['lot', k ? `k-${k}` : 'k-none', isVip(p.id) && 'is-vip', p.owner === 'you' && 'is-you', taped && 'is-taped', breaking && 'is-breaking', st.sel === p.id && 'is-sel', play?.flash === p.id && 'is-flash', slot >= 0 && 'in-tray', g.tip?.includes(p.id) && 'is-tip', draft && 'is-draft', mark && 'is-hit', st.drag === p.id && 'is-carried', wanted(st, p.id) && 'is-wanted'].filter(Boolean).join(' ');
  return (
    <button className={cls} data-plot={p.id} onClick={() => { st.select(p.id); reveal('.panel'); }} aria-pressed={st.sel === p.id} onPointerDown={(e) => grab(e, st, p)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') st.look(p.id); }} onPointerLeave={() => st.look(null)} onDoubleClick={() => { if (usable(p)) st.put(p.id); }}>
      <span className="lot-top">
        <span className="tag"><b>{address(p.id)}</b>{isVip(p.id) && <span className="vip">VIP</span>}{c?.call && <span className="plug" title={`${address(c.call.plot)} を組み込んでいる`}>⇢{address(c.call.plot)}</span>}{slot >= 0 && <span className="slot">{slot + 1}</span>}</span>
        {risky && p.owner !== 'you' && <span className="risky">家賃が払えない</span>}
      </span>
      {c && k ? <span className="board" key={`${c.sign}${c.version}`}><Icon kind={k} /><Sign c={c} /></span> : !taped && <span className="board blank">{p.owner === 'you' ? '更地。店を建てる' : '更地'}</span>}
      {taped && <span className="tape" key="tape">差し押さえ</span>}
      <span className="lot-foot">
        <span className="who">{p.owner && <Face id={p.owner} size={26} down={breaking} />}<Who id={p.owner} /></span>
        {night ? <span className="flow">{f.in > 0 && <span className="in">+{cr(f.in)}</span>}{f.out > 0 && <span className="out">−{cr(f.out)}</span>}</span> : p.owner && p.owner !== 'you' && !taped && <span className="vault" title="店主の手元の現金。これを超える支払いを背負わせると破綻する"><i />{cr(g.actors[p.owner].cash)}</span>}
      </span>
      {mark && <span className="mark"><b>−{cr(mark.loss)}</b>{mark.broke > 0 && <em>{mark.broke >= 1 ? '破綻' : `破綻 ${pct(mark.broke)}`}</em>}</span>}
    </button>
  );
}
const usable = (p: Plot) => !!p.contract && !!p.owner && (p.owner !== 'you' || kindOf(p.contract) === 'casino');
/** 看板をつかんで、下の枠へ運ぶ。指での操作は、画面のスクロールを優先してボタンに任せる */
function grab(e: React.PointerEvent<HTMLElement>, st: ReturnType<typeof useStore>, p: Plot) {
  if (e.pointerType === 'touch' || e.button !== 0 || st.play || !usable(p)) return;
  const x0 = e.clientX, y0 = e.clientY, board = e.currentTarget.querySelector<HTMLElement>('.board'), cls = `ghost k-${kindOf(p.contract!)}`;
  let ghost: HTMLElement | null = null;
  const slot = (ev: PointerEvent) => { const el = document.elementFromPoint(ev.clientX, ev.clientY); return el?.closest<HTMLElement>('[data-slot]') ?? el?.closest('.tray')?.querySelector<HTMLElement>('.slip.empty') ?? null; };
  const move = (ev: PointerEvent) => {
    if (!ghost) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 7 || !board) return; ghost = document.createElement('div'); ghost.className = cls; ghost.append(board.cloneNode(true)); document.body.append(ghost); st.carry(p.id); }
    ghost.style.transform = `translate(${ev.clientX}px, ${ev.clientY}px) translate(-50%, -50%) rotate(${Math.max(-9, Math.min(9, ev.movementX))}deg)`;
    const at = slot(ev); document.querySelectorAll('[data-slot]').forEach((s) => s.classList.toggle('is-over', s === at));
  };
  const up = (ev: PointerEvent) => {
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
    if (!ghost) return;
    const at = ev.type === 'pointerup' ? slot(ev) : null; ghost.remove(); document.querySelectorAll('.is-over').forEach((s) => s.classList.remove('is-over')); st.carry(null);
    if (at) st.place(p.id, Number(at.dataset.slot));
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
}

let seen: { of: unknown; marks: Map<number, { loss: number; broke: number }> } | null = null;
/** 監査が済んだら、誰がどれだけ痛むかを街の上に出す。実行する前に、盤面で結果が読める */
function forecast(st: ReturnType<typeof useStore>): Map<number, { loss: number; broke: number }> {
  const a = !st.play && st.audited ? st.report : null, g = st.game!;
  if (a && typeof a !== 'string' && st.branch !== null) {
    const o = pickOf(a, st.branch), at = (id: string) => st.tray.find((t) => g.plots[t.plot]!.owner === id)?.plot ?? g.plots.find((q) => q.owner === id)?.id;
    return new Map(o.hits.flatMap((h) => { const q = at(h.id); return q === undefined ? [] : [[q, { loss: h.amount, broke: o.broke.includes(h.id) ? 1 : 0 }] as const]; }));
  }
  if (seen?.of === a && a) return seen.marks;
  const marks = new Map<number, { loss: number; broke: number }>();
  if (a && typeof a !== 'string') for (const d of a.damage) {
    const plot = st.tray.find((t) => g.plots[t.plot]!.owner === d.id)?.plot ?? plotsOf(g, d.id)[0]?.id;
    if (plot !== undefined) marks.set(plot, { loss: Math.max(...a.outcomes.map((o) => o.hits.find((h) => h.id === d.id)?.amount ?? 0)), broke: a.outcomes.reduce((n, o) => n + (o.broke.includes(d.id) ? o.p : 0), 0) });
  }
  seen = { of: a, marks };
  return marks;
}
/** 案内中に、次に押す区画を光らせる */
function wanted(st: ReturnType<typeof useStore>, plot: number): boolean {
  if (st.play) return false;
  if (st.lesson === 0 && !st.tray.length) return lessonDeal(st)?.some((x) => x.plot === plot) ?? false;
  return st.lesson === 1 && !st.builder && st.home === plot;
}

/** 景色だけの小窓。競売と表紙で使う */
export function View({ looks, zoom = 1, open }: { looks: (w: number, h: number) => LotLook[]; zoom?: number; open?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), make = useRef(looks); make.current = looks;
  useEffect(() => {
    const el = ref.current!, s = new Scene(el, open), fit = () => { const w = el.clientWidth / zoom, h = el.clientHeight / zoom; if (w && h) s.set(make.current(w, h), w, h, zoom); };
    s.setNight(!!open); fit(); s.start();
    const o = new ResizeObserver(fit); o.observe(el);
    return () => { o.disconnect(); s.stop(); };
  }, [zoom, open]);
  return <div ref={ref} className="view scene" aria-hidden="true" />;
}

let cache: { key: string; steps: { plot: number; stake: number }[] | null } | null = null;
/** 最初の1手に薦める2軒。勝っても負けても増え、しかも負けると保険屋が払い切れなくなる額を選ぶ */
export function lessonDeal(st: ReturnType<typeof useStore>) {
  const g = st.game!, key = `${g.seed}:${g.turn}:${g.nextId}`;
  if (cache?.key === key) return cache.steps;
  const pair = opportunities(g, 'you').find((o) => o.steps.length === 2 && o.worst > 0)?.steps ?? null;
  let best = pair, score = -1;
  if (pair) {
    const bet = g.plots[pair[1]!.plot]!.contract!.entry;
    for (let stake = bet.min; stake <= bet.max; stake += 10) {
      const steps = [pair[0]!, { ...pair[1]!, stake }], a = audit(g, 'you', steps);
      if (typeof a === 'string' || a.worst < 10) continue;
      const v = a.pBreak * 1000 + a.ev;
      if (v > score) { score = v; best = steps; }
    }
  }
  cache = { key, steps: best };
  return best;
}
