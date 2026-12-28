// 紹介サイトを組む。site/ に、アプリと同じ規約のページと印を足すだけで、アプリ本体は入れない
// 使い方: node scripts/build-site.js → site-dist/

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'site-dist');
const SHARED = ['terms.html', 'privacy.html', 'contact.html', 'pages.css', 'icon.svg', 'icon-192.png', 'icon-512.png'];

// ストアに並んだら、公開ページのアドレスを入れる。公式の印は、開ける先があるときだけ使える決まり（docs/DESIGN.md）
// 見本を見るときは STORE_PREVIEW=1 を付けて動かす
const STORES = [
  { url: '', badge: 'app-store.svg', size: [109, 40], device: 'iPhone', name: 'App Store', alt: 'App Storeからダウンロード' },
  { url: '', badge: 'google-play.png', size: [135, 40], device: 'Android', name: 'Google Play', alt: 'Google Playで手に入れよう' }
].map(store => ({ ...store, url: store.url || (process.env.STORE_PREVIEW ? '#preview' : '') }));

const storeItem = ({ url, badge, size: [width, height], device, name, alt }) =>
  url
    ? `<li><a href="${url}"><img src="img/${badge}" width="${width}" height="${height}" alt="${alt}" /></a></li>`
    : `<li><small>${device}</small>${name}</li>`;

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'site'), OUT, { recursive: true });
SHARED.forEach(name => fs.copyFileSync(path.join(ROOT, 'public', name), path.join(OUT, name)));

// 紹介サイトの規約ページにだけ、使い方とFAQへの導線を足す。アプリの public/ は変えない
const SITE_NAV = `<nav class="site-nav" aria-label="サイト内">
        <a href="./">トップ</a>
        <a href="guide.html">使い方</a>
        <a href="faq.html">よくある質問</a>
        <a href="contact.html">お問い合わせ</a>
        <a href="privacy.html">プライバシーポリシー</a>
        <a href="terms.html">利用規約</a>
      </nav>`;
const SITE_NAV_STYLE = `<style>
      .site-nav { display: flex; flex-wrap: wrap; gap: 0 20px; margin: 8px 0 24px; font-size: 14px; }
      .site-nav a { display: inline-block; padding: 8px 0; }
      @media (max-width: 699px) {
        .site-nav, main > footer { display: grid; grid-template-columns: 1fr 1fr; gap: 0 16px; }
      }
    </style>`;
['terms.html', 'privacy.html', 'contact.html'].forEach(name => {
  const file = path.join(OUT, name);
  const html = fs.readFileSync(file, 'utf8')
    .replace('</head>', `    ${SITE_NAV_STYLE}\n  </head>`)
    .replace('<p><a href="./">8000000 に戻る</a></p>', `<p><a href="./">8000000 に戻る</a></p>\n      ${SITE_NAV}`)
    .replace(
      /<footer>[\s\S]*?<\/footer>/,
      `<footer>
        <a href="./">トップ</a>
        <a href="guide.html">使い方</a>
        <a href="faq.html">よくある質問</a>
        <a href="contact.html">お問い合わせ</a>
        <a href="privacy.html">プライバシーポリシー</a>
        <a href="terms.html">利用規約</a>
      </footer>`
    );
  fs.writeFileSync(file, html);
});

const page = path.join(OUT, 'index.html');
const list = `<ul class="stores">${STORES.map(storeItem).join('')}</ul>`;
fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replaceAll('<!-- stores -->', list));
STORES.filter(store => store.url).forEach(({ badge }) => fs.copyFileSync(path.join(ROOT, 'store', 'badges', badge), path.join(OUT, 'img', badge)));

// 招かれた人が島を見るページ。アプリの立体をそのまま使う
require('esbuild').buildSync({
  entryPoints: { shima: path.join(ROOT, 'src/share/index.tsx') },
  outdir: path.join(OUT, 'shima'),
  bundle: true,
  minify: true,
  target: ['es2020', 'safari16'],
  loader: { '.woff': 'empty', '.woff2': 'file' },
  assetNames: 'fonts/[name]-[hash]',
  define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}' },
  legalComments: 'linked',
  logLevel: 'warning'
});
