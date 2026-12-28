import { useSyncExternalStore } from 'react';

export interface Settings { volume: number; calm: boolean; relaxed: boolean }
const KEY = 'kichu-jingai/settings';
const prefersCalm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function load(): Settings {
  const base: Settings = { volume: 0.7, calm: prefersCalm, relaxed: false };
  try {
    return { ...base, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) };
  } catch {
    return base;
  }
}
let current = load();
const subs = new Set<() => void>();
export const getSettings = () => current;
export function setSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* 保存できない環境でも遊べる */ }
  subs.forEach((f) => f());
}
export const subscribeSettings = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useSettings = () => useSyncExternalStore(subscribeSettings, getSettings);
