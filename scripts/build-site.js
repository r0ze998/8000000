// 紹介サイトを組む。site/ に、アプリと同じ規約のページと印を足すだけで、アプリ本体は入れない
// 使い方: node scripts/build-site.js → site-dist/

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'site-dist');
const SHARED = ['terms.html', 'privacy.html', 'contact.html', 'pages.css', 'icon.svg', 'icon-192.png', 'icon-512.png'];

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'site'), OUT, { recursive: true });
SHARED.forEach(name => fs.copyFileSync(path.join(ROOT, 'public', name), path.join(OUT, name)));
