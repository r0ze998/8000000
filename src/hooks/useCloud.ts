import { useCallback, useEffect, useRef, useState } from 'react';
import { GameState } from '../types';
import * as cloud from '../utils/cloud';
import { parseGameState } from '../utils/gameStorage';
import { joinSnapshot, sanitizeGameState } from '../utils/snapshot';

/** 続けて触っているあいだは待ち、落ち着いてから預ける */
const SETTLE_MS = 4000;

/** loading: ログインしているか確かめている / choose: 島が2つあり、本人に選んでもらう / waiting: 圏外など */
export type CloudStatus = 'loading' | 'out' | 'syncing' | 'saved' | 'choose' | 'waiting';

interface CloudOptions {
  state: GameState;
  shrineName: string;
  /** 神社が生まれる前か、祈りの途中。記録を入れ替えない */
  isBusy: boolean;
  /** 戻した記録を入れる。読めなければ null */
  onTake: (state: GameState, shrineName: string | null) => GameState | null;
}

/** ログインと、記録の預けはずし。App で1度だけ使う */
export function useCloud({ state, shrineName, isBusy, onTake }: CloudOptions) {
  const [status, setStatus] = useState<CloudStatus>(cloud.hasCloud ? 'loading' : 'out');
  const [head, setHead] = useState<cloud.CloudHead | null>(null);
  /** 今回のログインで、預けた島を戻した */
  const [isTaken, setIsTaken] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  const latest = useRef({ state, shrineName, isBusy, onTake, userId });
  latest.current = { state, shrineName, isBusy, onTake, userId };
  /** 1つずつ進める。重なると、自分の預けた分を他の端末のものと見まちがえる */
  const queue = useRef<Promise<void>>(Promise.resolve());

  const run = useCallback((choice?: 'cloud' | 'device') => {
    queue.current = queue.current.then(async () => {
      const { userId: id } = latest.current;
      if (!id) return;
      try {
        const remote = await cloud.readHead();
        const { state: own, shrineName: name, isBusy: isHeld, userId: still } = latest.current;
        // 待つあいだに、ログアウトしたか、祈りはじめた
        if (still !== id) return;
        const mark = cloud.loadMark(id);
        const progress = cloud.toProgress(own, name);
        const planned = cloud.planSync(remote, mark, cloud.hasRecords(own), progress);
        const step = choice && remote ? (choice === 'cloud' ? 'take' : 'save') : planned;
        setHead(remote);

        if (step === 'choose') {
          setStatus('choose');
          return;
        }
        if (step === 'take' && remote) {
          if (isHeld && cloud.hasRecords(own)) return;
          setStatus('syncing');
          const content = parseGameState(await cloud.readContent(remote.id));
          if (latest.current.userId !== id) return;
          const next = content && latest.current.onTake(joinSnapshot(content, latest.current.state, mark.masks), remote.shrineName);
          if (!next) throw new Error('預けた記録を読めませんでした');
          setIsTaken(true);
          cloud.saveMark({ ...mark, base: remote.id, progress: cloud.toProgress(next, remote.shrineName ?? name) });
        }
        if (step === 'save') {
          setStatus('syncing');
          const content = await sanitizeGameState(own, mark.secret, mark.masks);
          const base = await cloud.writeContent(content, name, remote?.id ?? null, choice === 'device');
          // 見てから預けるまでのあいだに、ほかの端末が預けた。もう一度見くらべる
          if (base === 'newer') {
            setTimeout(() => run(), 0);
            return;
          }
          if (latest.current.userId !== id) return;
          setIsTaken(false);
          cloud.saveMark({ ...mark, base, progress });
          setHead({ id: base, savedAt: Date.now(), shrineName: name });
        }
        setStatus('saved');
      } catch (error) {
        console.warn('記録を預けられませんでした:', error);
        if (latest.current.userId === id) setStatus('waiting');
      }
    });
    return queue.current;
  }, []);

  // ログインしているか
  useEffect(() => {
    if (!cloud.hasCloud) return undefined;
    let isActive = true;
    let stop: () => void = () => undefined;
    const fail = () => isActive && setMessage('ログインできませんでした。もう一度お試しください');
    const stopListening = cloud.listenLogin(fail);
    cloud.getClient().then(
      client => {
        if (!isActive) return;
        const { data } = client.auth.onAuthStateChange((_event, session) => {
          setUserId(session?.user.id ?? null);
          if (session) setMessage(null);
          else {
            setStatus('out');
            setIsTaken(false);
          }
        });
        stop = () => data.subscription.unsubscribe();
      },
      () => isActive && setStatus('out')
    );
    return () => {
      isActive = false;
      stop();
      stopListening();
    };
  }, []);

  const progress = userId ? cloud.toProgress(state, shrineName) : null;

  // ログインした直後と、祈りが終わったとき
  useEffect(() => {
    if (userId && !isBusy) run();
  }, [userId, isBusy, run]);

  // 記録が変わったら、少し待って預ける
  useEffect(() => {
    if (progress === null) return undefined;
    const timer = setTimeout(() => run(), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [progress, run]);

  // 離れるときは待たずに預け、戻ったときは、ほかの端末で進んでいないかを見る
  useEffect(() => {
    if (!userId) return undefined;
    const sync = () => {
      run();
    };
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('online', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('online', sync);
    };
  }, [userId, run]);

  const signIn = useCallback(async (provider: cloud.LoginProvider) => {
    setMessage(null);
    try {
      await cloud.signIn(provider);
    } catch (error) {
      console.warn('ログインの画面を開けませんでした:', error);
      setMessage('ログインの画面を開けませんでした。電波のよい所でお試しください');
    }
  }, []);

  const signOut = useCallback(async () => {
    await run();
    await cloud.signOut();
  }, [run]);

  /** 端末の記録を消したとき。からの記録で上書きしないよう、預けた分は残して離れる */
  const leave = useCallback(async () => {
    if (!latest.current.userId) return;
    latest.current.userId = null;
    cloud.saveMark(null);
    await cloud.signOut();
  }, []);

  const erase = useCallback(async () => {
    await queue.current;
    const result = await cloud.eraseAccount();
    if (result !== 'canceled') cloud.saveMark(null);
    return result;
  }, []);

  return { isAvailable: cloud.hasCloud, isIn: userId !== null, status, head, isTaken, message, signIn, signOut, leave, erase, choose: run };
}

export type Cloud = ReturnType<typeof useCloud>;

export default useCloud;
