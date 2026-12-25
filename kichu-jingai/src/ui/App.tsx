import { useCallback, useEffect, useState } from 'react';
import { newGame, retry, type GameState, type PersonId, type RoomId } from '../engine';
import { Accuse } from './Accuse';
import { setMusic, sfx } from './audio';
import { Stage } from './bits';
import { Debate } from './Debate';
import { Lost, Won } from './Ending';
import { Title } from './Intro';
import { Investigate } from './Investigate';
import { beforeDawn, blackout, epilogue, secondWill, type Said } from './acts';
import { cleared, isMain, MAIN_SEED, markCleared } from './main';
import { EPISODES, fortyNinth, MEMORY, riceBall, seasons } from './main/nights';
import * as main from './main/script';
import { Vigil } from './main/Vigil';
import { Play, Prologue } from './Prologue';
import { joined, SINS, type Beat } from './story';
import { preloadLayers } from './Relit';
import { roomLayers } from './rooms';
import { Notebook, SettingsPanel, type Marks } from './Panels';

const fixedSeed = (): number | null => {
  const s = new URLSearchParams(location.search).get('seed');
  return s && /^\d{1,9}$/.test(s) ? Number(s) : null;
};
/** 「別の夜」の事件。本編の番号だけは引かない */
const randomSeed = (): number => { const n = 1 + (crypto.getRandomValues(new Uint32Array(1))[0]! % 999_999); return n === MAIN_SEED ? randomSeed() : n; };

