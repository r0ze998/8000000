import { useCallback, useEffect, useRef, useState } from 'react';
import { lost, newGame, retry, roundOf, type GameState, type PersonId, type RoomId } from '../engine';
import { Accuse } from './Accuse';
import { setMusic, sfx } from './audio';
import { Away, Stage } from './bits';
import { Debate } from './Debate';
import { Lost, Won } from './Ending';
import { Title } from './Intro';
import { Investigate } from './Investigate';
import { beforeDawn, blackout, epilogue, secondWill, type Said } from './acts';
import { cleared, isMain, MAIN_SEED, markCleared } from './main';
import { EPISODES, fortyNinth, MEMORY, riceBall, seasons } from './main/nights';
import * as main from './main/script';
import { recast } from './main/act1';
import { Theory } from './main/Theory';
import { Sift } from './main/Sift';
import { SWAP, TRIAL, TrialEnd, type Trial } from './main/TrialEnd';
import { Turn } from './main/HandOver';
import { shortcut } from './main/shortcut';
import * as turn from './main/turn';
import { Vigil } from './main/Vigil';
import { Ballot, LastCall } from './main/Ballot';
import * as kura from './main/kura';
import { forget, place, restore, store, type Resumed } from './keep';
import { clearLog, LogPanel } from './Log';
import { Play, Prologue } from './Prologue';
import { joined, SINS, type Beat } from './story';
import { L } from './lang';
import { preloadLayers } from './Relit';
import { roomLayers } from './rooms';
import { Notebook, SettingsPanel, type Marks } from './Panels';

/** 入力を待っている、読み返しを開いてよい所 */
const READABLE = '.dialogue,.brief,.vigil,.prologue :is(.cap,.shade,.utter,.talkbox,.choose,.sins,.letter)';
const fixedSeed = (): number | null => {
  const s = new URLSearchParams(location.search).get('seed');
  return s && /^\d{1,9}$/.test(s) ? Number(s) : null;
};
/** 「別の夜」の事件。本編の番号だけは引かない */
const randomSeed = (): number => { const n = 1 + (crypto.getRandomValues(new Uint32Array(1))[0]! % 999_999); return n === MAIN_SEED ? randomSeed() : n; };

