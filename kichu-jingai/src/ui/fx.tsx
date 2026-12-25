import { useEffect, useRef } from 'react';
import { useSettings } from './settings';

type Kind = 'ember' | 'petal' | 'sakura' | 'dust' | 'rain' | 'snow';
interface P { x: number; y: number; z: number; a: number; s: number; v: number; w: number }

/** 火の粉・花びら・塵・雨。絵の手前を漂わせて奥行きを出す */
export function Motes({ kind, n = 40 }: { kind: Kind; n?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { calm } = useSettings();
  useEffect(() => {
    const cv = ref.current, g = cv?.getContext('2d');
    if (!cv || !g || calm) return;
    const W = cv.width, H = cv.height;
    const make = (): P => ({ x: Math.random() * W, y: Math.random() * H, z: 0.35 + Math.random() ** 2 * 1.3, a: Math.random() * 6.28, s: (Math.random() - 0.5) * 0.03, v: 0.4 + Math.random() * 0.8, w: Math.random() * 6.28 });
    const ps = Array.from({ length: n }, make);
    let id = 0, last = performance.now();
    const tick = (now: number) => {
      const k = Math.min(3, (now - last) / 16.7); last = now;
      g.clearRect(0, 0, W, H);
      for (const p of ps) {
        p.w += 0.02 * k; p.a += p.s * k;
        if (kind === 'ember') { p.y -= p.v * p.z * 1.5 * k; p.x += Math.sin(p.w) * 0.6 * k; }
        else if (kind === 'snow') { p.y += p.v * p.z * 1.3 * k; p.x += Math.sin(p.w * 0.6) * 0.7 * p.z * k; }
        else if (kind === 'petal' || kind === 'sakura') { p.y += p.v * p.z * 1.1 * k; p.x += (Math.sin(p.w) * 0.8 - 0.5) * p.z * k; }
        else if (kind === 'dust') { p.y -= p.v * 0.12 * k; p.x += Math.sin(p.w * 0.5) * 0.18 * k; }
        else { p.y += (17 + p.z * 9) * k; p.x -= 3.4 * k; }
        if (p.y < -20) { p.y = H + 15; p.x = Math.random() * W; } if (p.y > H + 20) { p.y = -15; p.x = Math.random() * W; } if (p.x < -20) p.x = W + 15; if (p.x > W + 20) p.x = -15;
        if (kind === 'rain') { g.strokeStyle = `rgba(214,206,240,${0.07 + p.z * 0.11})`; g.lineWidth = p.z; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + 5 * p.z, p.y - 34 * p.z); g.stroke(); }
        else if (kind === 'snow') { g.fillStyle = `rgba(244,247,255,${0.35 + p.z * 0.3})`; g.beginPath(); g.arc(p.x, p.y, 1.7 * p.z, 0, 6.29); g.fill(); }
        else if (kind === 'petal' || kind === 'sakura') {
          const r = 7 * p.z; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.scale(1, 0.35 + Math.abs(Math.sin(p.w)) * 0.65);
          const f = g.createLinearGradient(-r, -r, r, r); const pink = kind === 'sakura'; f.addColorStop(0, pink ? '#fff4f4' : '#ff5a5a'); f.addColorStop(0.5, pink ? '#ffcdd6' : '#d00f2a'); f.addColorStop(1, pink ? '#d98a9c' : '#56020f'); g.fillStyle = f; g.globalAlpha = p.z > 1.2 ? 0.6 : 0.92;
          g.beginPath(); g.moveTo(0, r); g.bezierCurveTo(-r * 1.3, r * 0.2, -r * 0.8, -r * 1.1, 0, -r * 0.75); g.bezierCurveTo(r * 0.8, -r * 1.1, r * 1.3, r * 0.2, 0, r); g.fill(); g.restore();
        } else {
          const e = kind === 'ember', r = (e ? 2.4 : 1.3) * p.z, tw = 0.55 + Math.sin(p.w * 3) * 0.45, f = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
          f.addColorStop(0, e ? `rgba(255,226,170,${tw})` : `rgba(255,236,206,${tw * 0.5})`); f.addColorStop(0.25, e ? `rgba(255,96,44,${tw * 0.8})` : `rgba(255,220,180,${tw * 0.16})`); f.addColorStop(1, 'rgba(255,40,30,0)');
          g.fillStyle = f; g.fillRect(p.x - r * 4, p.y - r * 4, r * 8, r * 8);
        }
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [kind, n, calm]);
  return <canvas ref={ref} className="motes" width={1200} height={675} aria-hidden />;
}
