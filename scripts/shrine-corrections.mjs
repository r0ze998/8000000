// Wikidata の位置が境内から外れていた神社と、位置がなく一覧に出ない大きな神社。
// 値はウィキペディア日本語版の各記事の座標（2026年12月に照合）
const LOCATIONS = {
  Q871375: [40.62189, 140.34061], // 岩木山神社
  Q11632526: [35.02222, 135.75861], // 護王神社
  Q715632: [33.52347, 131.37717], // 宇佐神宮
  Q135041477: [33.52347, 131.37717], // 比売神社（宇佐神宮の御殿）
  Q135041478: [33.52347, 131.37717], // 大帯姫廟神社（宇佐神宮の御殿）
  Q137707: [32.80711, 130.70544], // 加藤神社
  Q3342246: [34.29422, 135.54944], // 丹生官省符神社
  Q656451: [35.07344, 135.86497], // 日吉大社
};

const ADDITIONS = [
  ['Q11591507', '福井県護国神社', 36.08189, 136.21833, 17, '福井市', 'ふくいけんごこくじんじゃ', 2],
  ['Q11445249', '奈良県護国神社', 34.66306, 135.84306, 28, '奈良市', 'ならけんごこくじんじゃ', 2],
  ['Q11444477', '太皷谷稲成神社', 34.46542, 131.76917, 31, '津和野町', 'たいこだにいなりじんじゃ', 2],
  ['Q11370879', '亀山神社', 34.24147, 132.56911, 33, '呉市', 'かめやまじんじゃ', 2],
];

// 昔の場所、ほかの社に合祀された社の注記、神社庁の事務所、境内の建物。参拝先ではないので載せない
const NOT_A_PLACE = /旧社地|旧跡地|跡地|旧地$|神社庁|^[（(](相殿)?合祀[）)]|^合祀：|に合祀$|の合祀$|相殿$|境内$|社殿$|伝承地|か？$/;
const KEPT = ['Q135179865']; // 貴船神社 旧社地（いまの奥宮）
// 実在する神社の名前に付いた、元データの注記
const NOTE = /^[（(](論社.*?|有力論社|合祀先|旧地？)[）)]|？$/;

/** 参拝先ではない行を外し、残る名前から注記を取る。取って同じ名前と場所になったものは、1つにする */
const cleanNames = rows => {
  const seen = new Set();
  return rows.flatMap(row => {
    const [id, name, lat, lng] = row;
    if (NOT_A_PLACE.test(name) && !KEPT.includes(id)) return [];
    if (!NOTE.test(name)) return [row];
    const cleaned = name.replace(NOTE, '');
    const key = `${cleaned}/${lat}/${lng}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [[id, cleaned, ...row.slice(2)]];
  });
};

/** rows は public/data/shrines.json の shrines。よく知られた順に並べ直して返す */
export const correctShrines = rows => {
  const byId = new Map(rows.map(row => [row[0], row]));
  ADDITIONS.forEach(row => {
    if (!byId.has(row[0])) byId.set(row[0], row);
  });
  Object.entries(LOCATIONS).forEach(([id, [lat, lng]]) => {
    const row = byId.get(id);
    if (row) byId.set(id, [...row.slice(0, 2), lat, lng, ...row.slice(4)]);
  });
  // よく知られた神社ほど前に置く。地図で名前を出す順にも使う
  return cleanNames([...byId.values()]).sort((a, b) => b[7] - a[7] || Number(a[0].slice(1)) - Number(b[0].slice(1)));
};
