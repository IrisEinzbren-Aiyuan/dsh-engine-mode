import type { Entry } from './types.js';
import { type Cell, type Paper, type Proof } from './work.js';
export declare function usableEvidence(e: Entry): boolean;
export declare function materialPapers(papers: Paper[], evidence: Entry[]): Paper[];
export declare function entryProof(e: Entry): Proof;
export declare function attachEvidence(cell: Cell, entries: Entry[]): Cell;
