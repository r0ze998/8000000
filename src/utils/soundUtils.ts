// 音声ファイルを使わず、その場で作って鳴らす音

let context: AudioContext | null = null;
let noise: AudioBuffer | null = null;

/** iPhone では、押した操作の中で呼ばないと後から鳴らせない */
export const unlockSound = () => {
  try {
    context = context ?? new AudioContext();
    if (context.state === 'suspended') context.resume();
  } catch {
    // 音が出せない環境でも、ほかの操作は続けられる
  }
};

const getContext = () => (context?.state === 'running' ? context : null);

const ring = (partials: Array<[number, number, number]>, wait = 0) => {
  const audio = getContext();
  if (!audio) return;
  const start = audio.currentTime + 0.02 + wait;
  partials.forEach(([frequency, volume, seconds]) => {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain).connect(audio.destination);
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

/** 来客を迎える場所が整った合図。置いた音のあとに、遠くで鳴る小さな鈴 */
export const playReady = () =>
  ring([
    [880, 0.06, 1.8],
    [1318, 0.035, 1.5],
    [2640, 0.012, 0.8]
  ], 0.16);

/** 息をひとつ終えるごとに、1段ずつ高くなる小さな鈴。雅楽の音階にならう */
export const playBreath = (count: number) => {
  const scale = [293.7, 329.6, 392, 440, 493.9];
  const index = Math.max(0, count - 1);
  const note = (scale[index % scale.length] as number) * 2 ** Math.floor(index / scale.length);
  ring([[note, 0.09, 2.6], [note * 2.01, 0.03, 1.6], [note * 2.98, 0.012, 0.9]]);
};

const getNoise = (audio: AudioContext) => {
  if (noise) return noise;
  noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return noise;
};

interface Hiss {
  /** 通す高さ。始めと終わり */
  from: number;
  to: number;
  sharpness: number;
  volume: number;
  rise: number;
  seconds: number;
  delay?: number;
}

/** 雑音をこして作る、水や衣や手の音 */
const hiss = ({ from, to, sharpness, volume, rise, seconds, delay = 0 }: Hiss) => {
  const audio = getContext();
  if (!audio) return;
  const start = audio.currentTime + 0.005 + delay;
  const source = audio.createBufferSource();
  source.buffer = getNoise(audio);
  source.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = sharpness;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + seconds);
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + rise);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start(start, Math.random());
  source.stop(start + seconds + 0.02);
};

/** 水に触れた音。strength は 0〜1 */
export const playWater = (strength: number) => {
  const pitch = 500 + Math.random() * 500;
  hiss({ from: pitch, to: pitch * 1.8, sharpness: 3.5, volume: 0.05 + strength * 0.12, rise: 0.05, seconds: 0.4 });
  ring([[pitch * 0.9, 0.018 + strength * 0.03, 0.16]]);
};

/** 筧（かけい）から落ちるしずく */
export const playDrop = () => {
  const pitch = 900 + Math.random() * 300;
  ring([[pitch, 0.035, 0.14], [pitch * 1.6, 0.012, 0.09]]);
};

/** 柏手。社殿に返る響きを、遅れて小さく重ねる */
export const playClap = () => {
  hiss({ from: 1500, to: 1100, sharpness: 0.9, volume: 0.9, rise: 0.002, seconds: 0.09 });
  hiss({ from: 2600, to: 1800, sharpness: 1.4, volume: 0.35, rise: 0.001, seconds: 0.05 });
  hiss({ from: 1000, to: 700, sharpness: 1, volume: 0.13, rise: 0.01, seconds: 0.5, delay: 0.06 });
};

/** おじぎの衣ずれ */
export const playBow = () => hiss({ from: 1800, to: 700, sharpness: 0.6, volume: 0.06, rise: 0.25, seconds: 0.8 });

/** 豆がぱらぱらと落ちる音 */
export const playBeans = () => {
  for (let i = 0; i < 7; i += 1) {
    const pitch = 1700 + Math.random() * 1500;
    hiss({ from: pitch, to: pitch * 0.8, sharpness: 6, volume: 0.12 + Math.random() * 0.12, rise: 0.001, seconds: 0.035, delay: 0.26 + Math.random() * 0.2 });
  }
};

/** 雲を払う風 */
export const playWind = (strength: number) =>
  hiss({ from: 380, to: 620, sharpness: 1.1, volume: 0.04 + strength * 0.08, rise: 0.12, seconds: 0.6 });

/** 薪をくべて、火のはぜる音 */
export const playFire = () => {
  ring([[130, 0.12, 0.12], [212, 0.05, 0.08]]);
  hiss({ from: 260, to: 520, sharpness: 0.7, volume: 0.1, rise: 0.2, seconds: 1.4, delay: 0.1 });
  for (let i = 0; i < 6; i += 1) hiss({ from: 2400, to: 1500, sharpness: 2, volume: 0.1 + Math.random() * 0.12, rise: 0.001, seconds: 0.03, delay: 0.15 + Math.random() * 1.1 });
};

export interface Ambient {
  /** 0〜1。なめらかに移る */
  setLevel: (level: number) => void;
  stop: () => void;
}

/** 流れ続ける、ごく小さな音。water は手水の水、air は吸う息とともに寄せる風。鳴らせないときは null */
export const startAmbient = (kind: 'water' | 'air'): Ambient | null => {
  const audio = getContext();
  if (!audio) return null;
  const isWater = kind === 'water';
  const source = audio.createBufferSource();
  source.buffer = getNoise(audio);
  source.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = isWater ? 'bandpass' : 'lowpass';
  filter.frequency.value = isWater ? 760 : 240;
  filter.Q.value = isWater ? 1.6 : 0.3;
  const gain = audio.createGain();
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start();
  // 水は、流れの速さがゆっくり揺れる
  const drift = isWater ? audio.createOscillator() : null;
  if (drift) {
    const depth = audio.createGain();
    drift.frequency.value = 0.23;
    depth.gain.value = 170;
    drift.connect(depth).connect(filter.frequency);
    drift.start();
  }
  return {
    setLevel: level => {
      const now = audio.currentTime;
      gain.gain.setTargetAtTime(level * (isWater ? 0.014 : 0.06), now, 0.25);
      if (!isWater) filter.frequency.setTargetAtTime(240 + level * 460, now, 0.25);
    },
    stop: () => {
      const now = audio.currentTime;
      gain.gain.setTargetAtTime(0, now, 0.3);
      source.stop(now + 1.6);
      drift?.stop(now + 1.6);
    }
  };
};

/** 手を合わせ終えて、御扉の光とともに残る響き */
export const playAfterglow = () =>
  ring([
    [293.7, 0.06, 6],
    [440, 0.03, 5],
    [587.3, 0.022, 4.4],
    [882, 0.008, 3]
  ]);
