/** 遊べるページ用の一式を dist-page に作る。書体だけは Google Fonts から読む */
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const FONTS = 'https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@700&family=Zen+Kaku+Gothic+New:wght@500;700&display=swap', to = 'dist-page'; rmSync(to, { recursive: true, force: true }); cpSync('dist', to, { recursive: true });
writeFileSync(`${to}/index.html`, readFileSync('dist/index.html', 'utf8').replace('</title>', `</title>\n    <meta name="claude:search" content="京都の仕事を題材にしたシミュレーションゲームの試作を三つ触り比べるページ。魚市場の仲卸（目利き・競り・マグロの解体）、路地の飴屋（組み飴）、神社の再興（掃除・修理・夕の灯り）。Three playable 3D prototypes: tuna auction, pattern candy, shrine restoration." />\n    <link rel="stylesheet" href="${FONTS}" />`)); console.log(to);
