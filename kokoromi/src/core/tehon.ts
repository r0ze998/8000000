/** 手本の柄。真似てもいいし、崩してもいい */
import { CELLS, blank, type Design, type Ink, type Wish } from './kumi';
const fill = (f: (x: number, y: number, l: number, a: number) => Ink | null, rim: Ink): Design => { const d = blank(); d.rim = rim; CELLS.forEach((c, i) => { const k = f(c.x, c.y, Math.hypot(c.x, c.y), Math.atan2(c.y, Math.abs(c.x))); if (k) d.cells[i] = k; }); return d; };
export const TEHON: Record<Wish | 'hana', Design> = {
  sun: fill((_x, _y, l, a) => (l < 0.38 ? 'yellow' : Math.cos(a * 6 + Math.PI) > -0.2 && l < 0.95 ? 'red' : null), 'red'),
  sea: fill((x, y) => (y < -0.28 + Math.sin(x * 7) * 0.12 ? 'blue' : y > -0.1 + Math.sin(x * 7) * 0.12 && y < 0.1 + Math.sin(x * 7) * 0.12 ? 'blue' : Math.hypot(x - 0.3, y - 0.52) < 0.2 ? 'red' : null), 'blue'),
  face: fill((x, y) => (Math.hypot(Math.abs(x) - 0.36, y - 0.16) < 0.13 ? 'black' : y < -0.28 && y > -0.56 && Math.abs(x) < 0.32 ? 'red' : Math.hypot(Math.abs(x) - 0.62, y + 0.18) < 0.13 ? 'pink' : null), 'pink'),
  hana: fill((_x, _y, l, a) => (l < 0.2 ? 'yellow' : l < 0.78 && Math.cos((a - Math.PI / 2) * 5) > -0.35 ? 'pink' : l > 0.8 ? 'green' : null), 'green'),
};
