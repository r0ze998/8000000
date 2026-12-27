import React, { useEffect, useMemo, useRef, useState } from 'react';
import Backdrop from '../components/common/Backdrop';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useShrineScene } from '../hooks/useShrineScene';
import { decodeIsland, SharedIsland } from '../utils/islandLink';
import { getKou, getMoonPhase } from '../utils/koyomi';
import { getSeason, getSky } from '../utils/skyUtils';
import { playBell, playClap, unlockSound } from '../utils/soundUtils';
import './Guest.css';

const PETALS = 26;
/** 鈴のあと、二拍手 */
const CLAPS = [900, 1700];
const WORSHIP_MS = 4600;

const Island: React.FC<{ island: SharedIsland; now: Date }> = ({ island, now }) => {
  const isShort = useMediaQuery('(max-height: 480px)');
  const { containerRef, status } = useShrineScene({
    radius: island.radius,
    placed: island.placed,
    avatar: island.avatar,
    gestures: useMemo(() => ['bow', 'bow', 'clap', 'clap', 'bow'], []),
    sky: getSky('auto', now),
    season: getSeason(now),
    kou: getKou(now.getTime()).index,
    // 眺めるだけの、間のとり方にする
    isViewing: true,
    inset: useMemo(() => (isShort ? { top: 12, bottom: 12, left: 0, right: 240 } : { top: 110, bottom: 190, left: 0, right: 0 }), [isShort]),
    autoRotate: true
  });
  const [worships, setWorships] = useState(0);
  const [isPraying, setIsPraying] = useState(false);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const pray = () => {
    unlockSound();
    playBell();
    setIsPraying(true);
    setWorships(count => count + 1);
    timers.current = [...CLAPS.map(at => setTimeout(playClap, at)), setTimeout(() => setIsPraying(false), WORSHIP_MS)];
  };

  return (
    <>
      <div ref={containerRef} className="guest-scene" role="img" aria-label="小さな神社の島。なぞると回ります" />
      {status === 'error' && <p className="guest-error">この端末では、立体の島を表示できません。</p>}
      {isPraying && (
        <div key={worships} className="guest-petals" aria-hidden="true">
          {Array.from({ length: PETALS }, (_, i) => (
            <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${0.7 + ((i * 13) % 20) / 14}s`, scale: String(0.7 + ((i * 7) % 6) / 10) }} />
          ))}
        </div>
      )}
      <header className="guest-head">
        <h1>{island.name ?? '小さな神社の島'}</h1>
        <p>{island.name ? 'この島へ、招かれました' : 'だれかの島へ、招かれました'}</p>
      </header>
      <footer className="guest-foot">
        <button type="button" className="button button-primary" onClick={pray} aria-disabled={isPraying} disabled={isPraying}>
          手を合わせる
        </button>
        <p role="status">{isPraying ? '静かに、手を合わせています' : worships ? 'お参りしました' : 'なぞると、島を回して眺められます'}</p>
        <a className="button" href="/">自分の島をひらく</a>
      </footer>
    </>
  );
};

const Guest: React.FC<{ link: string }> = ({ link }) => {
  const island = useMemo(() => decodeIsland(link), [link]);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="app guest" data-sky={getSky('auto', now)}>
      <Backdrop moon={Math.round(getMoonPhase(now.getTime()) * 120) / 120} />
      {island ? (
        <Island island={island} now={now} />
      ) : (
        <main className="guest-lost">
          <h1>この島は開けませんでした</h1>
          <p>リンクが途中で切れているのかもしれません。送ってくれた人に、もう一度送ってもらってください。</p>
          <a className="button button-primary" href="/">8000000について</a>
        </main>
      )}
    </div>
  );
};

export default Guest;
