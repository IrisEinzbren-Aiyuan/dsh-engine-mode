import { type Args, type Store } from './store.js';
import { type Work } from './work.js';
export declare function editWork(s: Store, w: Work, a: Args): {
    added: string[];
} | {
    newSubject: string;
    newRow: string;
    paper: string;
    row: string;
    subject: string;
    added?: undefined;
} | {
    newSubject: string;
    study: string;
    rationale: string;
    excluded: string;
    checked: boolean;
    paper: string;
    row: string;
    subject: string;
    added?: undefined;
} | {
    locked: boolean;
    field: string;
    old: string;
    paper: string;
    row: string;
    subject: string;
    added?: undefined;
} | {
    removed: import("./matrix.js").Binding;
    field: string;
    old: string;
    paper: string;
    row: string;
    subject: string;
    added?: undefined;
} | {
    next: string;
    state: import("./work.js").ReviewState;
    index: unknown;
    evidenceIds: unknown;
    linked: string[];
    field: string;
    old: string;
    paper: string;
    row: string;
    subject: string;
    added?: undefined;
} | {
    next: string;
    state: import("./work.js").ReviewState;
    index: unknown;
    removedProof: string;
    remainingProofs: number;
    field: string;
    old: string;
    paper: string;
    row: string;
    subject: string;
    added?: undefined;
} | {
    next: string;
    state: "pending" | "missing";
    index: unknown;
    evidenceIds: unknown;
    field: string;
    old: string;
    paper: string;
    row: string;
    subject: string;
    added?: undefined;
};
export declare function copyRows(source: Work, dest: Work): string[];
type Ref = {
    id: string;
    rev: number;
};
export declare function mappedRows(s: Store, w: Work, input: unknown, cards: Ref[], evidence: Ref[]): {
    paper: string;
    subject: string;
    field: string;
    binding: {
        card: string;
        rev: number;
        row: string;
        field: string;
    } | undefined;
    evidenceIds: unknown;
    value: string;
}[];
export {};
