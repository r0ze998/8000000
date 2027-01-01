import { kei } from '../src/core/kei';
import { promise } from './promise';
promise('kei', kei as unknown as Parameters<typeof promise>[1]);
