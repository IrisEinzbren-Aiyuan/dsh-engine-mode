import type { Cell, Work, WorkRow } from './work.js';
export declare const modes: {
    theme: string;
    single: string;
    pair: string;
};
export interface MatrixRule {
    mode: keyof typeof modes;
    criteria: string;
    unit: string;
}
export interface Binding {
    card: string;
    rev: number;
    row: string;
    field: string;
}
export interface RowDecision {
    study: string;
    rationale: string;
    excluded: string;
    checked: boolean;
    links: (Binding | null)[];
}
export type MatrixWork = Work & {
    rule: MatrixRule;
};
export type Issue = {
    col: number;
    reason: string;
    next?: Cell;
    ref?: Binding;
};
export type Assessment = {
    id: string;
    study: string;
    state: 'ok' | 'wait' | 'out';
    reason: string;
    delta?: number;
    issues: Issue[];
};
export interface Comparison {
    id: string;
    created: number;
    rev: number;
    rows: string[];
    note: string;
    summary: string;
    skipped: string[];
    stale?: string;
    imported?: boolean;
}
export interface MatrixReport {
    rev: number;
    results: Assessment[];
    records: Comparison[];
}
export declare function decision(r: WorkRow): RowDecision;
export declare function comparableValue(c: Cell): (string | import("./work.js").Proof | import("./work.js").Proof[] | undefined)[];
export declare function rowInputs(r: WorkRow): string;
export declare function proportion(raw: string): number | undefined;
export declare const signed: (n: number) => string;
export declare function assess(w: MatrixWork, issues?: Map<string, Issue[]>): Assessment[];
export declare function describe(w: MatrixWork, results: Assessment[], ids: string[]): string;
