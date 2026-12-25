/** 確認専用：大文字のキーで局面へ飛ぶ。公開する game.js には入らない */
import T from './gen/tries.json';
import { rail } from './dom';
import { store } from '../src/ui/store';
declare const spawn: (o: { style: string; text: string }) => unknown;
declare const canvas: { width: number };
const load = (k: string) => { const s = structuredClone((T as Record<string, unknown>)[k]); store.toTitle(); store.game = s as never; store.sel = (store.game as unknown as { actors: { you: { loc: never } } }).actors.you.loc; store.night = null; store.poke(); };
const fx = (f: unknown) => { load('D'); store.fx = f as never; store.poke(); };
export function jump(key: string): boolean {
  if (key === '$') { const p = canvas.width < 800, y = p ? 242 : 200, h = p ? 260 : 325; rail.fake = [[canvas.width - 48, y, 43, h]]; spawn({ style: `position:absolute;left:${canvas.width - 48}px;top:${y}px;width:43px;height:${h}px;background:#102;border-radius:20px;z-index:999;pointer-events:none;`, text: '' }); return true; }
  if (key === 'Q') { fx({ f: 'obtain', card: 9, how: '遺跡・最深部' }); return true; }
  if (key === 'O') { fx({ f: 'cut', glyph: '奪', title: 'STEAL', text: '買占め屋ゼニヤが、双子の版木を奪いに来た。', tone: 'shu', face: 'reseller' }); return true; }
  if (key === 'Z') { fx({ f: 'deplete', card: 4 }); return true; }
  if (key === 'J') { load('B'); store.go('book'); return true; }
  if (key === 'T') { load('B'); store.go('log'); return true; }
  if (key === 'I') { load('R'); store.go('people'); return true; }
  if (key === 'H') { load('D'); store.open({ m: 'card', card: 8 }); return true; }
  if (key === 'F') { load('W'); store.send({ c: 'endDay' }); return true; }
  if (key === 'A') { load('W'); store.send({ c: 'endDay' }); for (let i = 0; i < 9 && store.game!.phase !== 'day'; i++) { store.skipAll(); store.send({ c: 'yield' }); } store.skipAll(); return true; }
  if (key === 'C') { load('C'); store.send({ c: 'play', card: store.game!.battle!.you.hand[0]! }); return true; }
  if (key === 'V') { load('V'); store.send({ c: 'play', card: store.game!.battle!.you.hand[0]! }); return true; }
  if (key === 'M') { load('M'); store.go('market'); return true; }
  if (key === 'K') { load('K'); store.open({ m: 'spell', spell: 'STEAL' }); return true; }
  if (key in T && /^[A-Z]$/.test(key)) { load(key); return true; }
  return false;
}
