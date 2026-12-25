/** 時間のかかる計算（質感と、品物の準備）を画面の外で行う */
import type { FormId } from '../engine';
import { readTrace } from '../engine/route';
import { paintItem, paintTile, type Maps, type TileId } from './paint';
import { Session, type Raw } from './session';

export type Job = { t: 'glaze'; form: FormId } | { t: 'tile'; tile: TileId } | { t: 'item'; form: FormId; seed: number; step: number; mask: string | null; trace: string | null };
export type Reply = { maps: Maps } | { raw: Raw };

const port = self as unknown as Worker;
port.onmessage = (e: MessageEvent<{ id: number; job: Job }>) => {
  const { id, job } = e.data;
  if (job.t === 'item') {
    const raw = new Session(job.form, job.seed, job.step, job.mask, undefined, job.trace ? readTrace(job.trace) : null).raw();
    // atlas は次の品でも使い回すので、写しを渡す
    port.postMessage({ id, reply: { raw } satisfies Reply }, [raw.mask.buffer, raw.map.buffer, raw.near.buffer, ...(raw.zone ? [raw.zone.buffer] : [])]);
    return;
  }
  const maps = job.t === 'glaze' ? paintItem(job.form) : paintTile(job.tile);
  port.postMessage({ id, reply: { maps } satisfies Reply }, [maps.color.buffer, maps.normal.buffer, maps.orm.buffer]);
};
