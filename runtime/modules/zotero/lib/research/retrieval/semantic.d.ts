import type { Cache } from './store.js';
import type { Runtime } from '../tasks.js';
export declare function semantic(c: Cache, r: Runtime, question: string, label: string, count: number, sources: string[]): Promise<{
    model: string;
    dimension: number;
    scores(doc: string, texts: string[]): Promise<number[]>;
} | undefined>;
