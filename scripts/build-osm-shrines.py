# OpenStreetMap（ODbL）から、Wikidata に無い神社を public/data/shrines.json に足す
# 使い方: pip install osmium shapely のあとで python3 scripts/build-osm-shrines.py <作業用の置き場所>
# build-shrines.mjs のあとに動かす。およそ3GBを取り込むので、置き場所はリポジトリの外にする

import collections
import json
import math
import os
import re
import subprocess
import sys
import unicodedata
from concurrent.futures import ProcessPoolExecutor

import osmium
from shapely import STRtree, make_valid
from shapely.geometry import Point, shape

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DATA = f'{ROOT}/public/data/shrines.json'
SOURCE = 'https://download.openstreetmap.fr/extracts/asia/japan/{}-latest.osm.pbf'
REGIONS = ['kanto', 'chubu', 'kansai', 'kyushu', 'tohoku', 'chugoku', 'hokkaido', 'shikoku']
LICENSE = 'https://opendatacommons.org/licenses/odbl/1-0/'

# 神社の名前で終わるもの。薬師神社や不動神社もあるので、寺らしい言葉より先に見る
SHRINE = re.compile(r'(神社|大社|神宮|神明社|八幡宮|天満宮|稲荷社|八幡社|東照宮)$')
LOOKS_LIKE_SHRINE = re.compile(r'宮$|社$|稲荷|明神|八幡|大神$|弁財天|弁才天|弁天|権現|天神|天王|荒神|天満|御旅所$')
# 寺や教会、境内の建物、店や会社、昔の場所。参拝先ではない
NOT_A_SHRINE = re.compile(
    r'寺|院$|教会|観音|地蔵|薬師|不動|庚申|大師|如来|菩薩|仏|堂$|塔$|碑$|墓|古墳|道祖神|会社|商社|支社|本社$|公社|結社|'
    r'鳥居|手水|社務所|授与所|参集|本殿$|拝殿$|幣殿|神楽|舞殿|絵馬|会館|公園|広場|門$|橋$|トイレ|駐車|集会|倉|庫$|'
    r'遥拝|遙拝|参道|登山|入口|案内|跡|旧|合祀|神社庁|事務所|古墳|城$'
)
# 名前の前に付いた、昔の社格や肩書き
RANK = re.compile(r'^(村社|郷社|[県縣府]社|国登録有形文化財|[^ ]*(総|總)?[鎮鎭]守)\s+')
# これだけでは、どの神社か分からない
NO_NAME = re.compile(r'^(神社|社|宮|神宮|大神|[村郷県縣府末摂]社|小社|祠)$')
GONE = ('disused', 'abandoned', 'demolished', 'ruins')

# 名前が違っても、Wikidata にある神社と同じもの（多度大社、出羽神社）
SAME = ['n871768620', 'n3059398099', 'w1232532999', 'w625870170']

# これより近い神社は、同じ神社か、その境内にある社とみなす (m)
SAME_PLACE = 100
# 同じ名前なら、元の位置がずれているだけとみなす (m)
SAME_NAME = 500


def read_name(tags):
    """日本語の名前だけを、注記を取って返す"""
    for key in ('name', 'name:ja'):
        name = re.split(r'[;；、/]', unicodedata.normalize('NFKC', tags.get(key, '')))[0]
        name = re.sub(r'\(.*?\)|\s*[〈<「【].*$', '', name).strip()
        if not re.search(r'[ぁ-ん一-龥]', name) or re.search(r'[A-Za-z]', name):
            continue
        # 「里宮 八幡神社」のような区切りは、詰めずに残す
        return RANK.sub('', re.sub(r'\s+', ' ', name))
    return ''


def is_shrine(tags):
    name = read_name(tags)
    if not name or len(name) > 16 or NO_NAME.search(name) or re.search(r'講社$|祖霊殿$|毘沙門|聖天|帝[釈釋]天|半[増僧]坊', name) or tags.get('access') in ('private', 'no') or any(tags.get(key) == 'yes' for key in GONE):
        return False
    religion = tags.get('religion')
    if religion not in (None, 'shinto') or tags.get('information') or tags.get('tourism') == 'information':
        return False
    is_place = religion == 'shinto' or tags.get('amenity') == 'place_of_worship' or tags.get('building') == 'shrine' or tags.get('historic') == 'wayside_shrine'
    if not is_place:
        return False
    if SHRINE.search(name):
        return not re.search(r'跡|旧', name)
    return religion == 'shinto' and bool(LOOKS_LIKE_SHRINE.search(name)) and not NOT_A_SHRINE.search(name)


def read_region(args):
    """1つの地方から、神社と、都道府県と市区町村の境を読む"""
    folder, region = args
    source, out = f'{folder}/{region}.osm.pbf', f'{folder}/{region}.json'
    if not os.path.exists(out):
        subprocess.run(['curl', '-sS', '--fail', '--retry', '3', '-C', '-', '-o', source, SOURCE.format(region)], check=True)
        geo = osmium.geom.GeoJSONFactory()
        places, borders = [], []
        # 建物は数が多いので、神社に関わるものだけを読む
        keys = osmium.filter.TagFilter(
            ('religion', 'shinto'), ('amenity', 'place_of_worship'), ('building', 'shrine'), ('historic', 'wayside_shrine'), ('boundary', 'administrative')
        )
        reader = osmium.FileProcessor(source).with_areas(keys).with_filter(keys)
        for item in reader:
            tags = dict(item.tags)
            if item.is_area() and tags.get('boundary') == 'administrative' and tags.get('admin_level') in ('4', '7', '8') and tags.get('name'):
                borders.append([int(tags['admin_level']), tags['name'], json.loads(geo.create_multipolygon(item))])
            if not is_shrine(tags):
                continue
            kana = tags.get('name:ja-Hira') or tags.get('name:ja_kana') or tags.get('name:ja-Kana') or tags.get('name:ja_hira') or ''
            row = [read_name(tags), unicodedata.normalize('NFKC', kana), tags.get('wikidata', '')]
            if item.is_node():
                places.append([f'n{item.id}', *row, {'type': 'Point', 'coordinates': [item.lon, item.lat]}])
            elif item.is_area():
                places.append([f"{'w' if item.from_way() else 'r'}{item.orig_id()}", *row, json.loads(geo.create_multipolygon(item))])
        with open(out, 'w', encoding='utf-8') as file:
            json.dump({'places': places, 'borders': borders}, file, ensure_ascii=False)
        os.remove(source)
    with open(out, encoding='utf-8') as file:
        found = json.load(file)
    print(region, len(found['places']), len(found['borders']), flush=True)
    return found


