import { DatabaseSync } from 'node:sqlite';
import { type Store } from '../store.js';
export declare class Cache {
    db: DatabaseSync;
    owner: string;
    constructor(store: Store, session: string);
    put(kind: string, data: unknown, id?: string): string;
    touch(kind: string, id: string): boolean;
    recent(): Record<string, import("node:sqlite").SQLOutputValue>[];
    find<T>(kind: string, id: unknown): T | undefined;
    get<T>(kind: string, id: unknown): T;
}
