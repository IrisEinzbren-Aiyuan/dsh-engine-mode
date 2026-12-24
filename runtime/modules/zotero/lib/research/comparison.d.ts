import { type Store, type Args } from './store.js';
import { type MatrixWork, type Comparison } from './matrix.js';
import { type Work } from './work.js';
export declare function researchList(store: Store): import("./work.js").WorkInfo[];
export declare function inspect(store: Store, w: MatrixWork, cards?: Map<string, Work>): import("./matrix.js").Assessment[];
export declare function syncToCard(store: Store, args: Args, pending?: boolean): Work;
export declare function comparisonAction(store: Store, args: Args): Comparison | {
    work: any;
    record: any;
    rev?: undefined;
    results?: undefined;
    records?: undefined;
} | {
    rev: number;
    results: import("./matrix.js").Assessment[];
    records: {
        id: string;
        created: number;
        rev: number;
        rows: string[];
        note: string;
        summary: string;
        skipped: string[];
        stale?: string;
        imported?: boolean;
    }[];
    work?: undefined;
    record?: undefined;
};
export declare function findingUses(store: Store, args: Args): Record<string, import("node:sqlite").SQLOutputValue>[];
export declare function cardFromMatrix(store: Store, args: Args): {
    card: Work;
    matrix: Work;
};
