/** 机の上で動かす包み。画面は ../dist をそのまま使い、保存だけを一つのファイルにする。
 *  Steam が居なくても遊べる。番号は試しの 480（Valve の見本）で、本番の番号は登録のあとに替える */
const { app, BrowserWindow, ipcMain, net, protocol } = require('electron'), fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const APP_ID = Number(process.env.JINJA_APP_ID ?? 480), KEYS = /^jinja\.(toshi|hako(\.set)?|kadai(\.\d{1,2})?)$/, ROOT = app.isPackaged ? path.join(process.resourcesPath, 'dist') : path.join(__dirname, '..', 'dist');
if (process.env.JINJA_HOME) app.setPath('userData', process.env.JINJA_HOME);
const dir = () => path.join(app.getPath('userData'), 'save'), file = (k) => path.join(dir(), `${k}.json`);
/** 書きかけで落ちても前の記録が残るよう、別名に書いてから差し替える */
const shelf = { get: (k) => { for (const f of [file(k), `${file(k)}.old`]) try { const t = fs.readFileSync(f, 'utf8'); JSON.parse(t); return t; } catch { /* 次を試す */ } return null; }, set: (k, v) => { fs.mkdirSync(dir(), { recursive: true }); fs.writeFileSync(`${file(k)}.new`, v); if (fs.existsSync(file(k))) fs.copyFileSync(file(k), `${file(k)}.old`); fs.renameSync(`${file(k)}.new`, file(k)); return true; }, drop: (k) => { for (const f of [file(k), `${file(k)}.old`]) fs.rmSync(f, { force: true }); return true; } };
ipcMain.on('shelf', (e, op, k, v) => { try { e.returnValue = typeof k === 'string' && KEYS.test(k) && Object.hasOwn(shelf, op) && (op !== 'set' || typeof v === 'string') ? { ok: true, v: shelf[op](k, v) } : { ok: false }; } catch (err) { console.error(err); e.returnValue = { ok: false }; } });
ipcMain.on('quit', () => app.quit());
protocol.registerSchemesAsPrivileged([{ scheme: 'jinja', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
/** Steam につなぐ。居なければ、わけを一行残して先へ進む */
function steam() { /* 確かめ（check.mjs）が読む */ try { const c = require('steamworks.js').init(APP_ID); globalThis.jinjaSteam = `つながった（${c.utils.getAppId()}）`; } catch (e) { globalThis.jinjaSteam = `つながらない：${String(e.message ?? e).split('\n')[0]}`; } }
if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(() => {
  steam(); console.log('Steam：', globalThis.jinjaSteam); protocol.handle('jinja', (q) => { const f = path.normalize(path.join(ROOT, decodeURIComponent(new URL(q.url).pathname))); return f.startsWith(ROOT + path.sep) ? net.fetch(pathToFileURL(f).toString()) : new Response('', { status: 404 }); });
  const w = new BrowserWindow({ width: 1280, height: 800, minWidth: 960, minHeight: 600, backgroundColor: '#14110f', autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', (e, u) => { if (!u.startsWith('jinja://app/')) e.preventDefault(); }); w.webContents.on('before-input-event', (_, i) => { if (i.type === 'keyDown' && i.key === 'F11') w.setFullScreen(!w.isFullScreen()); }); void w.loadURL(`jinja://app/index.html${process.env.JINJA_QUERY ?? ''}`);
});
app.on('window-all-closed', () => app.quit());
