// 写真を端末に保存するか、ほかのアプリへ渡す

import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { isNative } from './native';

const toFile = (image: string, name: string): File => {
  const [head, body] = image.split(',') as [string, string];
  const type = /data:([^;]+)/.exec(head)?.[1] ?? 'image/jpeg';
  return new File([Uint8Array.from(atob(body), char => char.charCodeAt(0))], name, { type });
};

/** 指で使う端末では共有の画面を、パソコンではダウンロードを使う */
const canShare = (file: File): boolean =>
  window.matchMedia('(pointer: coarse)').matches && Boolean(navigator.canShare?.({ files: [file] }));

export const sharePicture = async (image: string, name: string): Promise<void> => {
  if (isNative()) {
    try {
      const { uri } = await Filesystem.writeFile({ path: name, data: image.split(',')[1] as string, directory: Directory.Cache });
      await Share.share({ files: [uri] });
    } catch (error) {
      // 閉じただけのときも、ここに来る
      console.warn('写真を渡しませんでした:', error);
    }
    return;
  }

  const file = toFile(image, name);
  if (canShare(file)) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if ((error as Error).name === 'AbortError') return;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

/** リンクを渡す。渡す画面の無い端末では写しとる。写したときだけ true */
export const shareLink = async (url: string, title: string): Promise<boolean> => {
  try {
    if (isNative()) {
      await Share.share({ title, url });
      return false;
    }
    if (window.matchMedia('(pointer: coarse)').matches && navigator.share) {
      await navigator.share({ title, url });
      return false;
    }
  } catch (error) {
    // 閉じただけのときも、ここに来る
    console.warn('リンクを渡しませんでした:', error);
    return false;
  }
  await navigator.clipboard.writeText(url);
  return true;
};
