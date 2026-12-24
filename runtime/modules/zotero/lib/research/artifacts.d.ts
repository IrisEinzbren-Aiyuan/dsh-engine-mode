import { type Comparison } from './matrix.js';
import { type Store, type Args } from './store.js';
import { type Paper, type Work, type WorkInfo } from './work.js';
export declare function itemKey(x: unknown): string;
export declare function fieldsOf(x: unknown): string[];
export declare function parsePaper(p: Paper): Paper;
export declare function parseWork(w: Work, library: string): Work;
export declare function workList(store: Store): WorkInfo[];
export declare function loadWork(store: Store, id: string, version?: number): Work;
export declare function importMatrix(store: Store, args: Args): Work;
export declare function saveWork(store: Store, input: Work, snapshots?: (Comparison & {
    snapshot: Work;
})[]): Work;
export declare function workView(store: Store, args: Args): true | {
    work: Work;
    view: any;
};
