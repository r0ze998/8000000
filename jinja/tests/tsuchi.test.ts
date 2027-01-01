import { tsuchi } from '../src/core/tsuchi';
import { promise } from './promise';
promise('tsuchi', tsuchi as unknown as Parameters<typeof promise>[1]);
