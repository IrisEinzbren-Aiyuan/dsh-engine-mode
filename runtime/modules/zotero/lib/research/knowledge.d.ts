import { type Args, type Store } from './store.js';
import { type Paper, type Work } from './work.js';
import type { MatrixReport } from './matrix.js';
export declare function names(value: unknown, max?: number): string[];
export declare function numberOf(value: unknown, min?: number, max?: number): number;
export declare function page<T>(items: T[], a: Args): {
    total: number;
    items: T[];
    next: number | null;
};
export declare function selected(w: Work, a: Args): {
    rows: import("./work.js").WorkRow[];
    fields: string[];
};
export declare function reportView(library: string, a: Args): boolean;
export declare function currentView(session: string, library: string, type: string): Args;
export declare function resolvePapers(a: Args, session: string, signal: AbortSignal): Promise<{
    papers: Paper[];
    unknownYear: number;
}>;
export declare function link(library: string, id: string, extra?: Args): string;
export declare function searchKnowledge(s: Store, a: Args, session: string, signal: AbortSignal): Promise<{
    total: number;
    items: {
        fields: string[];
        id?: string;
        name: string;
        columns: string;
        instruction: string;
    }[];
    next: number | null;
} | {
    total: number;
    items: import("./types.js").TagCount[];
    next: number | null;
} | {
    total: number;
    items: {
        path: string;
        key: string;
        name: string;
        parentKey: string | false;
        itemCount?: number;
        scope?: import("../zotero/types.js").ZoteroItemScope;
        library?: string;
        searchKey?: string;
    }[];
    next: number | null;
} | {
    total: number;
    items: {
        id: string;
        name: string;
        record: string;
        rev: number;
        created: number;
        stale: string | undefined;
        url: string;
    }[];
    next: number | null;
} | {
    total: number;
    items: {
        id: string;
        rev: number;
        name: string;
        kind: import("./work.js").WorkKind;
        template: import("./work.js").CardTemplate | undefined;
        fields: string[];
        papers: number;
        waiting: number | undefined;
        missing: number;
        records: number | undefined;
        issues: number;
        archived: boolean | undefined;
        url: string;
    }[];
    next: number | null;
} | {
    panels: {
        templates: any[] | undefined;
        selectedCount?: number | undefined;
        selectionHint?: string | undefined;
    }[];
    personalTemplates: string[];
    builtins: string[];
    access: "review" | "read";
} | {
    unknownYear: number;
    total: number;
    items: Paper[];
    next: number | null;
    panels?: undefined;
    personalTemplates?: undefined;
    builtins?: undefined;
    access?: undefined;
} | {
    library: string;
    total: number;
    items: {
        id: string;
        rev: number;
        versionNumber: number;
        title: string;
        kind: import("./types.js").Kind;
        status: import("./types.js").Status;
        excerpt: string;
        paperKey: string | undefined;
        tags: string[];
        field: string;
        url: string;
    }[];
    next: number | null;
    counts: import("./types.js").TagCount[];
    untagged: number;
    panels?: undefined;
    personalTemplates?: undefined;
    builtins?: undefined;
    access?: undefined;
}>;
export declare function report(s: Store, w: Pick<Work, 'id' | 'rev'>): MatrixReport;
export declare function matrixLog(store: Store, id: string): {
    changes: any;
}[];
type ReadCache = {
    latest?: Work;
    work?: Work;
    checks?: MatrixReport;
};
export declare function readKnowledge(s: Store, a: Args, cache?: ReadCache): {
    total: number;
    items: {
        changes: any;
    }[];
    next: number | null;
} | {
    total: number;
    items: {
        url: string;
    }[];
    next: number | null;
} | {
    url: string;
    usages?: import("./types.js").Usage[] | undefined;
    versions?: number[] | undefined;
    personalJudgment?: string | undefined;
    comment?: string | undefined;
    purpose?: string | undefined;
    id: string;
    rev: number;
    current: number;
    title: string;
    paperKey: string | undefined;
    kind: import("./types.js").Kind;
    sourceKey: string;
    attachment: string | undefined;
    quote: string;
    page: number | undefined;
    tags: string[];
    status: import("./types.js").Status;
    archived: boolean;
    name?: undefined;
    rule?: undefined;
    record?: undefined;
    stale?: undefined;
} | {
    id: string;
    name: string;
    rule: import("./matrix.js").MatrixRule | undefined;
    record: import("./matrix.js").Comparison;
    stale: string | undefined;
    url: string;
} | {
    items: {
        row: string;
        subject: string;
        paper: Paper;
        status: "ok" | "wait" | "out" | undefined;
        reason: string | undefined;
        study: string | undefined;
        rationale: string | undefined;
        excluded: string | undefined;
        checked: boolean | undefined;
        delta: number | undefined;
        cells: {
            field: string;
            value: string;
            state: import("./work.js").ReviewState;
            reason: string | undefined;
            locked: boolean | undefined;
            warning: string | undefined;
            issue: string | undefined;
            binding: import("./matrix.js").Binding | null | undefined;
            proofs: {
                kind: "annotation" | "note" | "abstract" | "fulltext";
                key: string;
                revision: string;
                label: string;
                quote: string | undefined;
                evidenceId: string | undefined;
                evidenceRev: number | undefined;
                attachment: string | undefined;
            }[];
            history: import("./work.js").Value[] | undefined;
            url: string;
        }[];
    }[];
    total: number;
    next: number | null;
    versions?: Record<string, import("node:sqlite").SQLOutputValue>[] | undefined;
    records?: {
        id: string;
        rev: number;
        stale: string | undefined;
    }[] | undefined;
    id: string;
    rev: number;
    current: number;
    name: string;
    kind: import("./work.js").WorkKind;
    template: import("./work.js").CardTemplate | undefined;
    noteReceipt: {
        key: string;
        version: number | null;
    } | null | undefined;
    rule: import("./matrix.js").MatrixRule | undefined;
    archived: boolean | undefined;
    fields: string[];
    url: string;
    record?: undefined;
    stale?: undefined;
};
export declare function referenceTargets(s: Store, reference: unknown): Args[];
export declare function referenceAction(s: Store, a: Args): `${string}-${string}-${string}-${string}-${string}` | {
    reference: unknown;
    library: string;
    count: number;
    changed: number;
    items: unknown[];
    next: {
        index: number;
        offset: number;
    } | null;
};
export {};
