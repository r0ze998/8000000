/** bake-cast.sh から呼ばれる。撮った PNG を webp にし、口パクとまばたきは変わった所だけを切り出す。引数：PNG の置き場 出力先 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const [T, OUT] = process.argv.slice(2), W = 1104, H = 1344, meta = `${OUT}/cels.json`;
const M = existsSync(meta) ? JSON.parse(readFileSync(meta, 'utf8')) : {};
const run = (c, a) => execFileSync(c, a, { maxBuffer: 1 << 27, stdio: ['ignore', 'pipe', 'inherit'] });
const load = (n) => { run('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${T}/${n}.png`, '-vf', `scale=${W}:${H}:flags=lanczos`, `${T}/s_${n}.png`]); return run('ffmpeg', ['-loglevel', 'error', '-i', `${T}/s_${n}.png`, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-']); };
const save = (n, out, crop = []) => run('cwebp', ['-quiet', '-q', '86', '-alpha_q', '92', '-m', '6', ...crop, `${T}/s_${n}.png`, '-o', `${OUT}/${out}.webp`]);
for (const fn of readdirSync(T).filter((f) => /^[a-z]+_[a-z]+_\.png$/.test(f)).sort()) {
  const k = fn.slice(0, -5), base = load(`${k}_`); save(`${k}_`, k); M[k] = {};
  for (const c of ['talk', 'blink']) {
    const im = load(`${k}_${c}`); let x0 = W, y0 = H, x1 = 0, y1 = 0, n = 0;
    for (let i = 0; i < im.length; i++) if (Math.abs(im[i] - base[i]) > 12) { const p = i >> 2, x = p % W, y = (p / W) | 0; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const out = `${OUT}/${k}_${c}.webp`;
    if (n < 100) { if (existsSync(out)) rmSync(out); continue; }
    x0 = Math.max(0, x0 - 5); y0 = Math.max(0, y0 - 5); x1 = Math.min(W, x1 + 6); y1 = Math.min(H, y1 + 6);
    save(`${k}_${c}`, `${k}_${c}`, ['-crop', x0, y0, x1 - x0, y1 - y0].map(String));
    M[k][c] = [x0 / W, y0 / H, (x1 - x0) / W, (y1 - y0) / H].map((v) => Math.round(v * 1e5) / 1e3);
  }
}
writeFileSync(meta, JSON.stringify(Object.fromEntries(Object.entries(M).sort()))); console.log(Object.keys(M).length, '枚');
