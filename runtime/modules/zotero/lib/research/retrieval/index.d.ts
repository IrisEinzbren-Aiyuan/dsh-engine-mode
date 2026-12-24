import { type Args, type Store } from '../store.js';
import type { Runtime } from '../tasks.js';
export declare function handles(action: string, a: Args): boolean;
export declare function retrieval(store: Store, action: string, a: Args, r: Runtime): Promise<unknown>;
export declare function openRetrieval(store: Store, a: Args, signal: AbortSignal): Promise<{
    items: {
        evidence: {
            quote: string;
            start: number;
            end: number;
            before: string;
            after: string;
            kind: string;
            key: string;
            attachment?: string;
            pageLabel?: string;
            date?: string;
            revision: string;
            truncated?: boolean;
            paperKey: string;
            title: string;
        } | undefined;
        url: string | undefined;
        paper: import("./sources.js").Member;
        bucket: string;
        reason?: string;
        warnings?: string[];
        chars?: number;
        dataset?: import("./related.js").DatasetFields;
        overlap?: import("./related.js").OverlapStatus;
        comparison?: {
            population?: string;
            sampleSize?: string;
            detail?: string;
            result?: string;
        };
        anchorComparison?: {
            population?: string;
            sampleSize?: string;
            detail?: string;
            result?: string;
        };
    }[];
    total: number;
    next: number | null;
    task: string;
    state: string;
    operation: string;
    relation: import("./related.js").Relation | undefined;
    anchor: {
        key: string;
        title: string;
        abstract: string;
        claim?: string;
    } | undefined;
    anchorDataset: import("./related.js").DatasetFields | undefined;
    anchorComparison: {
        population?: string;
        sampleSize?: string;
        detail?: string;
        result?: string;
    } | undefined;
    question: string;
    criterion: string;
    provider: string;
    model: string;
    scope: string;
    sources: string[];
    done: number;
    counts: Record<string, number>;
    evaluated: number;
    determined: number;
    materialsIncomplete: number;
    review: string | undefined;
    resultSetId: string | undefined;
    urls: {
        [k: string]: string;
    } | undefined;
    errors: {
        paper: import("./sources.js").Member;
        bucket: string;
        reason?: string;
        ref?: import("./search.js").Ref;
        warnings?: string[];
        chars?: number;
        dataset?: import("./related.js").DatasetFields;
        overlap?: import("./related.js").OverlapStatus;
        comparison?: {
            population?: string;
            sampleSize?: string;
            detail?: string;
            result?: string;
        };
        anchorComparison?: {
            population?: string;
            sampleSize?: string;
            detail?: string;
            result?: string;
        };
    }[];
    maxCalls: number;
    maxInputCharsPerPaper: number;
} | {
    review?: {
        id: string;
        revision: string;
        excerpt: string;
        start: number;
        end: number;
    } | undefined;
    contextQuote?: string | undefined;
    pdfRange?: {
        start: number;
        end: number;
    } | undefined;
    abstractSource: {
        title: string;
        quote: string;
        before: string;
        after: string;
    } | undefined;
    key: string;
    id: string;
    library: string;
    attachmentKey: string | undefined;
    annotationKey: string | undefined;
    quote: string | undefined;
}>;
