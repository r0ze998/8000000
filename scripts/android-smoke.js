// Android の模擬端末で、アプリの中の画面を実際に動かして確かめる。CI から使う
// 使い方: node scripts/android-smoke.js <apk> <画像の置き場所>

const { _android } = require('playwright-core');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const PKG = 'app.yaoyorozu.shrine';
const [apk, out] = process.argv.slice(2);
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8' });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

let failures = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failures += 1;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
};
const shot = name => {
  fs.writeFileSync(path.join(out, `${name}.png`), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 }));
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

const step = async (name, run) => {
  try {
    await clearOtherAnr();
    await run();
  } catch (error) {
    check(name, false, String(error.message).split('\n')[0]);
    shot(`fail-${name}`);
  }
};

(async () => {
  fs.mkdirSync(out, { recursive: true });
  adb('install', '-r', '-g', apk);
  adb('shell', 'pm', 'revoke', PKG, 'android.permission.POST_NOTIFICATIONS');

  const [device] = await _android.devices();
  device.setDefaultTimeout(60000);
  const open = async () => {
    adb('shell', 'am', 'start', '-n', `${PKG}/.MainActivity`);
    const view = await device.webView({ pkg: PKG });
    const page = await view.page();
    page.setDefaultTimeout(30000);
    return page;
  };

  let page = await open();
  await step('はじめる', async () => {
    await page.getByRole('button', { name: '神社をひらく' }).waitFor();
    await sleep(3000);
    shot('01-welcome');
    await page.getByLabel('あなたの神社の名前').fill('試しの杜');
    await page.getByRole('button', { name: '神社をひらく' }).click();
    await page.locator('.my-shrine-scene canvas').waitFor();
    await sleep(3000);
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
    await page.locator('.explore-search-input').first().fill('明治神宮');
    await page.locator('button', { hasText: '明治神宮' }).first().click();
    const visit = page.getByRole('button', { name: '着いたので参拝する' });
    await visit.waitFor();
    // 模擬端末は最初の位置が届くまで時間がかかる
    for (let i = 0; i < 6 && !(await page.getByText('ようこそお参りくださいました').isVisible()); i += 1) {
      adb('emu', 'geo', 'fix', '139.6993', '35.6764');
      if (await visit.isVisible()) await visit.click({ timeout: 20000 }).catch(() => undefined);
      await sleep(6000);
    }
    await page.getByText('ようこそお参りくださいました').waitFor({ timeout: 5000 });
    await sleep(1500);
    shot('03-visit');
    check('参拝を記録する', true);
  });

  await step('戻る操作', async () => {
    adb('shell', 'input', 'keyevent', 'BACK');
    await page.locator('dialog[open]').waitFor({ state: 'detached', timeout: 5000 });
    for (let i = 0; i < 2 && !(await page.locator('.my-shrine-scene').isVisible()); i += 1) {
      adb('shell', 'input', 'keyevent', 'BACK');
      await sleep(1000);
    }
    check('戻る操作で小窓、詳細、境内の順に戻る', await page.locator('.my-shrine-scene').isVisible());
  });

  await step('毎日のお知らせ', async () => {
    await page.getByRole('button', { name: '参拝帳' }).click();
    const select = page.locator('.profile-row', { hasText: '毎日のお知らせ' }).locator('select');
    await select.waitFor();
    check('通知の許可は、使うまで求めない', !adb('shell', 'dumpsys', 'activity', 'top').includes('GrantPermissionsActivity'));
    adb('shell', 'pm', 'grant', PKG, 'android.permission.POST_NOTIFICATIONS');
    await select.selectOption('7');
    await sleep(1500);
    check('毎日のお知らせを予約する', adb('shell', 'dumpsys', 'alarm').includes(PKG) && (await select.inputValue()) === '7');
    await select.evaluate(element => element.scrollIntoView({ block: 'center' }));
    shot('04-settings');
    await page.locator('.profile-row', { hasText: '空の色' }).locator('select').selectOption('night');
    await sleep(1000);
    shot('04-settings-night');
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
    await page.getByRole('button', { name: '祈りを捧げる' }).click();
    await page.locator('.prayer-session').waitFor();
    await sleep(4000);
    shot('09-praying');
    check('祈りの終わりを予約する', /TimedNotificationPublisher/.test(adb('shell', 'dumpsys', 'alarm')));
    adb('shell', 'input', 'keyevent', 'BACK');
    await sleep(1500);
    check('祈りの途中で戻ると、アプリを離れる', !adb('shell', 'dumpsys', 'activity', 'activities').match(/topResumedActivity=.*/)?.[0].includes(PKG));
  });

  const crashes = adb('logcat', '-d', '-b', 'crash');
  check('落ちた記録がない', !crashes.includes(PKG), crashes.split('\n').find(line => line.includes(PKG)) || '');
  const anr = [...adb('logcat', '-d', '-b', 'system', '-s', 'ActivityManager:E').matchAll(/ANR in ([\w.]+)/g)].map(match => match[1]);
  check('固まった記録がない', !anr.includes(PKG), anr.length ? `ほかのアプリ: ${[...new Set(anr)].filter(name => name !== PKG).join('、')}` : '');
  await device.close();
  console.log(failures ? `${failures}件の失敗` : 'すべて通りました');
  process.exit(failures ? 1 : 0);
})().catch(error => {
  console.error(error);
  shot('fail');
  process.exit(1);
});
