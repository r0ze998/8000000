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

/** 離れた所から届く音。左右のどこかで、やわらかく鳴る */
const placeFar = (audio: AudioContext, volume: number): AudioNode => {
  const gain = audio.createGain();
  gain.gain.value = volume;
  if (!audio.createStereoPanner) {
    gain.connect(audio.destination);
    return gain;
  }
  const pan = audio.createStereoPanner();
  pan.pan.value = Math.random() * 1.4 - 0.7;
  gain.connect(pan).connect(audio.destination);
  return gain;
};

/** 電話の小さなスピーカーでも聞こえ、祈りの鈴よりは控えめな大きさ */
const VOICE_LEVEL = 2.2;

/** 声の一節。高さは from から to へ滑り、長さのうちに現れて消える */
interface Note {
  at: number;
  from: number;
  to: number;
  seconds: number;
  level?: number;
  /** ふるえの速さ。虫の音に使う */
  tremble?: number;
}

const sing = (notes: Note[], volume: number) => {
  const audio = getContext();
  if (!audio) return;
  const out = placeFar(audio, volume * VOICE_LEVEL);
  notes.forEach(({ at, from, to, seconds, level = 1, tremble }) => {
    const start = audio.currentTime + 0.03 + at;
    const oscillator = audio.createOscillator();
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + seconds);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + seconds * 0.25);
    gain.gain.setValueAtTime(level, start + seconds * 0.6);
    gain.gain.linearRampToValueAtTime(0, start + seconds);
    oscillator.connect(gain);
    if (tremble) {
      const shape = audio.createGain();
      shape.gain.value = 0.5;
      const beat = audio.createOscillator();
      const depth = audio.createGain();
      beat.frequency.value = tremble;
      depth.gain.value = 0.5;
      beat.connect(depth).connect(shape.gain);
      gain.connect(shape).connect(out);
      beat.start(start);
      beat.stop(start + seconds);
    } else gain.connect(out);
    oscillator.start(start);
    oscillator.stop(start + seconds);
  });
};

/** 葉ずれ。寄せて、返す */
export const playRustle = () => {
  const seconds = 2.6 + Math.random() * 1.6;
  hiss({ from: 2300, to: 3400, sharpness: 0.5, volume: 0.045 + Math.random() * 0.03, rise: seconds * 0.45, seconds });
};

/** 小鳥の地鳴き。2声から4声 */
export const playChirps = () => {
  const pitch = 3600 + Math.random() * 900;
  const count = 2 + Math.floor(Math.random() * 3);
  sing(Array.from({ length: count }, (_, i) => ({ at: i * 0.17, from: pitch * 1.12, to: pitch * 0.86, seconds: 0.075 })), 0.022);
};

/** 鶯。長くのばして、ほけきょ */
export const playWarbler = () =>
  sing([
    { at: 0, from: 1480, to: 1500, seconds: 1.05, level: 0.8 },
    { at: 1.12, from: 2350, to: 2900, seconds: 0.12 },
    { at: 1.27, from: 3300, to: 2300, seconds: 0.15 },
    { at: 1.44, from: 1900, to: 1650, seconds: 0.2, level: 0.8 }
  ], 0.03);

/** 蜩。しだいに速く、低く遠ざかる */
export const playCicada = () =>
  sing(Array.from({ length: 16 }, (_, i) => ({ at: i * 0.15 - i * i * 0.0016, from: 3900 - i * 26, to: 3650 - i * 30, seconds: 0.13, level: 1 - Math.abs(i - 5) / 14 })), 0.016);

/** 鈴虫。ふるえながら、ふくらんで消える */
export const playCricket = () => sing([0, 1.15, 2.3].map(at => ({ at, from: 4250, to: 4200, seconds: 1, tremble: 27 })), 0.011);

/** 蛙。遠くの水辺で、短く鳴きかわす */
export const playFrogs = () => {
  const pitch = 720 + Math.random() * 160;
  sing(Array.from({ length: 5 }, (_, i) => ({ at: i * 0.24, from: pitch, to: pitch * 1.08, seconds: 0.16, tremble: 46 })), 0.024);
};

/** 梟。ひと声おいて、低く続ける */
export const playOwl = () =>
  sing([
    { at: 0, from: 340, to: 325, seconds: 0.4 },
    { at: 0.95, from: 335, to: 340, seconds: 0.18, level: 0.7 },
    { at: 1.2, from: 345, to: 312, seconds: 0.6 }
  ], 0.05);

/** 風に揺れる、遠い鈴 */
export const playFarBell = () => {
  const pitch = [1174.7, 1318.5, 1568, 1760][Math.floor(Math.random() * 4)] as number;
  ring([[pitch, 0.026, 3.2], [pitch * 2.02, 0.011, 2], [pitch * 2.98, 0.005, 1.1]]);
};

/** 笙のような和音。息のように、ゆっくり満ちて引く */
export const playSho = () => {
  const audio = getContext();
  if (!audio) return;
  const start = audio.currentTime + 0.05;
  const seconds = 11;
  [440, 493.9, 587.3, 659.3, 880].forEach((pitch, i) => {
    [0, 1.6].forEach(detune => {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.value = pitch + detune;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.008 - i * 0.0009, start + seconds * 0.45);
      gain.gain.linearRampToValueAtTime(0, start + seconds);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + seconds);
    });
  });
};
