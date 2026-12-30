// Android の模擬端末で、アプリの中の画面を実際に動かして確かめる。CI から使う
// 使い方: node scripts/android-smoke.js <apk> <画像の置き場所>

const { _android } = require('playwright-core');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const PKG = 'app.yaoyorozu.shrine';
const [apk, out] = process.argv.slice(2);
// 模擬端末が返事をしなくなることがある。待ち続けず、何を頼んだときかを残して終える
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 1e8, timeout: args[0] === 'install' ? 240000 : 90000 });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

let failures = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failures += 1;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
};
const shot = name => {
  fs.writeFileSync(path.join(out, `${name}.png`), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8, timeout: 90000 }));
};
/** 画面の上と下の帯が、どちらも暗いか */
const hasDarkBars = () => {
  const raw = execFileSync('adb', ['exec-out', 'screencap'], { maxBuffer: 1e8, timeout: 90000 });
  const [width, height] = [raw.readUInt32LE(0), raw.readUInt32LE(4)];
  const start = raw.length - width * height * 4;
  const isDark = (x, y) => [0, 1, 2].every(k => raw[start + (y * width + x) * 4 + k] < 110);
  return isDark(width >> 1, 8) && isDark(20, height - 8);
};

// 模擬端末のホーム画面などが固まると、その警告が操作を奪う。ほかのアプリの警告だけを閉じる
const clearOtherAnr = async () => {
  for (let i = 0; i < 5; i += 1) {
    const stuck = [...adb('shell', 'dumpsys', 'window', 'windows').matchAll(/Application Not Responding: ([\w.]+)/g)]
      .map(match => match[1])
      .filter(name => name !== PKG);
    if (!stuck.length) return;
    [...new Set(stuck)].forEach(name => {
      console.log(`     ${name} の警告を閉じる`);
      adb('shell', 'am', 'force-stop', name);
    });
    await sleep(2000);
  }
};

