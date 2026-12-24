import { type WorkTemplate } from './work.js';
import { type Store } from './store.js';
export declare function templates(s: Store): WorkTemplate[];
export declare function validateTemplates(input: unknown): WorkTemplate[];
export declare function saveTemplates(s: Store, previous: unknown, next: unknown): WorkTemplate[];
export declare function migrateTemplates(s: Store, legacy: unknown): WorkTemplate[];
type Receipt = {
    key: string;
    version: number | null;
};
export declare function noteReceipt(s: Store, id: string, value?: unknown, seed?: boolean): Receipt | null;
export {};
