/** 撮影モードの録画。画面の絵と店の音を一本の動画にして、手元に保存する */
import { t } from './i18n';
import { audioTap } from './sound';
import { store } from './store';

/** 公開ページ（claude.ai のアーティファクト）では、ダウンロードはこの窓口を通す */
interface Downloads { save(f: { filename: string; data: Blob }): Promise<unknown> }
const host = (window as unknown as { claude?: { use?(name: string): Promise<unknown> } }).claude;
export async function keep(filename: string, data: Blob) {
  if (host?.use) { const d = await host.use('downloads') as Downloads | null; if (!d) throw new Error('downloads'); await d.save({ filename, data }); return; }
  const a = document.createElement('a'), url = URL.createObjectURL(data);
  a.href = url; a.download = filename; a.click(); window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

let rec: MediaRecorder | null = null, timer = 0;
const TYPES = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export const canRecord = () => typeof MediaRecorder !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;
export function stopRecording() { if (rec?.state === 'recording') rec.stop(); }
/** seconds 秒で自動的に止まる */
export function record(seconds: number) {
  const canvas = document.querySelector<HTMLCanvasElement>('.stage canvas'), type = canRecord() ? TYPES.find((x) => MediaRecorder.isTypeSupported(x)) : undefined;
  if (!canvas || !type || rec) { if (!rec) store.toast(t('recNo'), 'bad'); return; }
  const video = canvas.captureStream(60), stream = new MediaStream([...video.getVideoTracks(), ...audioTap().getAudioTracks()]), parts: Blob[] = [], end = Date.now() + seconds * 1000;
  rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 18_000_000, audioBitsPerSecond: 192_000 });
  const quit = () => { window.clearInterval(timer); video.getTracks().forEach((x) => x.stop()); rec = null; store.recording = 0; store.hud = true; };
  rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  rec.onerror = () => { quit(); store.toast(t('recNo'), 'bad'); };
  rec.onstop = () => { quit(); void keep(`kura-${store.photo?.form ?? 'showcase'}.${type.startsWith('video/mp4') ? 'mp4' : 'webm'}`, new Blob(parts, { type })).then(() => store.toast(t('recSaved'), 'good'), () => store.toast(t('recNo'), 'bad')); };
  rec.start(1000); store.recording = seconds; store.poke();
  timer = window.setInterval(() => { store.recording = Math.max(0, Math.ceil((end - Date.now()) / 1000)); if (store.recording === 0 || store.view !== 'photo') stopRecording(); store.poke(); }, 250);
}
