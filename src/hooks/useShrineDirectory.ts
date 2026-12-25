import { useCallback, useEffect, useMemo, useState } from 'react';
import { Shrine } from '../types';

type Row = [string, string, number, number, number, string, string, number];

interface DirectoryFile {
  prefectures: string[];
  shrines: Row[];
}

const DATA_URL = `${process.env.PUBLIC_URL}/data/shrines.json`;

let request: Promise<Shrine[]> | null = null;

const loadDirectory = (): Promise<Shrine[]> => {
  if (!request) {
    request = fetch(DATA_URL)
      .then(response => {
        if (!response.ok) throw new Error(`神社データ: ${response.status}`);
        return response.json() as Promise<DirectoryFile>;
      })
      .then(({ prefectures, shrines }) =>
        shrines.map(([id, name, lat, lng, prefecture, city, kana]) => ({
          id,
          name,
          kana: kana || undefined,
          location: { lat, lng, address: [prefectures[prefecture], city].filter(Boolean).join(' ') }
        }))
      )
      .catch(error => {
        // 次に開いたとき、もう一度取りに行けるようにする
        request = null;
        throw error;
      });
  }
  return request;
};

/** 全国の神社。よく知られた順に並んでいる */
export function useShrineDirectory(customShrines: Shrine[]) {
  const [directory, setDirectory] = useState<Shrine[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const load = useCallback(() => {
    setStatus('loading');
    loadDirectory().then(
      list => {
        setDirectory(list);
        setStatus('ready');
      },
      error => {
        console.error('神社データを読み込めませんでした:', error);
        setStatus('error');
      }
    );
  }, []);

  useEffect(load, [load]);

  const shrines = useMemo(() => [...customShrines, ...directory], [customShrines, directory]);
  return { shrines, status, retry: load };
}

export default useShrineDirectory;
