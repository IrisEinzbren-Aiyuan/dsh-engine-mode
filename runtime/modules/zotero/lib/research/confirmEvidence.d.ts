import { type Store } from './store.js';
import { type Work } from './work.js';
/** Only the explicitly confirmed cell may create evidence. Never scan old confirmations for writes. */
export declare function confirmEvidence(store: Store, input: Work, rowIndex: number, col: number, auto: boolean): Promise<Work>;
