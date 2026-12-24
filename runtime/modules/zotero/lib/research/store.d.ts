import type { DatabaseSync } from 'node:sqlite';
import type { Entry, Snapshot, Usage, TagCount, EvidenceList } from './types.js';
export declare function invalid(message: string): never;
export declare function string(value: unknown, max?: number): string;
export declare function hash(value: string): string;
export type Args = Record<string, unknown>;
export declare function openStore(): Promise<Store>;
export declare class Store {
    readonly db: DatabaseSync;
    readonly library: string;
    constructor(db: DatabaseSync, library: string);
    close(): void;
    get(id: unknown, version?: number): Entry;
    evidenceCounts(keys: string[]): {
        [k: string]: {
            total: number;
            confirmed: number;
        };
    };
    paperEvidence(key: string): Entry[];
    history(id: unknown): Entry[];
    usages(id: unknown): Usage[];
    /** Pin a specific immutable revision before publishing a dependent research result. */
    pin(id: string, usage: Usage): Entry;
    private counts;
    catalog(): TagCount[];
    tagRevision(from: string, to: string | null): string;
    changeTag(args: Args): number;
    list(args: Args): EvidenceList;
    write(args: Args, snapshot?: Snapshot): Entry;
    remove(id: unknown, expected: unknown): boolean;
}