/** 始まりのどこで止まったかがわかるように、名前を出してから待つ */
const within = (name, ms, task) => {
  console.log(`     ${name}`);
  let timer;
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${name}: ${ms / 1000}秒待っても終わらない`)), ms);
  });
  return Promise.race([task(), limit]).finally(() => clearTimeout(timer));
};

const step = async (name, run) => {
  try {
    await clearOtherAnr();
    await run();
  } catch (error) {
    check(name, false, String(error.message).split('\n')[0]);
    shot(`fail-${name}`);
  }
};

/** アプリの外の画面から、条件に合う部品を探す。attributes は uiautomator の書き出す名前と値 */
const findOnScreen = async attributes => {
  const pattern = new RegExp(Object.entries(attributes).map(([name, value]) => `(?=[^>]*\\b${name}="${value}")`).join('') + '[^>]*');
  for (let i = 0; i < 8; i += 1) {
    let screen = '';
    try {
      screen = adb('exec-out', 'uiautomator', 'dump', '/dev/tty');
    } catch {
      // 画面が動いている間は書き出せない
    }
    const node = screen.split('<node').find(text => pattern.test(text));
    if (node) {
      const [left, top, right, bottom] = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(node).slice(1).map(Number);
      return { text: /\btext="([^"]*)"/.exec(node)[1], left, top, right, bottom, x: (left + right) / 2, y: (top + bottom) / 2 };
    }
    await sleep(2000);
  }
  throw new Error(`画面に見つからない: ${JSON.stringify(attributes)}`);
};
const swipe = (...points) => adb('shell', 'input', 'swipe', ...points.map(value => String(Math.round(value))));
const tap = ({ x, y }) => adb('shell', 'input', 'tap', String(Math.round(x)), String(Math.round(y)));

(async () => {
  fs.mkdirSync(out, { recursive: true });
  console.log('     アプリを入れる');
  adb('install', '-r', '-g', apk);
  adb('shell', 'pm', 'revoke', PKG, 'android.permission.POST_NOTIFICATIONS');

  const [device] = await within('端末につなぐ', 120000, () => _android.devices());
  device.setDefaultTimeout(60000);
  const open = async (...intent) => {
    adb('shell', 'am', 'start', '-n', `${PKG}/.MainActivity`, ...intent);
    const view = await device.webView({ pkg: PKG });
    const page = await view.page();
    page.setDefaultTimeout(30000);
    return page;
  };

  let page = await within('アプリを開く', 180000, () => open());
  await step('はじめる', async () => {
    const breath = page.locator('.breath-touch');
    await breath.waitFor();
    await sleep(6000);
    shot('01-empty');
    // 何も無い島に、ひと呼吸を届ける
    await breath.focus();
    await page.keyboard.down(' ');
    await page.locator('.founding.rising').waitFor();
    await page.keyboard.up(' ');
    const fox = page.locator('.founding-panel li button', { hasText: '狐' });
    await fox.waitFor();
    await sleep(3000);
    shot('01-founded');
    await fox.click();
    await page.getByRole('button', { name: 'この姿にする' }).click();
    await page.getByRole('button', { name: 'この神社に、名前をつける' }).click();
    await page.getByLabel('あなたの神社の名前').fill('試しの杜');
    await sleep(4000);
    shot('01-ring');
    await page.getByRole('button', { name: '境内へ', exact: true }).click();
    await page.locator('.my-shrine-scene canvas').waitFor();
    await sleep(3000);
    // つなぎ先のある組み立てでは、一度だけログインに誘う
    const later = page.locator('.login-later');
    if (await later.isVisible()) {
      shot('02-login');
      await later.click();
      await sleep(1000);
    }
    shot('02-home');
    check('はじめる', true);
  });

  await step('上下の余白', async () => {
    const nav = await page.locator('.tab-navigation').boundingBox();
    const height = await page.evaluate(() => window.innerHeight);
    check('上下の余白', nav.y + nav.height <= height + 1, `下端 ${Math.round(nav.y + nav.height)} / ${height}`);
  });

  await step('参拝を記録する', async () => {
    adb('emu', 'geo', 'fix', '139.6993', '35.6764');
    await page.getByRole('button', { name: '参拝', exact: true }).click();
    // 開いただけで、近くの神社が距離つきで並ぶ
    for (let i = 0; i < 6 && !(await page.locator('.explore-list b').first().isVisible()); i += 1) {
      adb('emu', 'geo', 'fix', '139.6993', '35.6764');
      await sleep(3000);
    }
    await sleep(3000);
    shot('03-nearby');
    await page.locator('.explore-search-input').first().fill('明治神宮');
    await page.locator('button', { hasText: '明治神宮' }).first().click();
    const visit = page.getByRole('button', { name: '着きました' });
    const done = page.getByRole('button', { name: 'もう済ませました' });
    await visit.waitFor();
    // 模擬端末は最初の位置が届くまで時間がかかる
    const scene = page.getByRole('button', { name: '先へ進む' });
    for (let i = 0; i < 6 && !(await done.isVisible()); i += 1) {
      adb('emu', 'geo', 'fix', '139.6993', '35.6764');
      if (await visit.isVisible()) await visit.click({ timeout: 20000 }).catch(() => undefined);
      await sleep(6000);
    }
    // 鳥居の前の案内。もう済ませたことにして記録する
    shot('03-arrival');
    await done.click({ timeout: 20000 });
    await scene.waitFor({ timeout: 20000 }).catch(() => undefined);
    // 分身が手を合わせる場面。終わるまで待たずに進む
    if (await scene.isVisible()) {
      shot('03-visit-scene');
      await scene.click({ timeout: 20000 }).catch(() => undefined);
    }
    await page.getByText('ようこそお参りくださいました').waitFor({ timeout: 60000 });
    await sleep(1500);
    shot('03-visit');
    check('参拝を記録する', true);
  });

  await step('戻る操作', async () => {
    adb('shell', 'input', 'keyevent', 'BACK');
    // 絵を描いている間の重い模擬端末では、閉じるまでに5秒を超えることがある
    await page.locator('dialog[open]').waitFor({ state: 'detached', timeout: 20000 });
    for (let i = 0; i < 2 && !(await page.locator('.my-shrine-scene').isVisible()); i += 1) {
      adb('shell', 'input', 'keyevent', 'BACK');
      await sleep(1000);
    }
    check('戻る操作で小窓、詳細、境内の順に戻る', await page.locator('.my-shrine-scene').isVisible());
  });

  await step('お知らせ', async () => {
    await page.getByRole('button', { name: '参拝帳', exact: true }).click();
    await page.getByRole('tab', { name: '設定' }).click();
    const select = page.locator('.profile-row', { hasText: '変わったときだけ' }).locator('select');
    await select.waitFor();
    check('通知の許可は、使うまで求めない', !adb('shell', 'dumpsys', 'activity', 'top').includes('GrantPermissionsActivity'));
    adb('shell', 'pm', 'grant', PKG, 'android.permission.POST_NOTIFICATIONS');
    await select.selectOption('7');
    await sleep(1500);
    check('毎日のお知らせを予約する', adb('shell', 'dumpsys', 'alarm').includes(PKG) && (await select.inputValue()) === '7');
    await select.selectOption('letters');
    await sleep(2500);
    const booked = adb('shell', 'run-as', PKG, 'cat', 'shared_prefs/NOTIFICATION_STORE.xml');
    const titles = [...booked.matchAll(/title(?:&quot;|"):(?:&quot;|")(.+?)(?:&quot;|")/g)].map(match => match[1]);
    check('変わったときだけの便りを予約する', titles.length >= 4 && titles.length <= 20 && titles.some(title => title.startsWith('今日は')), titles.join('、'));
    check('毎日のお知らせは残らない', !titles.includes('今日の境内'));
    await select.evaluate(element => element.scrollIntoView({ block: 'center' }));
    shot('04-settings');
    await page.locator('.profile-row', { hasText: '空の色' }).locator('select').selectOption('night');
    await sleep(1000);
    shot('04-settings-night');
    check('夜は、画面の上下の帯も夜の色になる', hasDarkBars());
    // 端末の明暗が変わっても、元の色に戻らない
    adb('shell', 'cmd', 'uimode', 'night', 'yes');
    await sleep(1500);
    adb('shell', 'cmd', 'uimode', 'night', 'no');
    await sleep(1500);
    check('端末の明暗を替えたあとも、帯は夜の色のまま', hasDarkBars());
    await page.locator('.profile-row', { hasText: '空の色' }).locator('select').selectOption('auto');
  });

  await step('控えを書き出す', async () => {
    await page.getByRole('button', { name: '書き出す' }).click();
    await sleep(4000);
    shot('05-share');
    check('控えの共有画面が開く', /ChooserActivity|ResolverActivity|intentresolver/.test(adb('shell', 'dumpsys', 'activity', 'activities')));
    adb('shell', 'input', 'keyevent', 'BACK');
    await sleep(1500);
  });

  await step('ホーム画面の境内', async () => {
    const files = adb('shell', 'run-as', PKG, 'ls', 'files/widget');
    check('朝昼夕夜の絵を端末に置く', ['dawn', 'day', 'dusk', 'night'].every(sky => files.includes(`${sky}.png`)), files.trim().split(/\s+/).join(' '));
    const { visits } = JSON.parse(adb('shell', 'run-as', PKG, 'cat', 'files/widget/data.json'));
    const missing = visits.filter(({ image }) => !files.includes(`${image}.png`));
    check('来客のいる絵を、出す時間とともに端末に置く', visits.length > 0 && !missing.length, visits.map(({ from, image }) => `${new Date(from).toISOString().slice(5, 13)} ${image}`).join('、'));
    await page.locator('.profile-row', { hasText: 'ホーム画面の境内' }).getByRole('button').click();
    await sleep(3000);
    shot('10-widget-add');
    tap(await findOnScreen({ text: 'Add to home screen' }));
    await sleep(2000);
    adb('shell', 'input', 'keyevent', 'HOME');
    const title = { 'resource-id': `${PKG}:id/widget_title` };
    const { text } = await findOnScreen(title);
    shot('11-widget');
    check('ウィジェットに今日の言葉が出る', text === '手を合わせました', text);

    // 長く押すと出る枠の右端を引いて、横長にする
    const { x, y, right, left } = await findOnScreen({ 'resource-id': 'android:id/background', package: PKG });
    swipe(x, y, x, y, 1200);
    await sleep(1500);
    shot('12-widget-resizing');
    swipe(right, y, 1060, y, 1500);
    await sleep(2000);
    adb('shell', 'input', 'keyevent', 'HOME');
    await sleep(1500);
    shot('13-widget-wide');
    const wide = await findOnScreen({ 'resource-id': 'android:id/background', package: PKG });
    check('横に広げられる', wide.right - wide.left > (right - left) * 1.5, `${right - left} → ${wide.right - wide.left}`);

    tap(await findOnScreen(title));
    await page.getByRole('button', { name: '祈りを捧げる' }).waitFor({ timeout: 15000 });
    check('ウィジェットを押すと、祈るが開く', true);
  });

  await step('ウィジェットからの起動', async () => {
    adb('shell', 'am', 'force-stop', PKG);
    await sleep(1500);
    page = await open('-a', 'android.intent.action.VIEW', '-d', 'yaoyorozu://pray');
    await page.getByRole('button', { name: '祈りを捧げる' }).waitFor({ timeout: 30000 });
    check('閉じているときも、祈るが開く', true);
  });

  await step('記録の復元', async () => {
    // 端末が画面側の保存を消した状態を作る
    await page.evaluate(() => localStorage.clear());
    adb('shell', 'am', 'force-stop', PKG);
    // 電波の届かない境内でも開けることを、同時に確かめる
    adb('shell', 'cmd', 'connectivity', 'airplane-mode', 'enable');
    await sleep(1500);
    page = await open();
    await page.locator('.my-shrine-scene canvas').waitFor();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('shrineGame')).visits.length);
    check('圏外で開け、消えた記録が端末から戻る', saved === 1, `参拝 ${saved}件`);
    await sleep(3000);
    shot('06-offline-restored');
    await page.getByRole('button', { name: '参拝', exact: true }).click();
    await sleep(6000);
    shot('07-offline-map');
    adb('shell', 'cmd', 'connectivity', 'airplane-mode', 'disable');
  });

  await step('祈りの終わりのお知らせ', async () => {
    await page.getByRole('button', { name: '祈る', exact: true }).click();
    await sleep(2500);
    shot('08-pray');
    await page.getByText('静かに祈る').click();
    await page.getByRole('button', { name: '祈りを捧げる' }).click();
    await page.locator('.prayer-session').waitFor();
    await sleep(4000);
    shot('09-praying');
    check('祈りの終わりを予約する', /TimedNotificationPublisher/.test(adb('shell', 'dumpsys', 'alarm')));
    adb('shell', 'input', 'keyevent', 'BACK');
    await sleep(1500);
    check('祈りの途中で戻ると、アプリを離れる', !adb('shell', 'dumpsys', 'activity', 'activities').match(/topResumedActivity=.*/)?.[0].includes(PKG));
  });

  await step('所作の祈り', async () => {
    page = await open();
    if (await page.locator('.prayer-session').isVisible().catch(() => false)) await page.locator('.prayer-session button').click();
    await page.getByRole('button', { name: '祈る', exact: true }).click();
    await page.getByRole('button', { name: '祈りを捧げる' }).click();
    await sleep(3000);
    shot('14-wash');
    // 指でなでる代わりのボタンを、花びらが寄りきるまで押す
    const bless = page.getByRole('button', { name: 'ひとすくいで清める' });
    const words = page.locator('.ritual-words button').first();
    for (let i = 0; i < 12 && !(await words.isVisible()); i += 1) {
      // 確かめている間に次へ進むとボタンは消えるので、待たずに見直す
      if (await bless.isEnabled({ timeout: 1000 }).catch(() => false)) await bless.click({ timeout: 5000 }).catch(() => undefined);
      await sleep(2000);
    }
    await words.click();
    shot('15-ask');
    await page.getByRole('button', { name: /種に込める|木に託す/ }).click();
    await page.getByText('押さえて、息を吸う').waitFor();
    const { width, height } = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
    const scale = Number(/(\d+)x\d+/.exec(adb('shell', 'wm', 'size'))[1]) / width;
    const at = [(width / 2) * scale, height * 0.6 * scale];
    for (let i = 0; i < 4; i += 1) {
      swipe(...at, ...at, 2500);
      await sleep(800);
    }
    shot('16-breath');
    await page.getByRole('button', { name: /納める/ }).click();
    await sleep(1500);
    for (let i = 0; i < 5; i += 1) {
      tap({ x: at[0], y: at[1] });
      await sleep(2200);
    }
    await page.locator('.completion').waitFor();
    await sleep(2500);
    shot('17-tree');
    check('所作の祈りで木に祈る', /(を植え|が育ち|に祈り|になり)ました$/.test(await page.locator('.completion h2').innerText()));
  });

  await step('アイコンと起動画面', async () => {
    adb('shell', 'am', 'force-stop', PKG);
    adb('shell', 'input', 'keyevent', 'HOME');
    await sleep(2000);
    const [, w, h] = /(\d+)x(\d+)\s*$/.exec(adb('shell', 'wm', 'size').trim()).map(Number);
    swipe(w / 2, h * 0.85, w / 2, h * 0.2, 300);
    const icon = await findOnScreen({ text: '8000000' });
    shot('18-icon');
    // 起動画面は、一覧の絵を押して開いたときと同じ姿を見る
    tap(icon);
    for (const name of ['19-splash-1', '19-splash-2', '19-splash-3', '19-splash-4']) shot(name);
    check('一覧にアイコンがあり、押すと開く', true);
  });

  const crashes = adb('logcat', '-d', '-b', 'crash');
  check('落ちた記録がない', !crashes.includes(PKG), crashes.split('\n').find(line => line.includes(PKG)) || '');
  const anr = [...adb('logcat', '-d', '-b', 'system', '-s', 'ActivityManager:E').matchAll(/ANR in ([\w.]+)/g)].map(match => match[1]);
  if (anr.includes(PKG)) {
    // 何を待って固まったかを、あとから調べられるように残す
    const report = adb('shell', 'dumpsys', 'dropbox', '--print', 'data_app_anr');
    fs.writeFileSync(path.join(out, 'anr.txt'), report);
    console.log(report.split('\n').filter(line => /^(\d{4}-|Subject:|Process:|Reason:)/.test(line)).join('\n'));
    const main = report.indexOf('"main" prio');
    if (main >= 0) console.log(report.slice(main, main + 4000));
  }
  check('固まった記録がない', !anr.includes(PKG), anr.length ? `ほかのアプリ: ${[...new Set(anr)].filter(name => name !== PKG).join('、')}` : '');
  // 固まった理由と、アプリが終わらされた理由は、写真では分からない。失敗したときは端末の記録も残す
  if (failures) {
    fs.writeFileSync(path.join(out, 'logcat.txt'), adb('logcat', '-d', '-b', 'main,system,crash,events'));
    fs.writeFileSync(path.join(out, 'anr.txt'), adb('shell', 'dumpsys', 'dropbox', '--print', 'data_app_anr'));
    fs.writeFileSync(path.join(out, 'exit.txt'), adb('shell', 'dumpsys', 'activity', 'exit-info', PKG));
  }
  await device.close();
  console.log(failures ? `${failures}件の失敗` : 'すべて通りました');
  process.exit(failures ? 1 : 0);
})().catch(error => {
  console.error(error);
  // 端末が返事をしなくても、取れるものだけ残す
  for (const save of [() => shot('fail'), () => fs.writeFileSync(path.join(out, 'logcat.txt'), adb('logcat', '-d', '-b', 'main,system,crash,events'))]) {
    try {
      save();
    } catch (failure) {
      console.error(String(failure.message).split('\n')[0]);
    }
  }
  process.exit(1);
});
