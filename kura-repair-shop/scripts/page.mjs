/** 公開ページ用の一式を dist-page に作る。ファイル数の上限があるので、書体だけは同じものを Google Fonts から読む */
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FONTS = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Shippori+Mincho:wght@500;700&family=Zen+Kaku+Gothic+New:wght@500;700&display=swap';
const from = 'dist', to = 'dist-page', names = { js: 'app.js', css: 'app.css' };
rmSync(to, { recursive: true, force: true });
mkdirSync(join(to, 'assets'), { recursive: true });
let html = readFileSync(join(from, 'index.html'), 'utf8');
for (const f of readdirSync(join(from, 'assets'))) {
  const src = join(from, 'assets', f);
  if (f.endsWith('.css')) { writeFileSync(join(to, 'assets', names.css), readFileSync(src, 'utf8').replace(/@font-face\{[^}]*\}/g, '')); html = html.replace(f, names.css); }
  else if (f.startsWith('index-') && f.endsWith('.js')) { cpSync(src, join(to, 'assets', names.js)); html = html.replace(f, names.js); }
  else if (f.endsWith('.js')) cpSync(src, join(to, 'assets', f));
}
writeFileSync(join(to, 'index.html'), html.replace('</title>', `</title>\n    <link rel="stylesheet" href="${FONTS}" />`));
console.log(`${to}: ${readdirSync(join(to, 'assets')).join(' ')}`);
