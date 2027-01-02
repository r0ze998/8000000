/** 遊べるページ用の一式を dist-page に作る。書体だけは Google Fonts から読む */
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const FONTS = 'https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@700&family=Zen+Kaku+Gothic+New:wght@500;700&display=swap', to = 'dist-page'; rmSync(to, { recursive: true, force: true }); cpSync('dist', to, { recursive: true });
writeFileSync(`${to}/index.html`, readFileSync('dist/index.html', 'utf8').replace('</title>', `</title>\n    <meta name="claude:search" content="神社を一から作るシミュレーションゲーム。石と木だけの森に祠を建て、灯籠や縁台を据えて人の歩く道を読み、知らない二人が話せる夕べをつくる。途中で保存できる。A 3D Kyoto shrine-building sim: read how people walk, place lanterns and benches so strangers meet, with saving." />\n    <link rel="stylesheet" href="${FONTS}" />`)); console.log(to);
