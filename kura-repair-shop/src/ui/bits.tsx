/** 小さな部品。線画の印・判子・計り・紙の窓 */
import { useEffect, useRef, type ReactNode } from 'react';
import { type Grade, type ToolId } from '../engine';
import { t } from './i18n';
import { sfx } from './sound';

const P: Record<ToolId | 'tai' | 'gear' | 'camera' | 'ledger' | 'back' | 'arrow' | 'check' | 'close', ReactNode> = {
  brush: <><path d="M13 3h6l1 11h-8z" /><path d="M10 14h12v4H10z" /><path d="M10.5 18l-1 10M14 18v10.5M18 18v10.5M21.5 18l1 10" /></>, cloth: <><path d="M5 11c5-3 7 2 12-1s7-2 10 0l-2 13c-4 3-6-1-10 1s-6 1-9-1z" /><path d="M8 16c4-2 6 1 9 0s5-1 7 0" /></>,
  fude: <><path d="M26 4L13 19" /><path d="M23 3l5 5" /><path d="M13.5 17.5l2.5 2.4c-2 4-5 6.6-11 8 1.2-5.5 3.5-8.9 8.5-10.4z" /></>, stone: <><path d="M4 13l14-5 10 5-14 6z" /><path d="M4 13v6l10 6v-6M28 13v6l-14 6" /></>,
  powder: <><path d="M12 3h8v15h-8z" /><path d="M12 7h8M12 14h8" /><path d="M13 22v.1M16 23v.1M19 22v.1M14 26v.1M18 27v.1M21 26v.1M11 27v.1" /></>, loupe: <><circle cx="13" cy="13" r="8.5" /><path d="M19.5 19.5L28 28" /><path d="M8.5 12c.5-2.5 2-4 4.5-4.3" /></>,
  blade: <><path d="M5 27L17 15" /><path d="M4 25l3 3 2-2-3-3z" /><path d="M15 13l4 4 9-12c-6 1-10 4-13 8z" /></>, hera: <><path d="M20 4h6L16 22c-2 3-5 5-9 6 1-4 2-7 4-9z" /><path d="M11 19l5 3" /></>,
  tai: <><path d="M27 5L14 18" /><path d="M24 4l4 4" /><path d="M15 15l3 3c-1 4-5 8-12 9 4-3 5-8 9-12z" /></>,
  gear: <><circle cx="16" cy="16" r="4" /><path d="M16 4v5M16 23v5M4 16h5M23 16h5M7.5 7.5l3.6 3.6M20.9 20.9l3.6 3.6M24.5 7.5l-3.6 3.6M11.1 20.9l-3.6 3.6" /></>, camera: <><path d="M4 10h6l2-4h8l2 4h6v16H4z" /><circle cx="16" cy="17.5" r="5" /></>, ledger: <><path d="M8 4h16v24H8z" /><path d="M12 4v24M16 10h5M16 14h5" /></>,
  back: <path d="M19 7l-9 9 9 9" />, arrow: <path d="M13 7l9 9-9 9" />, check: <path d="M7 17l6 6L26 9" />, close: <path d="M8 8l16 16M24 8L8 24" />,
};
export const Icon = ({ n }: { n: keyof typeof P }) => <svg className="icon" viewBox="0 0 32 32" aria-hidden="true">{P[n]}</svg>;
/** 朱の判子 */
export const Seal = ({ g, big }: { g: Grade; big?: boolean }) => <span className={`seal seal-${g}${big ? ' is-big' : ''}`} aria-label={`${g}`}>{g}</span>;
export function Bar({ label, v, note }: { label: string; v: number; note?: string }) { return <div className="axis"><span>{label}{note && <small>{note}</small>}</span><i><em style={{ width: `${v}%` }} /></i><b>{v}</b></div>; }

/** 紙の窓。Esc か、外を押すと閉じる */
export function Sheet({ title, sub, close, children, wide, tone }: { title: string; sub?: string; close?: () => void; children: ReactNode; wide?: boolean; tone?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); d.focus({ preventScroll: true }); return () => d.close(); }, []);
  return (
    <dialog ref={ref} tabIndex={-1} className={`sheet${wide ? ' is-wide' : ''}${tone ? ` ${tone}` : ''}`} aria-label={title} onCancel={(e) => { e.preventDefault(); close?.(); }} onPointerDown={(e) => { if (e.target === ref.current) close?.(); }}>
      <div className="sheet-in"><header><h2>{title}</h2>{sub && <p>{sub}</p>}{close && <button type="button" className="shut" aria-label={t('close')} onClick={() => { sfx.tap(); close(); }}><Icon n="close" /></button>}</header>{children}</div>
    </dialog>
  );
}
