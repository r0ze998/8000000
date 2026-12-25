// Web 版の画面（src/）をそのまま束ね、Spawn の作品フォルダ spawn-world/ へ game.js として書き出す。
// 使い方: node spawn/build.mjs
import { build } from 'vite'; import postcss from 'postcss';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import { dirname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '..'), out = resolve(root, 'spawn-world'), gen = resolve(here, 'gen'); mkdirSync(gen, { recursive: true });
const assets = JSON.parse(readFileSync(resolve(here, 'assets.json'), 'utf8'));

// 1. CSS を規則の表にする
const media = [], rules = [], frames = {};
const split = (s) => { const o = []; let d = 0, c = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { o.push(c.trim()); c = ''; } else c += ch; } o.push(c.trim()); return o; };
const decls = (r) => r.nodes.filter((n) => n.type === 'decl').map((n) => [n.prop, n.value.replace(/\s+/g, ' ').replace(/url\('\.\.\/assets\/([^']+)\.webp'\)/g, (_, k) => `url('${assets[k].cdn}')`), ...(n.important ? [true] : [])]);
for (const f of ['../src/ui/styles.css', 'extra.css']) {
  const walk = (node, q) => node.each((n) => {
    if (n.type === 'atrule' && n.name === 'media') { let i = media.indexOf(n.params); if (i < 0) i = media.push(n.params) - 1; walk(n, [...q, i]); }
    else if (n.type === 'atrule' && /keyframes$/.test(n.name)) frames[n.params] = n.nodes.map((k) => [k.selector.replace(/\bfrom\b/, '0%').replace(/\bto\b/, '100%'), decls(k)]);
    else if (n.type === 'rule') { const d = decls(n); if (d.length) for (const s of split(n.selector)) if (!/::(?!before|after)/.test(s)) rules.push([s, q.length ? q : null, d]); }
  });
  walk(postcss.parse(readFileSync(resolve(here, f), 'utf8')), []);
}
const art = Object.fromEntries(Object.entries(assets).filter(([k]) => !k.startsWith('font/')).map(([, v]) => [v.cdn, { cdn: v.cdn, wh: v.wh }]));
const pick = (re) => Object.keys(assets).filter((k) => re.test(k)).map((k) => assets[k].cdn);
const early = pick(/^(cards\/(s\d|fs_)|items\/|people\/.*_s$|ui\/binder)/), later = pick(/^(cards\/(l\d|fl_|back)|fade\/|people\/(?!you)[a-z]+$)/);
const fade = Object.fromEntries(Object.entries(assets).filter(([k]) => k.startsWith('fade/')).map(([k, v]) => [assets['people/' + k.slice(5)].cdn, v.cdn]));
const write = (f, v) => writeFileSync(resolve(gen, f), `export default ${JSON.stringify(v)} as const as any;\n`);
write('styles.ts', { media, rules, frames, art, early, later, fade }); write('faces.ts', Object.fromEntries(Object.entries(assets).filter(([k]) => k.startsWith('font/')).map(([k, v]) => [k.slice(5), v.cdn])));

// 2. 画面と規則を1本に束ねる
const dom = resolve(here, 'dom.ts'), urls = JSON.stringify(Object.fromEntries(Object.entries(assets).filter(([k]) => !k.startsWith('font/')).map(([k, v]) => [`../assets/${k}.webp`, v.cdn])));
await build({
  root, configFile: false, logLevel: 'warn', mode: 'production', define: { __TRY__: String(!!process.env.TRY), 'process.env.NODE_ENV': '"production"' },
  resolve: { alias: [{ find: /^react-dom\/client$/, replacement: 'preact/compat/client' }, { find: /^react\/jsx-runtime$/, replacement: 'preact/jsx-runtime' }, { find: /^react(-dom)?$/, replacement: 'preact/compat' }] },
  plugins: [{ name: 'spawn-assets', enforce: 'pre', resolveId(id, from) { if (id === './scene.js') return { id, external: true }; if (id === './plates' && from?.endsWith('Stage.tsx')) return resolve(here, 'world.ts'); }, transform(code, id) { if (id.endsWith('src/ui/assets.ts')) return code.replace(/import\.meta\.glob<string>\([^;]*\);/, `${urls} as Record<string, string>;`); } }],
  build: {
    target: 'esnext', minify: false, outDir: gen, emptyOutDir: false, copyPublicDir: false, lib: { entry: resolve(here, 'main.ts'), formats: ['es'], fileName: () => 'game.js' },
    rolldownOptions: {
      transform: { jsx: { runtime: 'automatic' }, inject: {
        document: [dom, 'doc'], innerWidth: [dom, 'vw'], innerHeight: [dom, 'vh'], addEventListener: [dom, 'winOn'], removeEventListener: [dom, 'winOff'], dispatchEvent: [dom, 'winSend'],
        requestAnimationFrame: [dom, 'nextFrame'], cancelAnimationFrame: [dom, 'dropFrame'], Event: [dom, 'Ev'], KeyboardEvent: [dom, 'Ev'], HTMLInputElement: [dom, 'Input'], HTMLButtonElement: [dom, 'Button'], Image: [dom, 'Picture'], localStorage: [dom, 'shelf'], window: [dom, 'win'],
      } },
      output: { codeSplitting: false, banner: 'if (room) room.solo = true;' },
    },
  },
});
const code = readFileSync(resolve(gen, 'game.js'), 'utf8').replace(/navigator\.userActivation\?\.hasBeenActive/g, 'true').replace(/\bhostDoc\b/g, 'document').replace(/\bhostListen\b/g, 'addEventListener');
writeFileSync(resolve(out, 'game.js'), '// zeppan-island/spawn/build.mjs が書き出したもの。直すときは元の src/ と spawn/ を直す\n' + code);
writeFileSync(resolve(out, 'scene.js'), readFileSync(resolve(here, 'scene.js')));
console.log('game.js', Math.round(code.length / 1024), 'KB・規則', rules.length);
