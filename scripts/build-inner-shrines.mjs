// 大きな神社の境内にある小さな社を選び、src/data/innerShrines.json を作り直す
// 使い方: node scripts/build-inner-shrines.mjs （神社の一覧を作り直したあとに）
import { readFile, writeFile } from 'node:fs/promises';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));

/** この近さなら、同じ境内とみなす (m) */
const SAME_PLACE = 60;
/** 下の一覧の社を、本社からこの距離までの間で探す (m) */
const REACH = 400;
/** OpenStreetMap から足した社は、大社からこの距離までなら境内の社とみなす (m) */
const ADDED_REACH = 200;

// 60mより離れていても、境内にある摂社や末社。隣にあるだけの別の神社は入れない
const KNOWN = {
  厳島神社: ['厳島神社本社祓殿', '厳島神社摂社客神社祓殿', '三翁神社'],
  賀茂別雷神社: ['須波神社', '賀茂山口神社', '山森社', '山森神社'],
  賀茂御祖神社: ['愛宕社'],
  熱田神宮: ['熱田神宮摂社御田神社', '一之御前神社', '下知我麻神社', '八剣宮', '青衾神社', '南新宮社', '熱田神宮摂社上知我麻神社', '孫若御子神社'],
  住吉大社: ['船玉神社', '大海神社', '浅沢社'],
  宇佐神宮: ['比売神社', '大帯姫廟神社'],
  宗像大社: ['辺津宮'],
  大神神社: ['狭井坐大神荒魂神社 五座', '神坐日向神社', '久延彦神社'],
  石上神宮: ['出雲建雄神社'],
  静岡浅間神社: ['大歳御祖神社'],
  伊豆山神社: ['摂社 雷電社'],
  皇大神宮: ['荒祭宮', '風日祈宮', '大山祇神社', '子安神社'],
  氣比神宮: ['角鹿神社', '大神下前神社'],
  豊受大神宮: ['土宮', '風宮', '多賀宮', '下御井神社', '度会国御神社', '大津神社'],
  厳原八幡宮神社: ['宇努刀神社'],
  尾張大国霊神社: ['宗形神社', '大御霊神社'],
};

// 境内めぐりには並べない。元データに残る注記、神社庁の建物、昔の場所
const NOT_LISTED = /合祀|伝承地|論社|旧社地|旧地|神社庁|相殿|境内$|社殿$|某神社|跡|参考|^（参）|[?？]/;
// 本社や、並べた社の書き分け
const SAME_SHRINE = ['弥彦神社', '小國神社', '山森神社'];
// 戦没者を慰霊する神社は、ほかの社と比べる相手にしない
const MEMORIAL = /護国|護國|靖国|靖國/;

const { shrines } = await read('../public/data/shrines.json');
const great = await read('../src/data/greatShrines.json');
const greatIds = new Set(great.map(row => row[0]));
// 本宮や分社として、大社の写しを授かる社
const branchIds = new Set(great.flatMap(row => row[10].split(' ').filter(Boolean)));

const radians = Math.PI / 180;
const distance = (a, b) => 6371000 * Math.hypot((b[2] - a[2]) * radians, (b[3] - a[3]) * radians * Math.cos(a[2] * radians));

const cells = new Map();
const cellOf = value => Math.floor(value / 0.005);
shrines.forEach(shrine => {
  const key = `${cellOf(shrine[2])}/${cellOf(shrine[3])}`;
  cells.set(key, [...(cells.get(key) ?? []), shrine]);
});
const near = host =>
  [-1, 0, 1].flatMap(i => [-1, 0, 1].flatMap(j => cells.get(`${cellOf(host[2]) + i}/${cellOf(host[3]) + j}`) ?? []));

const taken = new Set();
const found = [];
const used = new Set();
// 大社を先に、そのあとはよく知られた順に、本社を決めていく
[...shrines.filter(([id]) => greatIds.has(id)), ...shrines.filter(([id]) => !greatIds.has(id))].forEach(host => {
  const [id, name] = host;
  if (taken.has(id) || branchIds.has(id) || NOT_LISTED.test(name) || MEMORIAL.test(name)) return;
  const inner = near(host)
    .filter(([other, title]) => other !== id && !taken.has(other) && !greatIds.has(other) && !branchIds.has(other) && !MEMORIAL.test(title))
    .map(shrine => ({ shrine, meters: distance(host, shrine) }))
    .filter(({ shrine, meters }) => {
      const isKnown = greatIds.has(id) && meters <= REACH && KNOWN[name]?.includes(shrine[1]);
      if (isKnown) used.add(`${name}/${shrine[1]}`);
      return meters <= SAME_PLACE || isKnown || (greatIds.has(id) && !shrine[0].startsWith('Q') && meters <= ADDED_REACH);
    })
    .sort((a, b) => a.meters - b.meters)
    .map(({ shrine }) => shrine);
  if (!inner.length) return;
  inner.forEach(([other]) => taken.add(other));
  // 同じ名前は1つだけ並べる。本社と同じ名前は、同じ社の書き分けなので並べない
  const listed = inner.filter(([, title], i) => title !== name && !NOT_LISTED.test(title) && !SAME_SHRINE.includes(title) && inner.findIndex(item => item[1] === title) === i);
  const rest = inner.filter(shrine => !listed.includes(shrine));
  found.push([id, ...[listed, rest].map(items => items.map(([other]) => other).join(' '))]);
});

Object.entries(KNOWN).forEach(([name, titles]) =>
  titles.filter(title => !used.has(`${name}/${title}`)).forEach(title => console.warn(`見つかりません: ${name} の ${title}`))
);
await writeFile(new URL('../src/data/innerShrines.json', import.meta.url), `[\n${found.map(row => JSON.stringify(row)).join(',\n')}\n]\n`);
console.log(`${found.length} の境内に、${taken.size} 社`);
