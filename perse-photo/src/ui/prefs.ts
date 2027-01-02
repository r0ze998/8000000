// 設定。この機械にだけ覚えておく。覚えられない所では、その場かぎりになる

export const prefs = { look: 1, volume: 0.8, voice: 1, flip: false, shake: true, name: '', talk: true, taught: false };
const KEY = 'perse-photo';
try { Object.assign(prefs, JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* 使えない所もある */ }
export const keep = (p: Partial<typeof prefs>) => { Object.assign(prefs, p); try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* 同上 */ } };
