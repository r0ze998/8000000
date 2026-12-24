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
import { Play, Prologue } from './Prologue';
import { joined } from './story';
import { Notebook, SettingsPanel, type Marks } from './Panels';

const fixedSeed = (): number | null => {
  const s = new URLSearchParams(location.search).get('seed');
  return s && /^\d{1,9}$/.test(s) ? Number(s) : null;
};
const randomSeed = () => 1 + (crypto.getRandomValues(new Uint32Array(1))[0]! % 999_999);

export function App() {
  const [screen, setScreen] = useState<'title' | 'story' | 'game'>('title');
  const [g, setG] = useState<GameState | null>(null);
  const [run, setRun] = useState(0);
  /** 物語の中で口にしたことと、拾った筆談の紙。結末で返ってくる */
  const [said, setSaid] = useState<Said>({});
  const [notes, setNotes] = useState<RoomId[]>([]);
  /** 見終えた幕間の数。4 で結末まで済み */
  const [told, setTold] = useState(0);
  const [book, setBook] = useState(false);
  const [opt, setOpt] = useState(false);
  const [marks, setMarks] = useState<Marks>({});

  const begin = (seed: number, skipStory = false) => {
    setG(newGame(seed)); setMarks({}); setRun((r) => r + 1); setBook(false); setTold(skipStory ? 4 : 0); setNotes([]);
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

  const common = g ? { g, setG, notes, onBook: () => { sfx.page(); setBook(true); } } : null;
  return (
    <Stage>
      {screen === 'title' && <Title seed={fixedSeed()} onStart={() => { setSaid({}); begin(fixedSeed() ?? randomSeed()); }} />}
      {screen === 'story' && g && <Prologue time={g.case.slots[g.case.deathSlot]!} sin={said.sin} onSin={(sin) => setSaid((s) => ({ ...s, sin }))} onDone={() => setScreen('game')} />}
      {screen === 'game' && g && telling && <Play key={`t${run}-${chapter}`} beats={chapter === 1 ? blackout(said) : chapter === 2 ? secondWill() : chapter === 3 ? beforeDawn() : epilogue(g, said, notes.length)}
        onChoose={(id, value) => setSaid((s) => ({ ...s, [id]: value }))} onDone={() => setTold(chapter)} />}
      {screen === 'game' && g && common && !telling && <>
        {g.phase === 'investigate' && <Investigate key={`i${run}-${g.act}`} {...common} onNote={(r) => setNotes((n) => (n.includes(r) ? n : [...n, r]))} />}
        {g.phase === 'debate' && <Debate key={`d${run}-${g.act}`} {...common} paused={book || opt} />}
        {(g.phase === 'accuse' || g.phase === 'proof' || g.phase === 'verdict') && <Accuse key={`a${run}`} {...common} marks={marks} />}
        {g.phase === 'won' && <Won g={g} sin={said.sin ? joined(said.sin.label) : undefined} kin={said.kin} onNext={() => begin(randomSeed(), true)} onAgain={() => begin(g.case.seed, true)} onTitle={title} />}
        {g.phase === 'lost' && <Lost g={g} onTitle={title} onRetry={() => { setRun((r) => r + 1); setG(retry(g)); }} />}
        {book && <Notebook g={g} notes={notes} marks={marks} onMark={mark} onClose={closeBook} />}
      </>}
      {opt && <SettingsPanel onClose={closeOpt} onTitle={title} />}
    </Stage>
  );
}
