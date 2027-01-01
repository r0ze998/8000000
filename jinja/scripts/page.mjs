/** 遊べるページ用の一式を dist-page に作る。書体だけは Google Fonts から読む */
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const FONTS = 'https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@700&family=Zen+Kaku+Gothic+New:wght@500;700&display=swap', to = 'dist-page'; rmSync(to, { recursive: true, force: true }); cpSync('dist', to, { recursive: true });
writeFileSync(`${to}/index.html`, readFileSync('dist/index.html', 'utf8').replace('</title>', `</title>\n    <meta name="claude:search" content="神社を一から作るゲームの、遊びの芯を三つ触り比べるページ。人の足を読む、景を組む、土地を読む。Three small 3D prototypes for a Kyoto shrine-building sim: reading footfall, composing views, reading the land." />\n    <link rel="stylesheet" href="${FONTS}" />`)); console.log(to);
