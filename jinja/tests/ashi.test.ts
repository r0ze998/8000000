import { ashi } from '../src/core/ashi';
import { promise } from './promise';
promise('ashi', ashi as unknown as Parameters<typeof promise>[1]);