export function App() {
  const [screen, setScreen] = useState<'title' | 'story' | 'digest' | 'game'>('title');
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
  const [log, setLog] = useState(false);
  /** 前に閉じた所の記録。題字に戻るたびに読み直す */
  const [saved, setSaved] = useState<Resumed | null>(() => (TRIAL || fixedSeed() !== null ? null : restore()));
  const [marks, setMarks] = useState<Marks>({});
  /** 二つの一幕の遊び比べ。end は一幕を終えたときの、かかった時間 */
  const [trial, setTrial] = useState<{ which: Trial; from: number; end: number | null; /** 済ませた頁の幕 */ seen: number; /** 前の頁までの、札の間違い */ base: number } | null>(null);

  const resume = (x: Resumed) => {
    preloadLayers(roomLayers(x.g.case.acts[Math.min(x.g.act, 2)]!.rooms[0]!)); clearLog();
    setG(x.g); setSaid(x.said); setNotes(x.notes); setTold(x.told); setPart(x.part); setReplay(x.replay); setMarks(x.marks);
    setRun((r) => r + 1); setBook(false); setScreen('game');
  };
  const begin = (seed: number, skipStory = false, edit?: typeof recast) => {
    const fresh = { ...newGame(seed, edit), swap: SWAP };
    preloadLayers(roomLayers(fresh.case.acts[0]!.rooms[0]!)); // 序章のうちに、最初の部屋を取り寄せておく
    clearLog(); setG(fresh); setMarks({}); setRun((r) => r + 1); setBook(false); setTold(skipStory && seed !== MAIN_SEED ? 4 : 0); setPart(0); setReplay(skipStory); setNotes([]);
    setSaid((s) => ({ sin: s.sin, pact: s.pact, pain: s.pain, kin: seed === MAIN_SEED ? undefined : s.kin, rice: s.rice, promise: s.promise }));
    setScreen(skipStory ? 'game' : 'story');
  };
  const [played, setPlayed] = useState(false);
  /** 二つめを遊ぶときは、序章を繰り返さない */
  const hush = useRef<Record<string, string>>({});
  const startTrial = (which: Trial) => {
    if (which === 'dusk' || which === 'dawn') {
      hush.current = {}; setG(null); setSaid({}); setMarks({}); setNotes([]); setPart(0); setReplay(false); setBook(false); setRun((r) => r + 1); clearLog();
      setTold(which === 'dusk' ? 1 : 2); setTrial({ which, from: performance.now(), end: null, seen: 0, base: 0 }); setScreen('digest'); return;
    }
    if (which === 'top') { setSaid({}); begin(MAIN_SEED, false, recast); setTrial({ which, from: performance.now(), end: null, seen: 0, base: 0 }); return; }
    setSaid((s) => (played ? s : {})); begin(MAIN_SEED, played, which === 'b' ? recast : undefined); setReplay(false);
    setTrial({ which, from: performance.now(), end: null, seen: 0, base: 0 }); setPlayed(true);
  };
  const title = () => { setTrial(null); setMusic('off'); setOpt(false); setBook(false); setLog(false); setG(null); setScreen('title'); setSaved(TRIAL || fixedSeed() !== null ? null : restore()); };
  const mark = useCallback((p: PersonId) => setMarks((m) => ({ ...m, [p]: (((m[p] ?? 0) + 1) % 4) as 0 | 1 | 2 | 3 })), []);
  const closeBook = useCallback(() => setBook(false), []);
  const closeOpt = useCallback(() => setOpt(false), []);

  const chapter = !g || screen !== 'game' ? 0 : g.phase === 'investigate' ? g.act : g.phase === 'accuse' ? 3 : g.phase === 'won' ? 4 : 0;
  const telling = chapter > told;
  const resting = !!trial && trial.seen < chapter && (SWAP ? chapter === 4 && !telling : chapter <= 2 && telling);
  useEffect(() => { if (resting) { setMusic('off'); setTrial((t) => t && { ...t, end: performance.now() - t.from }); } }, [resting]);
  const playing = screen === 'game' && g && !telling && g.phase !== 'won' && g.phase !== 'lost';
  useEffect(() => {
    if (!playing || book || opt || log) return;
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Tab') { e.preventDefault(); setBook(true); }
      if (e.key === 'Escape') setOpt(true);
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [playing, book, opt, log]);
  useEffect(() => { if (import.meta.env.DEV) Object.assign(window, { __kichu: { g, setG } }); }, [g]);

  const over = g?.phase === 'won' && isMain(g) && !telling;
  useEffect(() => { if (over) markCleared(); }, [over]);

  // 途中の記録。幕間は区切りごとに一度だけ残し、途中で閉じたら、その区切りの頭から見直せるようにする
  const kept = useRef('');
  useEffect(() => {
    if (!g || screen !== 'game' || TRIAL || fixedSeed() !== null) return; // 番号を指定した夜は、本来の続きを上書きしない
    if (g.phase === 'won' && !telling) { forget(); return; }
    const at = telling ? `${run}-${chapter}-${part}` : '';
    if (at && at === kept.current) return;
    kept.current = at;
    store({ g, said, notes, told, part, replay, marks }, telling);
  }, [g, screen, telling, run, chapter, part, said, notes, told, replay, marks]);
  // 読み返し。L か、ホイールを上へ。勝手に進む場面では開かない（読んでいる間に、先へ行ってしまうため）
  const openLog = useCallback(() => { if (document.querySelector(READABLE)) setLog(true); }, []);
  const closeLog = useCallback(() => setLog(false), []);
  useEffect(() => {
    if (screen === 'title' || book || opt || log) return;
    const free = (t: EventTarget | null) => !(t as HTMLElement | null)?.closest?.('.panel,textarea,input');
    const key = (e: KeyboardEvent) => { if (!e.repeat && !e.metaKey && !e.ctrlKey && e.key.toLowerCase() === 'l' && free(e.target)) openLog(); };
    const wheel = (e: WheelEvent) => { if (e.deltaY < -24 && free(e.target)) openLog(); };
    addEventListener('keydown', key); addEventListener('wheel', wheel, { passive: true });
    return () => { removeEventListener('keydown', key); removeEventListener('wheel', wheel); };
  }, [screen, book, opt, log, openLog]);

  const tell = (id: string, value: string) => setSaid((s) => ({ ...s, [id]: value }));
  /** 幕間の場面。'vigil' は寝ずの番、'ballot' は蔵の一票、'call' は夜明け前の電話、'turn' は代わりに入る番（試作） */
  const parts = (): (Beat[] | 'vigil' | 'ballot' | 'call' | 'turn')[] => {
    if (!g) return [];
    if (!isMain(g)) return [chapter === 1 ? blackout(said) : chapter === 2 ? secondWill() : chapter === 3 ? beforeDawn() : epilogue(g, said, notes.length)];
    if (chapter === 4) return [main.epilogue(said, notes.length, lost(g)), fortyNinth(said, g.bonds, g.kura)];
    const vote = !!g.case.recast, mine = g.swap ? ['turn' as const] : [];
    if (replay) return vote && chapter === 2 ? ['ballot', 'vigil'] : vote && chapter === 3 ? ['vigil', 'call', ...mine] : ['vigil'];
    return chapter === 1 ? [main.blackout(said), riceBall, 'vigil'] : chapter === 2 ? [main.secondWill(vote, g.swap), ...(vote ? ['ballot' as const] : []), seasons, 'vigil'] : ['vigil', ...(vote ? ['call' as const] : []), ...mine, main.beforeDawn(lost(g))];
  };
  const onward = () => { if (part + 1 < parts().length) setPart(part + 1); else { setTold(chapter); setPart(0); } };
  const act = telling ? parts()[part] : undefined;
  const common = g ? { g, setG, notes, onBook: () => { sfx.page(); setBook(true); } } : null;
  // 開発中だけ。?scene=fathersLie で一場面を直接ひらく
  const probe = import.meta.env.DEV ? new URLSearchParams(location.search).get('scene') : null;
  if (probe) {
    const t = { ...said, sin: SINS[0], pain: 'ache' as const, fate: 'let' as const, rice: 'good' as const, promise: 'yes' as const, name: '灯' };
    const all6 = { soichi: 2, hisako: 2, renji: 2, chiyo: 2, makabe: 2, haitani: 2 };
    const all: Record<string, Beat[]> = { prologue: main.prologue, blackout: main.blackout(t), borrowed: main.borrowed, will: main.secondWill(), dawn: main.beforeDawn(), lie: main.fathersLie(), ...probes(t, all6), own: main.herOwnSin(true, t), last: main.lastQuestion({}), ...Object.fromEntries((['you', 'hid', 'unsure', 'blame', 'guess'] as const).map((x) => [`last-${x}`, main.lastQuestion({ hina: x, named: 'soichi' })])), let: main.epilogue(t, 6), sent: main.epilogue({ ...t, fate: 'sent' }, 6), rice: riceBall, seasons, feast: fortyNinth(t, all6), feast2: fortyNinth({ ...t, fate: 'sent' }, all6),
      ...Object.fromEntries(Object.entries(MEMORY).map(([p, b]) => [`m-${p}`, b])), ...Object.fromEntries(Object.entries(EPISODES).flatMap(([p, e]) => e.map((x, i) => [`${p}${i + 1}`, x.beats]))) };
    return <Stage><Play beats={(all[probe] ?? []).slice(0)} at={Number(new URLSearchParams(location.search).get('at') ?? 0)} time="" sin={SINS[0]} known={{ name: '灯' }} onDone={() => undefined} /></Stage>;
  }
  return (
    <Stage><Away.Provider value={g?.kura ?? null}>
      {screen === 'title' && <Title saved={saved ? place(saved) : undefined} onResume={saved ? () => resume(saved) : undefined} onTrial={TRIAL ? startTrial : undefined} seed={fixedSeed()} onStart={() => { setSaid({}); const n = fixedSeed() ?? MAIN_SEED; begin(n, false, n === MAIN_SEED ? recast : undefined); }} onOther={cleared() ? () => { setSaid({}); begin(randomSeed()); } : undefined} />}
      {screen === 'story' && g && <Prologue beats={isMain(g) ? main.prologue : undefined} onChoose={tell} time={g.case.slots[g.case.deathSlot]!} sin={said.sin} onSin={(sin) => setSaid((s) => ({ ...s, sin }))} onDone={() => { setScreen('game'); setTrial((t) => t && { ...t, from: performance.now() }); }} />}
      {screen === 'digest' && trial && <Play key={`g${run}`} beats={turn.digest(trial.which as 'dusk' | 'dawn')} must onSin={(sin) => setSaid((s) => ({ ...s, sin }))} onChoose={(id, v) => { hush.current[id] = v; }} onDone={() => {
        const at = trial.which as 'dusk' | 'dawn';
        setG(shortcut(at, [...(at === 'dawn' || hush.current['d-renji'] === 'deal' ? ['renji' as const] : []), ...(hush.current['d-haitani'] === 'deal' ? ['haitani' as const] : [])])); setScreen('game');
      }} />}
      {resting && trial.end !== null && <TrialEnd key={chapter} g={g!} said={said} act={chapter as 1 | 2 | 4} which={trial.which} ms={trial.end} misses={g!.misses - trial.base} onNext={() => setTrial({ ...trial, seen: chapter, end: null, from: performance.now(), base: g!.misses })} onTitle={title} />}
      {screen === 'game' && g && act && !resting && (act === 'vigil' ? <Vigil key={`v${run}-${chapter}`} g={g} setG={setG} night={chapter as 1 | 2 | 3} onTell={tell} onDone={onward} />
        : act === 'ballot' ? <Ballot key={`b${run}`} g={g} setG={setG} again={replay} onTell={tell} onDone={onward} />
        : act === 'turn' ? <Turn key={`u${run}`} g={g} setG={setG} said={said} onSin={(sin) => setSaid((s) => ({ ...s, sin }))} onTell={tell} onDone={onward} />
        : act === 'call' ? <LastCall key={`c${run}`} g={g} setG={setG} onDone={onward} />
        : <Play key={`t${run}-${chapter}-${part}`} beats={act} known={said.name ? { name: said.name } : undefined} onChoose={tell} onDone={onward} />)}
      {screen === 'game' && g && common && !telling && !resting && <>
        {g.phase === 'investigate' && <Investigate key={`i${run}-${g.act}`} {...common} onNote={(r) => setNotes((n) => (n.includes(r) ? n : [...n, r]))} />}
        {g.phase === 'debate' && <Debate key={`d${run}-${g.act}-${g.half}`} {...common} paused={book || opt || log} />}
        {g.phase === 'theory' && roundOf(g)?.sift && <Sift key={`s${run}`} g={g} setG={setG} onTell={tell} />}
        {g.phase === 'theory' && !roundOf(g)?.sift && <Theory key={`t${run}-${g.half}`} g={g} setG={setG} />}
        {(g.phase === 'accuse' || g.phase === 'proof' || g.phase === 'verdict') && <Accuse key={`a${run}`} {...common} marks={marks} said={said} onTell={tell} />}
        {g.phase === 'won' && <Won g={g} sin={said.sin ? joined(said.sin.label) : undefined} kin={said.kin} fate={said.fate} fourth={said.name} onNext={() => begin(randomSeed(), true)} onAgain={() => begin(g.case.seed, true, g.case.recast ? recast : undefined)} onTitle={title} />}
        {g.phase === 'lost' && <Lost g={g} onTitle={title} onRetry={() => { setRun((r) => r + 1); setG(retry(g)); }} />}
        {book && <Away.Provider value={null}><Notebook g={g} notes={notes} marks={marks} onMark={mark} onClose={closeBook} /></Away.Provider>}
      </>}
      {(screen === 'story' || screen === 'digest' || telling) && <button type="button" className="btn sub relog" onClick={openLog}>{L('読み返す（L）', 'Log (L)')}</button>}
      {log && <LogPanel onClose={closeLog} />}
      {opt && <SettingsPanel onClose={closeOpt} onTitle={title} />}
    </Away.Provider></Stage>
  );
}

/** 開発中だけ。蔵の場面を、入った者ごとに開く */
function probes(t: Said, bonds: Partial<Record<PersonId, number>>): Record<string, Beat[]> {
  const f = newGame(MAIN_SEED, recast), out: Record<string, Beat[]> = { rule: kura.rule(), 'rule-swap': kura.rule(true), torn: kura.torn, 'digest-dusk': turn.digest('dusk'), 'digest-dawn': turn.digest('dawn') };
  for (const p of ['makabe', 'chiyo', 'renji', 'hisako', 'haitani'] as const) {
    const at = (state: 'open' | 'lost') => ({ ...f, kura: { who: p, state, sat: false } });
    Object.assign(out, { [`enter-${p}`]: kura.enter(p), [`door-${p}`]: kura.DOOR[p].beats, [`visit-${p}`]: kura.visit(p, 1, true), [`opened-${p}`]: kura.opened(p), [`call-${p}`]: [...kura.lastCall(p), ...kura.lastAsk(p, false)], [`sure-${p}`]: kura.lastAsk(p, true), [`stayed-${p}`]: kura.stayed(p), [`dawn-${p}`]: main.beforeDawn(p), [`lie-${p}`]: main.fathersLie(p), [`lastlost-${p}`]: main.lastQuestion({ wrote: 'hina' }, at('lost')), [`lastopen-${p}`]: main.lastQuestion({ wrote: 'hina' }, at('open')), [`end-${p}`]: main.epilogue(t, 6, p), [`endsent-${p}`]: main.epilogue({ ...t, fate: 'sent' }, 6, p), [`feast-${p}`]: fortyNinth(t, bonds, at('lost').kura), [`feastsent-${p}`]: fortyNinth({ ...t, fate: 'sent' }, bonds, at('lost').kura) });
    if (p !== 'makabe') out[`split-${p}`] = kura.split(p);
    if (p === 'renji' || p === 'hisako' || p === 'haitani') out[`break-${p}`] = kura.breakPromise(f, p);
  }
  return out;
}
