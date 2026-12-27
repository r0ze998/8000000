// ホーム画面のウィジェットに渡すもの。何を出すかはここで決め、端末側は時刻に合うものを選んで並べるだけにする

import { App } from '@capacitor/app';
import { registerPlugin } from '@capacitor/core';
import { GameState, PlacedPart, Season, Sky } from '../types';
import { nextTurn, turnStart } from './away';
import { getPresentGuests, PresentGuest } from './guests';
import { countVisitedShrines, dayKey } from './shrineGame';
import { getFestival, getKou } from './koyomi';
import { isMourning } from './mourning';
import { isNative, quietly } from './native';
import { getSky } from './skyUtils';

/** ウィジェットを押したときに届く。端末側にも同じものを書いてある */
const WIDGET_URL = 'yaoyorozu://pray';

/** 絵の作り方を変えたら上げる。端末に残っている古い絵を描き直す */
const ART_VERSION = 2;
const SAVE_DELAY = 2500;

export interface WidgetLine {
  /** この時刻まで出す。最後の1つには無い */
  until?: number;
  title: string;
  note: string;
}

/** 来客のいる絵を、この間だけ出す。過ぎたら、来客のいない空の絵に戻る */
export interface WidgetVisit {
  from: number;
  until: number;
  image: string;
}

export interface WidgetData {
  /** 絵の元になったもの。同じなら描き直さない。1行目が境内、2行目が来客 */
  art: string;
  name: string;
  /** 0時から23時までの空 */
  skies: Sky[];
  lines: WidgetLine[];
  visits: WidgetVisit[];
}

interface WidgetPlugin {
  /** 保存してある絵の元。まだなければ空。端末によっては入れ物ごと無い */
  getArt(): Promise<{ art?: string } | undefined>;
  /** files は、ファイル名と PNG の中身。渡さなかった絵はそのまま残す */
  save(options: { data: string; files: Record<string, string> }): Promise<void>;
  /** 端末の確認画面を出す。Android だけ */
  pin(): Promise<{ isSupported: boolean }>;
}

const Widget = registerPlugin<WidgetPlugin>('ShrineWidget');

const midnightAfter = (now: number, days: number): number => {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date.getTime();
};

/** 開かなくても、暦の言葉が移っていく日数 */
const KOYOMI_DAYS = 40;

/** 開かないまま日が変わっても、今日の祈りや暦がずれないよう、先の分まで決めておく */
export const getWidgetLines = (state: GameState, now: number): WidgetLine[] => {
  const isDone = [...state.visits, ...state.prayers].some(item => dayKey(item.timestamp) === dayKey(now));
  const invite = '手を合わせる';
  const lines: WidgetLine[] = [];
  for (let day = 0; day < KOYOMI_DAYS; day += 1) {
    const from = midnightAfter(now, day);
    // 忌中のあいだは、誘わない
    const title = day === 0 && isDone ? '手を合わせました' : isMourning(state, from) ? '静かに過ごす日' : invite;
    const isResting = isMourning(state, from);
    const note = ((isResting ? null : getFestival(from)) ?? getKou(from)).name;
    const last = lines[lines.length - 1];
    // 同じ言葉が続く日は、1つにまとめる
    if (last && last.title === title && last.note === note) last.until = midnightAfter(now, day + 1);
    else lines.push({ until: midnightAfter(now, day + 1), title, note });
  }
  const visited = countVisitedShrines(state);
  lines.push({ title: invite, note: visited > 0 ? `参拝した神社 ${visited}社` : '祈ると、境内が育ちます' });
  return lines;
};

export const getWidgetSkies = (state: GameState): Sky[] =>
  Array.from({ length: 24 }, (_, hour) => getSky(state.settings.sky, new Date(2000, 0, 1, hour)));

/** 先に描いておく時間帯の数。まる1日と少し。ウィジェットが使える記憶は少ないので、増やしすぎない */
const VISIT_TURNS = 6;

export interface VisitScene {
  image: string;
  sky: Sky;
  guests: PresentGuest[];
}

