import { useEffect, useState } from 'react';
import { PartId } from '../types';

type Thumbnails = Partial<Record<PartId, string>>;

let cache: Thumbnails | null = null;

/** 部品の小さな絵。最初に使うとき、1度だけ描いて使い回す */
export function usePartThumbnails(): Thumbnails {
  const [thumbnails, setThumbnails] = useState<Thumbnails>(cache ?? {});

  useEffect(() => {
    if (cache) return undefined;
    // 先に画面を出してから描く
    const timer = setTimeout(async () => {
      try {
        const { renderThumbnails } = await import('../scene/thumbnails');
        cache = renderThumbnails();
        setThumbnails(cache);
      } catch (error) {
        console.error('部品の絵を作れませんでした:', error);
      }
    }, 60);
    return () => clearTimeout(timer);
  }, []);

  return thumbnails;
}

export default usePartThumbnails;
