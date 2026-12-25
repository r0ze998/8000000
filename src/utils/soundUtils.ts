// 音声ファイルを使わず、その場で鳴らす短い音

let context: AudioContext | null = null;

/** iPhone では、押した操作の中で呼ばないと後から鳴らせない */
export const unlockSound = () => {
  try {
    context = context ?? new AudioContext();
    if (context.state === 'suspended') context.resume();
  } catch {
    // 音が出せない環境でも、ほかの操作は続けられる
  }
};

const ring = (partials: Array<[number, number, number]>) => {
  if (!context || context.state !== 'running') return;
  const start = context.currentTime + 0.02;
  partials.forEach(([frequency, volume, seconds]) => {
    if (!context) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds);
  });
};

/** 祈りの始まりと終わりの鈴 */
export const playBell = () =>
  ring([
    [523, 0.16, 4.2],
    [1046, 0.07, 3],
    [1434, 0.05, 2.2],
    [2210, 0.025, 1.3]
  ]);

/** 部品を置いた音 */
export const playPlace = () =>
  ring([
    [196, 0.2, 0.16],
    [392, 0.08, 0.1]
  ]);
