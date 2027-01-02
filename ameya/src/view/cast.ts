/** 誰がどんな姿か。六つの型に二人ずつと、七人の馴染み。髪・かぶり物・服の形で、名の札が無くても見分けられるようにする。身なりの細部は創作 */
import type { Kind } from '../core/taste';
import type { Name } from '../core/words';
import { folk, folkHere, type Face, type Folk, type Guise } from './kit/folk';
import { person } from './kit/people';

export type Who = Name | `${Kind}${0 | 1}`;
/* 顔立ちの元。子供・娘・男・年寄り */
const KID: Face = { mix: { fChild: 1, 'head-round': 0.8, 'l-cheek-volume-incr': 0.9, 'chin-width-decr': 0.3 }, eye: 1.16, nose: 0.6, brow: 0.8, low: 0.14, blush: 1.2, lash: 0.85, lip: '#d8705e' }, BOY: Face = { ...KID, mix: { mChild: 1, 'head-round': 0.7, 'l-cheek-volume-incr': 0.7 }, eye: 1.08, brow: 1.5, lash: 0.75, skin: '#f0c6a2', iris: '#5a3018' };
const LADY: Face = { mix: { fYoung: 1, 'head-round': 0.6, 'chin-width-decr': 0.6, 'l-cheek-volume-incr': 0.5 } }, MAN: Face = { mix: { mYoung: 1, 'head-oval': 0.4 }, eye: 0.84, open: 0.82, brow: 1.9, lash: 0.8, nose: 1.25, blush: 0.5, skin: '#ecc19c', lip: '#bd7561', iris: '#4a2816' };
const GRAN: Face = { mix: { fOld: 1, 'head-round': 0.7, 'l-cheek-volume-incr': 0.6 }, eye: 0.8, open: 0.68, lid: -0.05, brow: 0.9, lash: 0.7, age: 1, blush: 0.9, skin: '#f2d0b2', lip: '#c27566', iris: '#4f3020' }, GRAMPS: Face = { mix: { mOld: 1, 'head-oval': 0.5 }, eye: 0.76, open: 0.68, lid: -0.06, brow: 1.8, lash: 0.7, age: 1, blush: 0.6, nose: 1.25, skin: '#eac5a3', lip: '#b87866', iris: '#45291a' };
const LOOK: Record<Who, [Guise, Face]> = {
  child0: [{ seed: 31, cut: 'yukata', base: '#f2c84b', ink: '#c8442c', belt: '#3c6a9a', pat: 1, hair: 'tied', extra: 'tails', tall: 6.3 }, KID],
  child1: [{ seed: 33, cut: 'shirt', base: '#f4f1e8', ink: '#f4f1e8', belt: '#333', pat: 5, hair: 'short', cap: { kind: 'school', col: '#1e2430', word: '小' }, strap: '#2a211c', tall: 6.5 }, BOY],
  girl0: [{ seed: 36, cut: 'yukata', base: '#e7a9b6', ink: '#fbeef0', belt: '#6b2f4a', pat: 0, hair: 'bun', extra: 'flower', tall: 8.4 }, LADY],
  girl1: [{ seed: 37, cut: 'yukata', base: '#8fb6c4', ink: '#f7fbfb', belt: '#c8506a', pat: 1, hair: 'wave', extra: 'hoop', tall: 8.3 }, { ...LADY, iris: '#5c3a2a', lid: 0.02, mix: { fYoung: 1, 'head-oval': 0.5, 'chin-width-decr': 0.3 } }],
  worker0: [{ seed: 40, cut: 'hanten', base: '#2c4f86', ink: '#f1ead8', belt: '#1a2540', pat: 2, mark: '匠', hair: 'short', cap: { kind: 'twist', col: '#f6f2e8' }, tall: 8.9 }, { ...MAN, beard: 'shade' }],
  worker1: [{ seed: 41, cut: 'shirt', base: '#77825f', ink: '#5b6547', belt: '#222', pat: 5, hair: 'short', cap: { kind: 'hunting', col: '#5d4a36' }, tall: 8.8, girth: 1.14 }, { ...MAN, mix: { mYoung: 1, 'head-square': 0.8, 'head-fat-incr': 0.5 }, skin: '#dfae86', open: 0.72 }],
  elder0: [{ seed: 22, cut: 'yukata', base: '#5a6a7a', ink: '#dfe6e8', belt: '#2c3f5a', pat: 2, hair: 'back', hairCol: '#b9b6b6', over: 'haori', overCol: '#3a3632', tall: 8.1 }, { ...GRAMPS, beard: 'tache' }],
  elder1: [{ seed: 45, cut: 'yukata', base: '#8a7b9a', ink: '#efe6d2', belt: '#4a3a5a', pat: 3, hair: 'bun', hairCol: '#c4c0c2', over: 'shawl', overCol: '#b98d86', tall: 7.8 }, GRAN],
  student0: [{ seed: 50, cut: 'gakuran', base: '#23262e', ink: '#23262e', belt: '#111', pat: 5, hair: 'short', cap: { kind: 'school', col: '#15171d', word: '大' }, tall: 8.9 }, { ...MAN, eye: 0.92, open: 0.9, brow: 1.6, skin: '#f3cfae' }],
  student1: [{ seed: 51, cut: 'sailor', base: '#f6f4ee', ink: '#f6f4ee', belt: '#27365a', pat: 5, hair: 'tied', extra: 'braids', glasses: true, tie: '#c8342c', tall: 8.1 }, { ...LADY, eye: 0.95, lash: 0.85, lip: '#d4735f' }],
  traveler0: [{ seed: 55, cut: 'coat', base: '#b59a6c', ink: '#f4f0e6', belt: '#8f7850', pat: 5, hair: 'short', cap: { kind: 'fedora', col: '#7d6a50' }, tie: '#7a2f34', tall: 8.9 }, { ...MAN, mix: { mYoung: 1, 'head-oval': 0.9 }, skin: '#f0cba8' }],
  traveler1: [{ seed: 57, cut: 'coat', base: '#b8485c', ink: '#f8f2e8', belt: 'none', pat: 5, hair: 'wave', cap: { kind: 'straw', col: '#e6cf9a' }, tall: 8.3 }, { ...LADY, lip: '#cc3a3c', lid: 0.1, iris: '#4e3a2c' }],
  mitsu: [{ seed: 21, cut: 'yukata', base: '#f6eedc', ink: '#d8543c', belt: '#c8402a', pat: 0, hair: 'bob', extra: 'ribbon', tall: 6.2 }, { ...KID, eye: 1.24 }],
  gen: [{ seed: 60, cut: 'hanten', base: '#7a3428', ink: '#f1e4cc', belt: '#1f1c1a', pat: 5, mark: '源', hair: 'short', hairCol: '#8b8885', cap: { kind: 'twist', col: '#4f7fb8' }, tall: 9, girth: 1.14 }, { ...MAN, mix: { mOld: 0.6, mYoung: 0.4, 'head-square': 0.9 }, skin: '#dba67e', age: 0.8, brow: 2.6, open: 0.7, beard: 'shade' }],
  sono: [{ seed: 24, cut: 'yukata', base: '#6d5a9a', ink: '#f1e6f6', belt: '#e8c45a', pat: 3, hair: 'bun', extra: 'gold', tall: 8.6 }, { mix: { fYoung: 1, 'head-oval': 0.8, 'chin-width-decr': 0.8 }, eye: 0.94, open: 0.8, lid: 0.14, lip: '#c02a30', skin: '#fbe6d6', blush: 0.7, iris: '#3c2418' }],
  kashiwagi: [{ seed: 63, cut: 'coat', base: '#6a5340', ink: '#f2ecde', belt: 'none', pat: 4, hair: 'back', hairCol: '#a9a5a4', cap: { kind: 'beret', col: '#2c3b4f' }, glasses: true, tie: '#33527a', tall: 8.8 }, { ...GRAMPS, age: 0.8, beard: 'tache' }],
  shin: [{ seed: 66, cut: 'shirt', base: '#d9b27c', ink: '#8f5c34', belt: '#333', pat: 4, hair: 'short', cap: { kind: 'hunting', col: '#2f5590' }, strap: '#e9e0c8', tall: 6.5 }, { ...BOY, skin: '#e6b48c', eye: 1, brow: 1.8 }],
  toyo: [{ seed: 69, cut: 'yukata', base: '#4f6b52', ink: '#e9efdc', belt: '#8a4a2c', pat: 2, hair: 'bun', hairCol: '#dad7d6', over: 'kappogi', tall: 7.9, girth: 1.12 }, { ...GRAN, mix: { fOld: 1, 'head-round': 1, 'head-fat-incr': 0.8, 'l-cheek-volume-incr': 1 }, blush: 1.2, open: 0.6 }],
  yoko: [{ seed: 72, cut: 'coat', base: '#7fb0cf', ink: '#fbfaf5', belt: 'none', pat: 5, hair: 'bob', hairCol: '#3a241a', tie: '#e6b93e', tall: 8.3 }, { ...LADY, mix: { fYoung: 1, 'head-oval': 0.3, 'chin-width-decr': 0.5 }, eye: 1.05, iris: '#7a4a2a' }],
};
export const LIST = Object.keys(LOOK) as Who[];
/** 形の部品が届かない時だけ、市の人混みと同じ人形で代える */
export const cast = (w: Who): Folk => { const [l, f] = LOOK[w]; return folkHere() ? folk(l, f) : { ...person({ seed: l.seed, tall: l.tall, girth: l.girth, base: l.base, ink: l.ink, belt: l.belt, wear: l.cut === 'yukata' ? 'yukata' : 'work', hair: l.hairCol ? 'grey' : l.hair === 'bun' || l.hair === 'bob' || l.hair === 'short' ? l.hair : 'bob' }), tick: () => false, top: 4.2, free: () => {} }; };
