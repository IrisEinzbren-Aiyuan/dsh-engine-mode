import type { MatrixRule, RowDecision } from './matrix.js';
export type WorkKind = 'card' | 'matrix';
export type ReviewState = 'confirmed' | 'pending' | 'missing' | 'personal' | 'rejected';
export declare const states: {
    confirmed: string;
    pending: string;
    missing: string;
    personal: string;
    rejected: string;
};
/** 界面显示用状态：只有待复核的数值冲突才显示「数值待核」，其余显示真实复核状态。 */
export declare function stateLabel(c: Value): string;
export declare const defaultFields: string[];
export type CardTemplate = {
    id: string;
    name: string;
    rev?: number;
};
export type WorkTemplate = {
    id?: string;
    name: string;
    columns: string;
    instruction: string;
};
export declare const generalTemplate: WorkTemplate;
export declare const cardTemplateName = "\u6CBF\u7528\u7CBE\u8BFB\u5361\u7247";
export declare const customTemplate: WorkTemplate;
export declare const builtins: WorkTemplate[];
export interface Paper {
    key: string;
    title: string;
    creators: string;
    year: string;
    attachment?: string;
    range?: string;
    revision?: string;
    coverage?: string;
}
export interface Proof {
    evidenceId?: string;
    evidenceRev?: number;
    kind: 'abstract' | 'fulltext' | 'note' | 'annotation';
    key: string;
    attachment?: string;
    label: string;
    quote: string;
    revision: string;
    start: number;
    end: number;
}
export interface Value {
    value: string;
    state: ReviewState;
    ai?: string;
    proof?: Proof;
    additionalProofs?: Proof[];
    warning?: string;
    reason?: string;
    model?: string;
    locked?: boolean;
}
export interface Cell extends Value {
    /** Transient request from an explicit review click. Never persisted by parseCell. */
    confirmEvidence?: 'reuse' | 'save';
    history?: Value[];
}
export interface WorkRow {
    decision?: RowDecision;
    id: string;
    paper: Paper;
    subject: string;
    cells: Cell[];
}
export interface Work {
    template?: CardTemplate;
    rule?: MatrixRule;
    id: string;
    library: string;
    rev: number;
    kind: WorkKind;
    name: string;
    fields: string[];
    instruction: string;
    rows: WorkRow[];
    archived?: boolean;
    updated: number;
}
export interface WorkInfo extends Omit<Work, 'rows'> {
    papers: Paper[];
    total: number;
    confirmed: number;
    missing: number;
    issues: number;
    opened: number;
    studies?: number;
    waiting?: number;
    records?: number;
    lastRecord?: number;
}
export interface View {
    review?: boolean;
    search?: string;
    waitOnly?: boolean;
    row?: string;
    col?: number;
    filter?: string;
    grouped?: boolean;
    hidden?: string[];
    sort?: number;
}
export interface Plan {
    savedEvidence?: boolean;
    source: 'auto' | 'abstract' | 'fulltext' | 'none';
    notes: boolean;
    annotations: boolean;
}
export interface Suggestion {
    subject: string;
    cells: Cell[];
}
export declare function emptyCell(reason?: string): Cell;
export declare function replaceValue(old: Cell, next: Cell): Cell;
export declare function distinctPapers(w: Work): Paper[];
export declare function summaries(w: Work): {
    total: number;
    confirmed: number;
    missing: number;
    issues: number;
};
export declare function proofsOf(c: Value): Proof[];
export declare function quotesOf(c: Value): string;
export declare function numericWarning(value: string, quote: string): string | undefined;
export declare function canReuse(c: Cell): boolean;
/** Zotero titles may contain inline rich text. Research views and exports use plain text. */
export declare function paperTitle(title: string): string;
export declare function cardsByPaper(entries: WorkInfo[]): Map<string, WorkInfo[]>;
export declare function cardFor(entries: WorkInfo[], paper: string, selection?: {
    id?: string;
    templateId?: string;
}): WorkInfo | undefined;
