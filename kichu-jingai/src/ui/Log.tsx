import { useEffect, useRef } from 'react';
import { sfx } from './audio';
import { L } from './lang';

export interface Heard { who?: string; text: string; /** 自分で選んだ答え */ mine?: boolean }
const MAX = 240;
let heard: Heard[] = [];
/** 聞いた言葉を控える。論戦でめぐる証言のように、直前に聞いたばかりのものは重ねない */
export function hear(x: Heard): void {
  if (!x.text.trim() || heard.slice(-14).some((y) => y.who === x.who && y.text === x.text)) return;
  heard = [...heard, x].slice(-MAX);
}
export const clearLog = (): void => { heard = []; };

export function LogList() {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { const e = end.current; if (e) e.scrollTop = e.scrollHeight; }, []);
  return (
    <div className="heard" ref={end} tabIndex={0}>
      {heard.length === 0 && <p className="none">{L('まだ、何も聞いていない。', 'You haven’t heard anything yet.')}</p>}
      {heard.map((x, i) => <p key={i} className={x.mine ? 'mine' : x.who ? '' : 'nar'}>{x.who && x.who !== heard[i - 1]?.who && <b>{x.who}</b>}<span>{x.text}</span></p>)}
    </div>
  );
}

/** 台詞の読み返し。開いている間は、下の場面へ入力を渡さない */
export function LogPanel({ onClose }: { onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    sfx.page();
    box.current?.querySelector<HTMLElement>('.heard')?.focus();
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key.toLowerCase() === 'l') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) onClose(); return; }
      if (!['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', 'Tab'].includes(e.key) && !(e.target as HTMLElement).closest?.('.log button')) e.preventDefault();
      e.stopPropagation();
    };
    addEventListener('keydown', on, true);
    return () => removeEventListener('keydown', on, true);
  }, [onClose]);
  return (
    <div className="panel log" role="dialog" aria-label={L('読み返す', 'Log')} ref={box} onPointerDown={(e) => e.stopPropagation()}>
      <div className="book"><header><h3>{L('読み返す', 'Log')}</h3><button type="button" className="btn" onClick={onClose}>{L('閉じる', 'Close')}</button></header><LogList /></div>
    </div>
  );
}
