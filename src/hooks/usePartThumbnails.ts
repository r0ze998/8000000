import { useEffect, useState } from 'react';
import type { AvatarPictureId } from '../constants/avatar';
import type { IslandPictureId } from '../constants/islands';
import type { RoomPictureId } from '../constants/room';
import type { EtoId } from '../scene/eto';
import type { FeastPictureId } from '../scene/matsuri';
import type { SignId } from '../scene/signs';
import { FindId, GuestId, KamiId, PartId, WearId } from '../types';

export type KamiPictureId = `kami-${KamiId}`;
export type PictureId = PartId | GuestId | FindId | SignId | EtoId | KamiPictureId | AvatarPictureId | WearPictureId | IslandPictureId | RoomPictureId | FeastPictureId;

export type WearPictureId = `wear-${WearId}`;
type Listener = (image: string) => void;

const cache = new Map<PictureId, string>();
const waiting = new Map<PictureId, Set<Listener>>();
let isRunning = false;

/** 1枚ずつ、画面の動きを止めない間隔で描く */
const run = async () => {
  if (isRunning) return;
  isRunning = true;
  try {
    const { renderThumbnail } = await import('../scene/thumbnails');
    while (waiting.size) {
      const [id, listeners] = waiting.entries().next().value as [PictureId, Set<Listener>];
      waiting.delete(id);
      const image = renderThumbnail(id);
      cache.set(id, image);
      listeners.forEach(listener => listener(image));
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  } catch (error) {
    console.error('部品の絵を作れませんでした:', error);
    waiting.clear();
  } finally {
    isRunning = false;
  }
};

/** 部品の小さな絵。見える所に来てから描き、使い回す */
export function usePartThumbnail(id: PictureId, isVisible = true): string | undefined {
  const [image, setImage] = useState<{ id: PictureId; src: string } | null>(null);
  const known = cache.get(id);

  useEffect(() => {
    if (!isVisible || cache.has(id)) return undefined;
    const listener: Listener = src => setImage({ id, src });
    const listeners = waiting.get(id) ?? new Set();
    listeners.add(listener);
    waiting.set(id, listeners);
    // 先に画面を出してから描く
    const timer = setTimeout(run, 60);
    return () => {
      clearTimeout(timer);
      listeners.delete(listener);
      if (!listeners.size && waiting.get(id) === listeners) waiting.delete(id);
    };
  }, [id, isVisible]);

  return known ?? (image?.id === id ? image.src : undefined);
}

export default usePartThumbnail;
