// Wikidata（CC0）から日本の神社を取り出し、public/data/shrines.json を作り直す
// 使い方: node scripts/build-shrines.mjs
import { writeFile } from 'node:fs/promises';

const OUTPUT = new URL('../public/data/shrines.json', import.meta.url);
const SHRINE = '?s wdt:P31/wdt:P279* wd:Q845945 ; wdt:P17 wd:Q17 ; wdt:P625 ?c .';

const PREFECTURES = [
  '北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県', '茨城県', '栃木県', '群馬県',
  '埼玉県', '千葉県', '東京都', '神奈川県', '新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県',
  '岐阜県', '静岡県', '愛知県', '三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県',
  '鳥取県', '島根県', '岡山県', '広島県', '山口県', '徳島県', '香川県', '愛媛県', '高知県', '福岡県',
  '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県',
];

// 神社に分類されていても、寺・教会・祭り・遺跡などは参拝先として出さない
const LOOKS_LIKE_SHRINE = /神社|大社|神宮|宮|社|稲荷|明神|八幡|大神|弁財天|弁天|権現|王子|祠|天神/;
const NOT_A_SHRINE = /寺|教会|古墳|遺跡|跡$|跡 |祭$|原始林|遺産|墓/;

const query = async sparql => {
  const response = await fetch('https://query.wikidata.org/sparql', {
    method: 'POST',
    headers: {
      Accept: 'application/sparql-results+json',
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'shrine-dataset-builder/1.0',
    },
    body: new URLSearchParams({ query: sparql }),
  });
  if (!response.ok) throw new Error(`Wikidata: ${response.status}`);
  return (await response.json()).results.bindings;
};

const idOf = binding => binding.value.split('/').pop();

const [places, areas] = await Promise.all([
  query(`SELECT ?s ?l ?c ?k ?rl (COUNT(DISTINCT ?site) AS ?links) WHERE {
    ${SHRINE} ?s rdfs:label ?l . FILTER(LANG(?l)="ja")
    FILTER NOT EXISTS { ?s wdt:P576 ?ended }
    OPTIONAL { ?s wdt:P131 ?r . ?r rdfs:label ?rl . FILTER(LANG(?rl)="ja") }
    OPTIONAL { ?s wdt:P1814 ?k }
    OPTIONAL { ?site schema:about ?s }
  } GROUP BY ?s ?l ?c ?k ?rl`),
  query(`SELECT DISTINCT ?s ?pl WHERE {
    ${SHRINE} ?s wdt:P131+ ?p . ?p wdt:P31 wd:Q50337 ; rdfs:label ?pl . FILTER(LANG(?pl)="ja")
  }`),
]);

const prefectureOf = new Map();
areas.forEach(({ s, pl }) => {
  const index = PREFECTURES.indexOf(pl.value);
  if (index >= 0) prefectureOf.set(idOf(s), index);
});

const shrines = new Map();
places.forEach(({ s, l, c, k, rl, links }) => {
  const id = idOf(s);
  const name = l.value.replace(/\s*[(（].*?[)）]\s*$/, '');
  if (!LOOKS_LIKE_SHRINE.test(name) || NOT_A_SHRINE.test(name)) return;

  const [lng, lat] = c.value.slice(6, -1).split(' ').map(Number);
  if (!(lat > 20 && lat < 46 && lng > 122 && lng < 154)) return;

  const city = rl && /[市区町村]$/.test(rl.value) ? rl.value : '';
  const known = shrines.get(id);
  if (known) {
    // 所在地が複数行に分かれるとき、市区町村名のある行を優先する
    if (!known[5] && city) known[5] = city;
    return;
  }
  shrines.set(id, [
    id,
    name,
    Number(lat.toFixed(5)),
    Number(lng.toFixed(5)),
    prefectureOf.get(id) ?? -1,
    city,
    k?.value ?? '',
    Number(links.value),
  ]);
});

// よく知られた神社ほど前に置く。地図で名前を出す順にも使う
const rows = [...shrines.values()].sort(
  (a, b) => b[7] - a[7] || Number(a[0].slice(1)) - Number(b[0].slice(1))
);

await writeFile(
  OUTPUT,
  `{"source":"Wikidata (CC0)","prefectures":${JSON.stringify(PREFECTURES)},"shrines":[\n${rows
    .map(row => JSON.stringify(row))
    .join(',\n')}\n]}\n`
);
console.log(`${rows.length} 件を書き出しました`);