/** これから来る顔ぶれと、出す時間。同じ絵は1枚で済ませる */
export const listWidgetVisits = (state: GameState, now: number): { visits: WidgetVisit[]; scenes: VisitScene[] } => {
  const visits: WidgetVisit[] = [];
  const scenes: VisitScene[] = [];
  for (let i = 0, from = turnStart(now); i < VISIT_TURNS; i += 1, from = nextTurn(from)) {
    // きょう祈って増えた来客も入るよう、いまの時間帯だけは今の時刻で見る
    const guests = getPresentGuests(state, Math.max(from, i === 0 ? now : from));
    if (!guests.length) continue;
    const sky = getSky(state.settings.sky, new Date(from));
    const key = JSON.stringify([sky, guests]);
    let scene = scenes.find(item => JSON.stringify([item.sky, item.guests]) === key);
    if (!scene) {
      scene = { image: `guest-${scenes.length}`, sky, guests };
      scenes.push(scene);
    }
    visits.push({ from, until: nextTurn(from), image: scene.image });
  }
  return { visits, scenes };
};

const getArtKey = (placed: PlacedPart[], season: Season, skies: Sky[]) =>
  JSON.stringify([ART_VERSION, season, [...new Set(skies)], placed.map(({ x, y, partId, rotation }) => [x, y, partId, rotation])]);

const toBase64 = (dataUrl: string) => dataUrl.slice(dataUrl.indexOf(',') + 1);

/** canDraw が false なら、絵は前のままにして言葉だけを渡す */
const saveWidget = async (state: GameState, name: string, season: Season, canDraw: boolean, isStale: () => boolean) => {
  const skies = getWidgetSkies(state);
  const { visits, scenes } = listWidgetVisits(state, Date.now());
  const [land, guests] = [getArtKey(state.placed, season, skies), JSON.stringify(scenes)];
  const files: Record<string, string> = {};
  const saved = (await Widget.getArt())?.art;
  const [savedLand, savedGuests] = (saved ?? '').split('\n');
  let art = `${land}\n${guests}`;
  // まだ描いていない顔ぶれは、出さない
  let shown = visits;
  if (saved !== art && !canDraw) {
    if (!saved) return;
    art = saved;
    if (savedLand !== land || savedGuests !== guests) shown = [];
  } else if (saved !== art) {
    const { renderWidgetArt } = await import('../scene/widgetArt');
    const images = await renderWidgetArt(state.placed, season, savedLand === land ? [] : [...new Set(skies)], scenes);
    Object.entries(images).forEach(([name, image]) => {
      files[name] = toBase64(image);
    });
  }
  if (isStale()) return;
  const data: WidgetData = { art, name, skies, lines: getWidgetLines(state, Date.now()), visits: shown };
  await Widget.save({ data: JSON.stringify(data), files });
};

/** 少し待ってから渡す。その前にアプリを離れるなら、言葉だけ先に渡す。中身が変わったら、戻り値を呼んで取り消す */
export const syncWidget = (state: GameState, name: string, season: Season): (() => void) => {
  if (!isNative()) return () => undefined;
  let isStale = false;
  let isSaved = false;
  const save = (canDraw: boolean) =>
    saveWidget(state, name, season, canDraw, () => isStale).catch(error => console.warn('ウィジェットを更新できませんでした:', error));
  const timer = setTimeout(() => {
    isSaved = true;
    save(true);
  }, SAVE_DELAY);
  const handleLeave = () => {
    if (document.hidden && !isSaved) save(false);
  };
  document.addEventListener('visibilitychange', handleLeave);
  return () => {
    isStale = true;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', handleLeave);
  };
};

/** 端末から直接は置けないときの案内 */
export const WIDGET_GUIDE = 'ホーム画面の何もない所を長く押し、「ウィジェット」から8000000を選んでください';

/** ホーム画面に置くかを端末に尋ねてもらう。端末が対応していなければ false */
export const pinWidget = async (): Promise<boolean> => (await Widget.pin()).isSupported;

export const listenWidget = (onPray: () => void): (() => void) => {
  if (!isNative()) return () => undefined;
  const listener = App.addListener('appUrlOpen', ({ url }) => {
    if (url.startsWith(WIDGET_URL)) onPray();
  });
  return () => quietly(listener.then(handle => handle.remove()));
};
