/** 手を動かす代わりの自動の職人。テストと、釣り合いの確認だけに使う */
import type { FormId, StepId, ToolId } from '../engine';
import { FINISHES, STEPS, kindOf } from '../engine/data';
import { flawsOf, needOf, readTrace, traceOf, type Trace } from '../engine/route';
import { appraise } from '../engine/score';
import type { Craft, Past, Cause, Result, StepId as Step, Truth } from '../engine/types';
import { Session, radiusOf, scorch } from './session';
import { normalAt, uvOf, type V3 } from './surface';

const gear = { brush: false, fude: false };
export function workStep(s: Session, how: 'careful' | 'rough') {
  const step = s.now!, o: V3 = [0, 0, 0], n: V3 = [0, 0, 0], n0: V3 = [0, 0, 0], q: V3 = [0, 0, 0];
  let at = 0; const care = how === 'careful';
  /** 跡の地図の上だけを、順に触れる */
  const zone = (c: 0 | 1, tool: ToolId, min: number) => { const z = s.zone; if (!z) return; const { px, py, pz } = s.atlas, step = Math.max(3, Math.round(radiusOf(s.now!, tool, gear) * 90)); for (let y = 0; y < 768; y += step) for (let x = 0; x < 768; x += step) { const i = y * 768 + x; if (z[i * 2 + c]! < min || s.need(s.now!, i, tool) < 0.1 || s.now === null) continue; s.lift(); s.touch(tool, [px[i]!, py[i]!, pz[i]!], [NaN, 0, 0], [x / 768, y / 768], gear, (at += care ? 0.2 : 0.02)); } };
  const line = (tool: ToolId, wobble: number, only?: number) => {
    for (const p of s.broken.paths) {
      if (only !== undefined && p !== s.broken.paths[only]) continue;
      s.lift(); let was: V3 | null = null; const pa = s.shape.patches[p.patch]!;
      p.line.forEach(([a, t], i) => { const w = wobble * Math.sin(i * 0.9); pa.pos(a, t, o); pa.pos(a + 0.01, t, q); const l = Math.hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]) / 0.01; a += (w * 0.7) / l; t = Math.min(1, t + (w * 0.7) / 1.2); pa.pos(a, t, o); normalAt(pa, a, t, n); if (care && s.ink < 0.45) { s.lift(); if (was) s.touch(tool, was, n, uvOf(pa, a, t), gear, at, s.kind === 'scroll' || s.kind === 'screen'); } at += was ? Math.hypot(o[0] - was[0], o[1] - was[1], o[2] - was[2]) / (care ? 0.7 : 2.6) : 0.05; was = [...o]; s.touch(tool, o, n, uvOf(pa, a, t), gear, at, s.kind === 'scroll' || s.kind === 'screen'); });
    }
  };
  /** 面をくまなく撫でる。over なら、きれいになった所もこすり続ける */
  const sweep = (tool: ToolId, rounds: number, stop: number, over: boolean) => {
    const r = radiusOf(step, tool, gear);
    for (let k = 0; k < rounds && s.progress() < stop; k++) for (const pa of s.shape.patches) {
      if (!pa.scored) continue;
      const nt = Math.ceil(1.9 / r) + 2, ns = Math.ceil(3.9 / r) + 2;
      for (let j = 0; j <= nt; j++) { s.lift(); for (let i = 0; i <= ns; i++) {
        const a = i / ns, t = (j + (k % 2) * 0.5) / nt; if (t > 1) continue;
        pa.pos(a, t, o); normalAt(pa, a, t, n);
        const uv = uvOf(pa, a, t);
        if (!over && step !== 'press' && step !== 'coat' && step !== 'tea') { const x = Math.min(767, Math.floor(uv[0] * 768)), y = Math.min(767, Math.floor(uv[1] * 768)); if (s.mask[(y * 768 + x) * 4]! < 14) { s.lift(); continue; } }
        s.touch(tool, o, n, uv, gear, (at += 0.2));
      } }
    }
  };
  const act: Record<StepId, () => void> = {
    dust: () => { sweep('brush', care ? 8 : 2, 0.93, false); if (care) sweep('cloth', 30, 0.985, false); }, stain: () => sweep('cloth', care ? 40 : 14, care ? 0.985 : 2, !care), polish: () => sweep('stone', care ? 40 : 16, care ? 0.985 : 2, !care),
    rust: () => { if (care) { sweep('stone', 3, 0.7, false); sweep('brush', 60, 0.985, false); } else sweep('stone', 14, 2, true); },
    fit: () => s.shards.forEach((_, i) => { const m = s.broken.pieces[i]!.mesh!; for (let v = 0; v < m.wall.length && s.shards[i]!.glue < 1; v += 3) if (m.wall[v]! > 0.5 && m.wall[v]! < 1.5) s.paste(i, [m.position[v * 3]!, m.position[v * 3 + 1]!, m.position[v * 3 + 2]!]); s.drop(i, care ? 0.15 : 0.9); }),
    sabi: () => { for (let k = 0; k < (care ? 3 : 1) && s.progress() < 1; k++) line('hera', care ? 0 : 0.045); }, migaki: () => { for (let k = 0; k < (care ? 8 : 1) && s.progress() < 1; k++) line('stone', 0); }, jiku: () => s.shards.forEach((_, i) => s.drop(i, care ? 0.15 : 0.9)),
    urushi: () => { line('fude', care ? 0 : 0.045); if (!care || s.progress() > 0.985) return; /* 引き残した所だけを足す。埋めた欠けは、面で引く */ const { px, py, pz } = s.atlas; for (let y = 0; y < 768; y += 9) for (let x = 0; x < 768; x += 9) { const i = y * 768 + x; if (s.near[i]! > 0.03 || s.need('urushi', i, 'fude') < 0.5) continue; s.lift(); s.touch('fude', [px[i]!, py[i]!, pz[i]!], [NaN, 0, 0], [x / 768, y / 768], gear, (at += 0.2)); } },
    makie: () => line('fude', care ? 0 : 0.045), lining: () => line('fude', care ? 0 : 0.12),
    togi: () => { for (let k = 0; k < (care ? 4 : 1); k++) line('stone', 0); }, maki: () => { for (let k = 0; k < (care ? 8 : 1); k++) line('powder', 0); },
    press: () => sweep('brush', care ? 12 : 1, 0.99, true), coat: () => sweep('fude', care ? 12 : 1, 0.99, true), tea: () => sweep('cloth', care ? 12 : 1, 0.99, true),
    toku: () => { for (let k = 0; k < (care ? 26 : 4) && s.progress() < 1; k++) { if (s.kind !== 'lacquer') zone(0, 'cloth', 40); zone(0, s.kind === 'lacquer' ? 'cloth' : 'blade', 40); } }, hagi: () => { for (let k = 0; k < (care ? 26 : 4) && s.progress() < 1; k++) zone(0, 'blade', 20); },
    katame: () => { for (let k = 0; k < (care ? 14 : 2) && s.progress() < 1; k++) zone(1, 'fude', 40); }, tome: () => { for (let k = 0; k < (care ? 3 : 1) && s.progress() < 1; k++) line('fude', care ? 0 : 0.045, s.broken.paths.length - 1); }, koku: () => { for (let k = 0; k < (care ? 6 : 1) && s.progress() < 1; k++) zone(1, 'hera', 110); },
    care: () => { if (s.trace?.worn === 'open' && s.kind !== 'metal') line('fude', 0); else sweep(s.kind === 'metal' ? 'brush' : 'cloth', 30, 0.99, false); },
    haku: () => { const pa = s.shape.patches[0]!, n = care ? 140 : 40; for (let k = 0; k < (care ? 6 : 2) && s.progress() < 0.99; k++) for (let j = 0; j < n / 2; j++) for (let i = 0; i < n; i++) { const a = 0.55 + (0.45 * i) / n, t = 0.4 + (0.6 * j) / (n / 2); pa.pos(a, t, o); if (scorch(o[0], o[1]) < (care ? 0.7 : 0.01)) continue; normalAt(pa, a, t, n0); s.lift(); s.touch('fude', o, n0, uvOf(pa, a, t), gear, (at += 0.1)); } },
  };
  act[step]();
}
/** 来歴のある品を、読みどおりに直す。plan を渡さなければ、来歴に要る手をすべて施す */
export function workTrue(form: FormId, seed: number, truth: Truth, how: 'careful' | 'rough', skip: readonly Step[] = [], old: 'keep' | 'redo' = 'redo'): { result: Result; session: Session; marks: Partial<Record<Step, Craft>> } {
  const kind = kindOf(form), want = [needOf(kind, truth.cause as Cause), needOf(kind, truth.past as Past)].filter((q): q is Step => !!q && !skip.includes(q) && !(q === 'hagi' && old === 'keep'));
  const t: Trace = { ...readTrace(traceOf({ form, step: 0, truth, read: {}, did: [], old })), plan: want }, s = new Session(form, seed, 0, null, undefined, t), marks: Partial<Record<Step, Craft>> = {};
  for (let guard = 0; guard < 12 && s.now; guard++) { const st = s.now; workStep(s, how); marks[st] = s.judge(); s.close(); }
  const did = s.trace!.did, base = { form, truth, did, old, soft: false, vain: false };
  return { result: appraise({ ...base, marks, found: false, read: truth }, FINISHES[kind][0]!, { want: null, weigh: null, richGold: false }), session: s, marks: Object.assign(marks, { flaws: flawsOf(base) }) };
}
export function workAll(form: FormId, seed: number, how: 'careful' | 'rough'): Result {
  const s = new Session(form, seed), marks: Parameters<typeof appraise>[0]['marks'] = {};
  for (const st of STEPS[kindOf(form)]) { workStep(s, how); marks[st] = s.judge(); s.close(); }
  return appraise({ form, marks, found: false }, FINISHES[kindOf(form)][0]!, { want: null, weigh: null, richGold: false });
}
