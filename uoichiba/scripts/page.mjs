/** 遊べるページ用の一式を dist-page に作る。書体だけは Google Fonts から読む */
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const FONTS = 'https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@700&family=Zen+Kaku+Gothic+New:wght@500;700&display=swap', to = 'dist-page';
const about = '京都の魚市場を舞台にした一人用シミュレーションゲームの試作。マグロの目利き、競り相手の読み合い、競り、解体、ハモの骨切り、得意先への販売、店の育成を二十一日続けて遊ぶ。途中で閉じても続きから始まる。A playable 3D tuna auction game: appraise, read rivals, bid, cut and sell over twenty-one summer days.';
mkdirSync(to, { recursive: true }); cpSync('dist', to, { recursive: true });
writeFileSync(`${to}/index.html`, readFileSync('dist/index.html', 'utf8').replace('</title>', `</title>\n    <meta name="claude:search" content="${about}" />\n    <link rel="stylesheet" href="${FONTS}" />`)); console.log(to);
