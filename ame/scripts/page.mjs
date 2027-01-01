/** 遊べるページ用の一式を dist-page に作る。名前を固定し、書体だけは Google Fonts から読む */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

const FONTS = 'https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@700&family=Zen+Kaku+Gothic+New:wght@500;700&display=swap', from = 'dist', to = 'dist-page', names = { js: 'app.js', css: 'app.css' };
rmSync(to, { recursive: true, force: true }); mkdirSync(`${to}/assets`, { recursive: true }); let html = readFileSync(`${from}/index.html`, 'utf8');
for (const f of readdirSync(`${from}/assets`)) { const n = names[f.split('.').pop()] ?? f; copyFileSync(`${from}/assets/${f}`, `${to}/assets/${n}`); html = html.replace(f, n); }
writeFileSync(`${to}/index.html`, html.replace('</title>', `</title>\n    <meta name="claude:search" content="縁日の夜店で熱い飴を引っぱり、平たくし、鋏で切り、染めて、目を二つ入れると、作った形のまま歩いて逃げていく飴細工のゲームの試作。3Dで、提灯の並ぶ京都の夜。Candy sculpting toy: pull hot amezaiku candy and it walks away." />\n    <link rel="stylesheet" href="${FONTS}" />`)); console.log(to, readdirSync(`${to}/assets`).join(' '));
