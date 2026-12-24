import { type Args, type Store } from '../research/store.js';
export interface SessionStore {
    stat(id: string): Promise<{
        header: {
            cwd?: string;
        };
    } | undefined>;
}
export declare function exportKnowledge(store: Store, args: Args, sessions: SessionStore | undefined, session: string, signal: AbortSignal): Promise<{
    comparisonRecords?: number | undefined;
    id: string;
    rev: number;
    format: string;
    filename: string;
    path: string;
    rows: number;
    fields: string[];
}>;
