import { useEffect, useState } from 'react';
import { AwayPhoto } from '../types';

/** 覚えておく枚数。これより前に見たものは、また描く */
const KEEP = 60;
const cache = new Map<string, string>();
let queue: Promise<unknown> = Promise.resolve();

const draw = async (photo: AwayPhoto): Promise<string> => {
  const known = cache.get(photo.id);
  if (known) return known;
  const { renderPhoto } = await import('../scene/photo');
  // 1枚ごとに手を離し、操作が引っかからないようにする
  await new Promise(resolve => setTimeout(resolve, 30));
  const image = renderPhoto(photo);
  cache.set(photo.id, image);
  if (cache.size > KEEP) cache.delete(cache.keys().next().value as string);
  return image;
};

/** 留守の間の写真の絵。見える所に来てから、1枚ずつ描く。描けなければ null */
export function usePhotoImage(photo: AwayPhoto, isVisible = true): string | null | undefined {
  const [image, setImage] = useState<{ id: string; src: string | null } | null>(null);
  const known = cache.get(photo.id);

  useEffect(() => {
    if (!isVisible || cache.has(photo.id)) return undefined;
    let isActive = true;
    queue = queue.then(async () => {
      if (!isActive) return;
      try {
        const src = await draw(photo);
        if (isActive) setImage({ id: photo.id, src });
      } catch (error) {
        console.error('写真を描けませんでした:', error);
        if (isActive) setImage({ id: photo.id, src: null });
      }
    });
    return () => {
      isActive = false;
    };
  }, [photo, isVisible]);

  return known ?? (image?.id === photo.id ? image.src : undefined);
}

export default usePhotoImage;
