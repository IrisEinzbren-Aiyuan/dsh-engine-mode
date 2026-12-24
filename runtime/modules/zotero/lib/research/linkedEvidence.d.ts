import type { Store } from './store.js';
import type { Entry } from './types.js';
import { type Proof, type WorkRow } from './work.js';
export declare const staleReason = "\u957F\u671F\u8BC1\u636E\u5DF2\u53D8\u66F4\u3001\u5F52\u6863\u6216\u64A4\u56DE\uFF0C\u8BF7\u91CD\u65B0\u5173\u8054\u5E76\u6838\u5BF9";
export declare function sameSource(e: Entry, paper: string, q: Proof): boolean;
export declare function staleProof(store: Store, paper: string, q: Proof): boolean;
export declare function reviewCard(store: Store, rows: WorkRow[]): void;
