import type { LlmLike } from '../host/translate.js';
import { type Args, type Store } from './store.js';
import { type Cell, type Paper, type Plan, type Work } from './work.js';
export declare const operations: string[];
export type Runtime = {
    readBackup?(filename: string): Promise<string>;
    session: string;
    signal: AbortSignal;
    llm?: LlmLike;
    preferred?: {
        provider: string;
        model: string;
    };
    approve(description: string): Promise<void>;
};
type Job = {
    paper: Paper;
    row?: string;
    subject?: string;
    fields: string[];
    token?: string;
    coverage?: string;
    chars?: number;
    error?: string;
    done?: boolean;
    result?: Args;
};
type Candidate = {
    id: string;
    row: string;
    field: string;
    old: Cell;
    next: Cell;
    job: number;
    applied?: boolean;
};
export type Task = {
    id: string;
    operation: string;
    created: number;
    state: string;
    input: Args;
    work?: Work;
    version?: {
        id: string;
        rev: number;
    };
    model?: Runtime['preferred'];
    plan: Plan;
    instruction: string;
    jobs: Job[];
    skipped: string[];
    candidates: Candidate[];
    evidence: {
        id: string;
        rev: number;
    }[];
    cards: {
        id: string;
        rev: number;
    }[];
    preview: Args;
    result?: Args;
    error?: string;
};
export declare function panelTask(s: Store, a: Args, signal: AbortSignal, llm?: LlmLike): Promise<{
    task: string;
    operation: string;
    state: string;
    access: "review" | "read";
    model: {
        provider: string;
        model: string;
    } | undefined;
    materials: Plan;
    instruction: string;
    preview: Args;
    skipped: string[];
    done: number;
    failed: number;
    calls: number;
    jobs: {
        total: number;
        items: {
            paper: Paper;
            fields: string[];
            subject: string | undefined;
            row: string | undefined;
            done: boolean | undefined;
            error: string | undefined;
            coverage: string | undefined;
            chars: number | undefined;
            result: Args | undefined;
        }[];
        next: number | null;
    };
    error: string | undefined;
    result: Args | undefined;
    candidates: {
        total: number;
        items: {
            id: string;
            row: string;
            field: string;
            paper: Paper;
            subject: string | undefined;
            old: {
                value: string;
                state: import("./work.js").ReviewState;
                reason: string | undefined;
                warning: string | undefined;
                proof: import("./work.js").Proof | undefined;
            };
            next: {
                value: string;
                state: import("./work.js").ReviewState;
                reason: string | undefined;
                warning: string | undefined;
                proof: import("./work.js").Proof | undefined;
            };
            applied: boolean | undefined;
        }[];
        next: number | null;
    };
} | {
    state: import("node:sqlite").SQLOutputValue;
    result: any;
}[]>;
export declare function taskFeed(s: Store, session: string): {
    state: import("node:sqlite").SQLOutputValue;
    result: any;
}[];
export declare function researchTask(s: Store, action: string, a: Args, r: Runtime): Promise<{
    task: string;
    operation: string;
    state: string;
    access: "review" | "read";
    model: {
        provider: string;
        model: string;
    } | undefined;
    materials: Plan;
    instruction: string;
    preview: Args;
    skipped: string[];
    done: number;
    failed: number;
    calls: number;
    jobs: {
        total: number;
        items: {
            paper: Paper;
            fields: string[];
            subject: string | undefined;
            row: string | undefined;
            done: boolean | undefined;
            error: string | undefined;
            coverage: string | undefined;
            chars: number | undefined;
            result: Args | undefined;
        }[];
        next: number | null;
    };
    error: string | undefined;
    result: Args | undefined;
    candidates: {
        total: number;
        items: {
            id: string;
            row: string;
            field: string;
            paper: Paper;
            subject: string | undefined;
            old: {
                value: string;
                state: import("./work.js").ReviewState;
                reason: string | undefined;
                warning: string | undefined;
                proof: import("./work.js").Proof | undefined;
            };
            next: {
                value: string;
                state: import("./work.js").ReviewState;
                reason: string | undefined;
                warning: string | undefined;
                proof: import("./work.js").Proof | undefined;
            };
            applied: boolean | undefined;
        }[];
        next: number | null;
    };
} | {
    state: import("node:sqlite").SQLOutputValue;
    result: any;
}[]>;
export {};
