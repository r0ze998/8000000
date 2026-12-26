import { useEnglish } from '../engine';

export type Lang = 'ja' | 'en';
const KEY = 'kichu-jingai/lang';

/** URL の ?lang= 、前に選んだ言語、ブラウザーの言語の順で決める */
function pick(): Lang {
  const ok = (v: string | null): v is Lang => v === 'ja' || v === 'en';
  const url = new URLSearchParams(location.search).get('lang');
  if (ok(url)) return url;
  try { const saved = localStorage.getItem(KEY); if (ok(saved)) return saved; } catch { /* 保存できない環境 */ }
  return navigator.language.toLowerCase().startsWith('ja') ? 'ja' : 'en';
}
export const LANG = pick();
export const EN = LANG === 'en';
document.documentElement.lang = LANG;
if (EN) useEnglish();

/** 日本語と英語を並べて書く。片方だけ直し忘れるのを防ぐため、文章は分けて置かない */
export const L = <T,>(ja: T, en: T): T => (EN ? en : ja);

/** 言語を切り替える。文章は起動時に一度だけ決まるので、読み込み直す（題字の画面でだけ呼ぶ） */
export function setLang(lang: Lang): void {
  const url = new URL(location.href);
  try { localStorage.setItem(KEY, lang); url.searchParams.delete('lang'); } catch { url.searchParams.set('lang', lang); }
  if (url.searchParams.has('lang')) url.searchParams.set('lang', lang);
  location.replace(url);
}
