/** 遊べるページ用の一式を dist-page に作る。書体だけは Google Fonts から読む */
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const FONTS = 'https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@700&family=Zen+Kaku+Gothic+New:wght@500;700&display=swap', to = 'dist-page'; rmSync(to, { recursive: true, force: true }); cpSync('dist', to, { recursive: true });
writeFileSync(`${to}/index.html`, readFileSync('dist/index.html', 'utf8').replace('</title>', `</title>\n    <meta name="claude:search" content="昭和三十九年の京都の路地で、飴屋を二十八日ひらく3Dの経営シミュレーション。色の棒で柄を組み、つかんで引いて伸ばし、切ると断面に自分の柄が出る。棚に並べ、値を付け、客に売り、家賃を払う。A playable 3D shop sim about patterned rock candy (kumiame, kintaro-ame) in 1964 Kyoto." />\n    <link rel="stylesheet" href="${FONTS}" />`)); console.log(to);
