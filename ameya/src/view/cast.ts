/** 誰がどんな姿か。六つの型に二人ずつと、七人の馴染み */
import type { Kind } from '../core/taste';
import type { Name } from '../core/words';
import { folk, type Face, type Folk } from './kit/folk';
import type { Look } from './kit/people';

export type Who = Name | `${Kind}${0 | 1}`;
export const LIST: Record<string, Who> = { girl0: 'girl0' };
const LOOK: Partial<Record<Who, [Look, Face]>> = {
  girl0: [{ seed: 36, wear: 'yukata', base: '#e7a9b6', ink: '#fbeef0', belt: '#6b2f4a', hair: 'bun', tall: 8.4 }, { mix: { fYoung: 1, 'head-round': 0.6, 'chin-width-decr': 0.6, 'l-cheek-volume-incr': 0.5 } }],
};
/** まだ姿の無い人は null。前の人形で代える */
export const cast = (w: Who): Folk | null => { const l = LOOK[w]; return l ? folk(...l) : null; };
