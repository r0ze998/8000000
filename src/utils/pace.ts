// 描画の歩調。追いつかない端末では、絵の細かさを一段ずつ下げて、動きの滑らかさを守る。
// 段は場面をまたいで引き継ぎ、保存はしない。開き直せば、いちばん細かい所から始める

interface PaceLevel {
  /** 画素の細かさに掛ける割合 */
  scale: number;
  /** 描く間隔の下限（ミリ秒）。いちばん下の段では、指の操作に手を回す */
  gap: number;
  /** 影を描き直すのは、何回に1回か */
  shadowEvery: number;
}

export const PACE_LEVELS: PaceLevel[] = [
  { scale: 1, gap: 0, shadowEvery: 1 },
  { scale: 0.75, gap: 0, shadowEvery: 1 },
  { scale: 0.5, gap: 22, shadowEvery: 2 },
  { scale: 0.5, gap: 60, shadowEvery: 4 }
];

/** これより間が空くと、カクついて見える。省電力で毎秒30回になる端末は、遅いとみなさない */
const SLOW_MS = 45;
/** ここまでなら、余裕があるとみなす */
const SPARE_MS = 36;
/** 間隔の下限を広げている段では、下限からこれだけ遅れるまで */
const LAG_MS = 14;
/** 場面を組み立てた直後の遅れは数えない */
const SETTLE_MS = 600;
/** これより空いたのは、別の画面へ離れていたため */
const AWAY_MS = 3000;
/** 判断に使う回数。とても遅い端末では、時間で区切る */
const SAMPLES = { most: 24, least: 6, ms: 2500 };
/** 余裕が続いたら一段戻す。行き来を繰り返さないよう、戻すのは2回まで */
const RAISE = { ms: 10000, times: 2 };

export interface Pace {
  level: number;
  raised: number;
}

/** アプリを開いている間、すべての場面で分け合う */
const shared: Pace = { level: 0, raised: 0 };

const getMedian = (values: number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] as number;

/** 1つの場面の歩調を測る。gap は、その場面がもともと決めている間隔の下限 */
export class Pacer {
  private startedAt: number | null = null;
  private drawnAt: number | null = null;
  private samples: number[] = [];
  private spareSince: number | null = null;
  private draws = 0;

  constructor(private readonly gap: number, private readonly pace: Pace = shared) {}

  private get level(): PaceLevel {
    return PACE_LEVELS[this.pace.level] as PaceLevel;
  }

  /** 端末の画素の細かさから、いま描く細かさを決める */
  getRatio(device: number): number {
    const full = Math.min(device || 1, 2);
    return Math.min(full, Math.max(0.75, full * this.level.scale));
  }

  /** いま描くか。描くなら、前からの間を測って段を決め直す */
  tick(now: number): boolean {
    const gap = Math.max(this.gap, this.level.gap);
    if (this.drawnAt !== null && now - this.drawnAt < gap) return false;
    const taken = this.drawnAt === null ? AWAY_MS : now - this.drawnAt;
    this.drawnAt = now;
    this.draws += 1;
    if (taken >= AWAY_MS) this.restart(now);
    else if (now - (this.startedAt ?? now) > SETTLE_MS) this.measure(now, taken, gap);
    return true;
  }

  /** この回に、影も描き直すか。場面の1回目には必ず描く */
  hasShadow(): boolean {
    return (this.draws - 1) % this.level.shadowEvery === 0;
  }

  /** 描くのを休んだあと、測り直す */
  rest() {
    this.drawnAt = null;
  }

  private restart(now: number) {
    this.startedAt = now;
    this.samples = [];
    this.spareSince = null;
  }

  private measure(now: number, taken: number, gap: number) {
    this.samples.push(taken);
    const { length } = this.samples;
    const isEnough = length >= SAMPLES.most || (length >= SAMPLES.least && this.samples.reduce((sum, ms) => sum + ms, 0) >= SAMPLES.ms);
    if (!isEnough) return;
    const median = getMedian(this.samples);
    this.samples = [];
    if (median > Math.max(SLOW_MS, gap + LAG_MS)) {
      this.spareSince = null;
      if (this.pace.level < PACE_LEVELS.length - 1) this.shift(now, 1);
      return;
    }
    if (median > Math.max(SPARE_MS, gap + LAG_MS)) {
      this.spareSince = null;
      return;
    }
    this.spareSince ??= now;
    if (this.pace.level > 0 && this.pace.raised < RAISE.times && now - this.spareSince >= RAISE.ms) {
      this.pace.raised += 1;
      this.shift(now, -1);
    }
  }

  private shift(now: number, by: 1 | -1) {
    this.pace.level += by;
    this.restart(now);
  }
}