export function App() {
  const [screen, setScreen] = useState<'title' | 'story' | 'game'>('title');
  const [g, setG] = useState<GameState | null>(null);
  const [run, setRun] = useState(0);
  /** 物語の中で口にしたことと、拾った筆談の紙。結末で返ってくる */
  const [said, setSaid] = useState<Said>({});
  const [notes, setNotes] = useState<RoomId[]>([]);
  /** 見終えた幕間の数。4 で結末まで済み */
  const [told, setTold] = useState(0);
  /** 幕間は、いくつかの場面をつないで一つにする。part はその何番目か */
  const [part, setPart] = useState(0);
  /** 本編をもう一度遊ぶとき。見た場面は飛ばし、寝ずの番だけを挟む */
  const [replay, setReplay] = useState(false);
  const [book, setBook] = useState(false);
  const [opt, setOpt] = useState(false);
  const [marks, setMarks] = useState<Marks>({});

  const begin = (seed: number, skipStory = false) => {
    const fresh = newGame(seed);
    preloadLayers(roomLayers(fresh.case.acts[0]!.rooms[0]!)); // 序章のうちに、最初の部屋を取り寄せておく
    setG(fresh); setMarks({}); setRun((r) => r + 1); setBook(false); setTold(skipStory && seed !== MAIN_SEED ? 4 : 0); setPart(0); setReplay(skipStory); setNotes([]);
    setSaid((s) => ({ sin: s.sin, pact: s.pact, pain: s.pain, kin: seed === MAIN_SEED ? undefined : s.kin, rice: s.rice, promise: s.promise }));
    setScreen(skipStory ? 'game' : 'story');
  };
  const title = () => { setMusic('off'); setOpt(false); setBook(false); setG(null); setScreen('title'); };
  const mark = useCallback((p: PersonId) => setMarks((m) => ({ ...m, [p]: (((m[p] ?? 0) + 1) % 4) as 0 | 1 | 2 | 3 })), []);
  const closeBook = useCallback(() => setBook(false), []);
  const closeOpt = useCallback(() => setOpt(false), []);

  const chapter = !g || screen !== 'game' ? 0 : g.phase === 'investigate' ? g.act : g.phase === 'accuse' ? 3 : g.phase === 'won' ? 4 : 0;
  const telling = chapter > told;
  const playing = screen === 'game' && g && !telling && g.phase !== 'won' && g.phase !== 'lost';
  useEffect(() => {
    if (!playing || book || opt) return;
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Tab') { e.preventDefault(); setBook(true); }
      if (e.key === 'Escape') setOpt(true);
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [playing, book, opt]);
  useEffect(() => { if (import.meta.env.DEV) Object.assign(window, { __kichu: { g, setG } }); }, [g]);

  const over = g?.phase === 'won' && isMain(g) && !telling;
  useEffect(() => { if (over) markCleared(); }, [over]);

  const tell = (id: string, value: string) => setSaid((s) => ({ ...s, [id]: value }));
  /** 幕間の場面。'vigil' は寝ずの番 */
  const parts = (): (Beat[] | 'vigil')[] => {
    if (!g) return [];
    if (!isMain(g)) return [chapter === 1 ? blackout(said) : chapter === 2 ? secondWill() : chapter === 3 ? beforeDawn() : epilogue(g, said, notes.length)];
    if (chapter === 4) return [main.epilogue(said, notes.length), fortyNinth(said, g.bonds)];
    if (replay) return ['vigil'];
    return chapter === 1 ? [main.blackout(said), riceBall, 'vigil'] : chapter === 2 ? [main.secondWill(), seasons, 'vigil'] : ['vigil', main.beforeDawn()];
  };
  const onward = () => { if (part + 1 < parts().length) setPart(part + 1); else { setTold(chapter); setPart(0); } };
  const act = telling ? parts()[part] : undefined;
  const common = g ? { g, setG, notes, onBook: () => { sfx.page(); setBook(true); } } : null;
  // 開発中だけ。?scene=fathersLie で一場面を直接ひらく
  const probe = import.meta.env.DEV ? new URLSearchParams(location.search).get('scene') : null;
  if (probe) {
    const t = { ...said, sin: SINS[0], pain: 'ache' as const, fate: 'let' as const, rice: 'good' as const, promise: 'yes' as const, name: '灯' };
    const all6 = { soichi: 2, hisako: 2, renji: 2, chiyo: 2, makabe: 2, haitani: 2 };
    const all: Record<string, Beat[]> = { prologue: main.prologue, blackout: main.blackout(t), borrowed: main.borrowed, will: main.secondWill(), dawn: main.beforeDawn(), lie: main.fathersLie, own: main.herOwnSin(true, t), last: main.lastQuestion, let: main.epilogue(t, 6), sent: main.epilogue({ ...t, fate: 'sent' }, 6), rice: riceBall, seasons, feast: fortyNinth(t, all6), feast2: fortyNinth({ ...t, fate: 'sent' }, all6),
      ...Object.fromEntries(Object.entries(MEMORY).map(([p, b]) => [`m-${p}`, b])), ...Object.fromEntries(Object.entries(EPISODES).flatMap(([p, e]) => e.map((x, i) => [`${p}${i + 1}`, x.beats]))) };
    return <Stage><Play beats={(all[probe] ?? []).slice(0)} at={Number(new URLSearchParams(location.search).get('at') ?? 0)} time="" sin={SINS[0]} known={{ name: '灯' }} onDone={() => undefined} /></Stage>;
  }
  return (
    <Stage>
      {screen === 'title' && <Title seed={fixedSeed()} onStart={() => { setSaid({}); begin(fixedSeed() ?? MAIN_SEED); }} onOther={cleared() ? () => { setSaid({}); begin(randomSeed()); } : undefined} />}
      {screen === 'story' && g && <Prologue beats={isMain(g) ? main.prologue : undefined} onChoose={tell} time={g.case.slots[g.case.deathSlot]!} sin={said.sin} onSin={(sin) => setSaid((s) => ({ ...s, sin }))} onDone={() => setScreen('game')} />}
      {screen === 'game' && g && act && (act === 'vigil' ? <Vigil key={`v${run}-${chapter}`} g={g} setG={setG} night={chapter as 1 | 2 | 3} onTell={tell} onDone={onward} />
        : <Play key={`t${run}-${chapter}-${part}`} beats={act} known={said.name ? { name: said.name } : undefined} onChoose={tell} onDone={onward} />)}
      {screen === 'game' && g && common && !telling && <>
        {g.phase === 'investigate' && <Investigate key={`i${run}-${g.act}`} {...common} onNote={(r) => setNotes((n) => (n.includes(r) ? n : [...n, r]))} />}
        {g.phase === 'debate' && <Debate key={`d${run}-${g.act}`} {...common} paused={book || opt} />}
        {(g.phase === 'accuse' || g.phase === 'proof' || g.phase === 'verdict') && <Accuse key={`a${run}`} {...common} marks={marks} said={said} onTell={tell} />}
        {g.phase === 'won' && <Won g={g} sin={said.sin ? joined(said.sin.label) : undefined} kin={said.kin} fate={said.fate} fourth={said.name} onNext={() => begin(randomSeed(), true)} onAgain={() => begin(g.case.seed, true)} onTitle={title} />}
        {g.phase === 'lost' && <Lost g={g} onTitle={title} onRetry={() => { setRun((r) => r + 1); setG(retry(g)); }} />}
        {book && <Notebook g={g} notes={notes} marks={marks} onMark={mark} onClose={closeBook} />}
      </>}
      {opt && <SettingsPanel onClose={closeOpt} onTitle={title} />}
    </Stage>
  );
}
