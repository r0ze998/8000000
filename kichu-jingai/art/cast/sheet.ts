import { PERSON_IDS } from '../../src/engine';
import { castSvg, FLIP, type CastId } from './cast';
import type { Cel, Expr } from './head';

const q = new URLSearchParams(location.search);
const xs = (q.get('x')?.split(',') ?? ['normal']) as Expr[], ps = (q.get('p')?.split(',') ?? PERSON_IDS) as CastId[];
const cels = (q.get('cel')?.split(',') ?? ['']) as Cel[];
document.body.style.cssText = `margin:0;background:${q.get('bg') ?? 'linear-gradient(120deg,#1b1330,#3a1c34)'}`;
const url = (p: CastId, x: Expr, c: Cel) => `data:image/svg+xml,${encodeURIComponent(castSvg(p, x, c))}`;
document.body.innerHTML = `<div style="display:grid;grid-template-columns:repeat(${q.get('c') ?? ps.length * cels.length},1fr)">${xs.map((x) => ps.map((p) => cels.map((c) => `<img style="width:100%;transform:scaleX(${FLIP.has(p) ? -1 : 1})" src="${url(p, x, c)}">`).join('')).join('')).join('')}</div>`;
