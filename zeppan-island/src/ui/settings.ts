/** 遊ぶ人の好み。局面の保存とは分けて持つ */
import { useSyncExternalStore } from 'react';

export interface Settings { music: number; sfx: number; motion: boolean; quality: 'high' | 'low'; text: 1 | 1.15 }
const KEY = 'zeppan.settings';
const base: Settings = { music: 0.5, sfx: 0.8, motion: true, quality: 'high', text: 1 };
let cur: Settings = base;
try { cur = { ...base, motion: !matchMedia('(prefers-reduced-motion: reduce)').matches, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) }; } catch { /* 初期値で遊べる */ }
const subs = new Set<() => void>();
export const settings = () => cur;
export function setSettings(p: Partial<Settings>) {
  cur = { ...cur, ...p };
  try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch { /* 保存できなくても、この回は効く */ }
  subs.forEach((f) => f());
}
export const onSettings = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useSettings = () => useSyncExternalStore(onSettings, settings);