def meters(a, b):
    return math.hypot((a[0] - b[0]) * 111000, (a[1] - b[1]) * 111000 * math.cos(math.radians(a[0])))


class Nearby:
    """近くの神社を、升目に分けて探す"""

    def __init__(self):
        self.cells = collections.defaultdict(list)

    def add(self, at, name):
        self.cells[(int(at[0] * 150), int(at[1] * 120))].append((at, name))

    def find(self, at, reach):
        x, y = int(at[0] * 150), int(at[1] * 120)
        near = [item for i in (-1, 0, 1) for j in (-1, 0, 1) for item in self.cells[(x + i, y + j)]]
        return [(meters(at, place), name) for place, name in near if meters(at, place) <= reach]


def simplify(name):
    """神社と社、宮の書き分けや、旧い字体の違いを無視する"""
    return re.sub(r'[\s・]|神社$|大神$|大社$|宮$|社$', '', name.translate(str.maketrans(
        '國嶋澤邊邉龍瀧嶽藏櫻廣條氣寶眞彌嚴圓濱鹽竈冨齋德惠豐會靈榮辨辯縣舊萬總鎭薗埜倍',
        '国島沢辺辺竜滝岳蔵桜広条気宝真弥厳円浜塩釜富斎徳恵豊会霊栄弁弁県旧万総鎮園野部'
    ))).replace('ヶ', 'ケ')


def main():
    folder = sys.argv[1]
    os.makedirs(folder, exist_ok=True)
    with open(DATA, encoding='utf-8') as file:
        data = json.load(file)
    prefectures = data['prefectures']
    base = [row for row in data['shrines'] if row[0].startswith('Q')]
    with ProcessPoolExecutor(3) as pool:
        regions = list(pool.map(read_region, [(folder, region) for region in REGIONS]))

    borders = {(level, name, i, k): make_valid(shape(area)) for i, region in enumerate(regions) for k, (level, name, area) in enumerate(region['borders'])}
    keys = list(borders)
    tree = STRtree([borders[key] for key in keys])

    known_ids = {row[0] for row in base}
    known = Nearby()
    for row in base:
        known.add((row[2], row[3]), row[1])

    places = {}
    for region in regions:
        for id, name, kana, wikidata, area in region['places']:
            places.setdefault(id, [id, name, kana, wikidata, shape(area)])
    # 広い境内を持つ神社を先に置き、その中の小さな社を外す
    ordered = sorted(places.values(), key=lambda place: (-make_valid(place[4]).area, not SHRINE.search(place[1]), place[0]))
    grounds = [make_valid(place[4]) for place in ordered]
    ground_tree = STRtree(grounds)

    added, left = Nearby(), collections.Counter()
    rows = []
    for i, (id, name, kana, wikidata, _) in enumerate(ordered):
        center = grounds[i].representative_point()
        at = (round(center.y, 5), round(center.x, 5))
        if id in SAME or wikidata in known_ids or any(distance <= SAME_PLACE or simplify(other) == simplify(name) for distance, other in known.find(at, SAME_NAME)):
            left['もうある'] += 1
            continue
        if any(j < i and grounds[j].area > 0 for j in ground_tree.query(center, predicate='within')) or any(
            distance <= SAME_PLACE or (distance <= 200 and simplify(other) == simplify(name)) for distance, other in added.find(at, SAME_NAME)
        ):
            left['境内の社か、書き分け'] += 1
            continue
        inside = sorted({keys[j][:2] for j in tree.query(center, predicate='within')})
        names = {level: title for level, title in inside}
        # 東京都の境は島まで及ぶので、地方ごとの切り出しでは閉じない。区市町村は読めている
        if 4 not in names and names.get(7) and at[0] < 36 and 138.9 < at[1] < 143:
            names[4] = '東京都'
        if names.get(4) not in prefectures:
            left['都道府県が分からない'] += 1
            continue
        added.add(at, name)
        # 政令市は、市と区をつなげる
        ward = names.get(8, '') if names.get(8, '').endswith('区') else ''
        rows.append([id, name, *at, prefectures.index(names[4]), names.get(7, '') + ward, kana if re.fullmatch(r'[ぁ-んー\s]+', kana) else '', 0])

    rows.sort(key=lambda row: (row[4], row[2], row[3]))
    lines = ',\n'.join(json.dumps(row, ensure_ascii=False, separators=(',', ':')) for row in base + rows)
    with open(DATA, 'w', encoding='utf-8') as file:
        file.write(
            f'{{"source":"© OpenStreetMap contributors, Wikidata (CC0)","license":"{LICENSE}",'
            f'"prefectures":{json.dumps(prefectures, ensure_ascii=False, separators=(",", ":"))},"shrines":[\n{lines}\n]}}\n'
        )
    print(dict(left), f'{len(rows)} 社を足し、{len(base) + len(rows)} 社')


if __name__ == '__main__':
    main()
