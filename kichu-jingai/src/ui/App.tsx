import { useCallback, useEffect, useState } from 'react';
import { newGame, retry, type GameState, type PersonId } from '../engine';
import { Accuse } from './Accuse';
import { setMusic, sfx } from './audio';
import { Stage } from './bits';
import { Debate } from './Debate';
import { Lost, Won } from './Ending';
import { Title } from './Intro';
import { Investigate } from './Investigate';
import { Prologue } from './Prologue';
import { joined, type Sin } from './story';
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
  const [sin, setSin] = useState<Sin | null>(null);
  const [book, setBook] = useState(false);
  const [opt, setOpt] = useState(false);
  const [marks, setMarks] = useState<Marks>({});

  const begin = (seed: number, skipStory = false) => {
    setG(newGame(seed)); setMarks({}); setRun((r) => r + 1); setBook(false);
    setScreen(skipStory ? 'game' : 'story');
  };
  const title = () => { setMusic('off'); setOpt(false); setBook(false); setG(null); setScreen('title'); };
  const mark = useCallback((p: PersonId) => setMarks((m) => ({ ...m, [p]: (((m[p] ?? 0) + 1) % 4) as 0 | 1 | 2 | 3 })), []);
  const closeBook = useCallback(() => setBook(false), []);
  const closeOpt = useCallback(() => setOpt(false), []);

  const playing = screen === 'game' && g && g.phase !== 'won' && g.phase !== 'lost';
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

  const common = g ? { g, setG, onBook: () => { sfx.page(); setBook(true); } } : null;
  return (
    <Stage>
      {screen === 'title' && <Title seed={fixedSeed()} onStart={() => { setSin(null); begin(fixedSeed() ?? randomSeed()); }} />}
      {screen === 'story' && g && <Prologue time={g.case.slots[g.case.deathSlot]!} onSin={setSin} onDone={() => setScreen('game')} />}
      {screen === 'game' && g && common && <>
        {g.phase === 'investigate' && <Investigate key={`i${run}-${g.act}`} {...common} />}
        {g.phase === 'debate' && <Debate key={`d${run}-${g.act}`} {...common} paused={book || opt} />}
        {(g.phase === 'accuse' || g.phase === 'proof' || g.phase === 'verdict') && <Accuse key={`a${run}`} {...common} marks={marks} />}
        {g.phase === 'won' && <Won g={g} sin={sin ? joined(sin.label) : undefined} onNext={() => begin(randomSeed(), true)} onAgain={() => begin(g.case.seed, true)} onTitle={title} />}
        {g.phase === 'lost' && <Lost g={g} onTitle={title} onRetry={() => { setRun((r) => r + 1); setG(retry(g)); }} />}
        {book && <Notebook g={g} marks={marks} onMark={mark} onClose={closeBook} />}
      </>}
      {opt && <SettingsPanel onClose={closeOpt} onTitle={title} />}
    </Stage>
  );
}
