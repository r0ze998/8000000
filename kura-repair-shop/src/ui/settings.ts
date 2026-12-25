/** 遊ぶ人の好み。店の保存とは分けて持つ */
import { useSyncExternalStore } from 'react';

export type Lang = 'ja' | 'en';
export interface Settings { lang: Lang; sfx: number; ambient: number; ambientOn: boolean; quality: 'high' | 'medium' | 'low'; motion: boolean; text: 1 | 1.15; /** 道具を当てる操作。長押しか、押して始めて押して終える切り替えか */ hold: 'press' | 'toggle' }
const KEY = 'kura.settings';
const base: Settings = { lang: 'ja', sfx: 0.85, ambient: 0.6, ambientOn: true, quality: 'high', motion: true, text: 1, hold: 'press' };
let cur: Settings = base;
try { cur = { ...base, /* 電話や板は軽い画質から始める */ quality: matchMedia('(pointer: coarse)').matches ? 'medium' : 'high', motion: !matchMedia('(prefers-reduced-motion: reduce)').matches, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) }; } catch { /* 初期値で遊べる */ }
const subs = new Set<() => void>();
export const settings = () => cur;
export function setSettings(p: Partial<Settings>) {
  cur = { ...cur, ...p };
  try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch { /* 保存できなくても、この回は効く */ }
  subs.forEach((f) => f());
}
export const onSettings = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useSettings = () => useSyncExternalStore(onSettings, settings);
