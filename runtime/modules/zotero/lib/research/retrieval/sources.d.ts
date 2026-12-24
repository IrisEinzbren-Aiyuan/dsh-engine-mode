import { type Args } from '../store.js';
import type { Cache } from './store.js';
export declare const kinds: string[];
export type Member = {
    key: string;
    title: string;
    attachment?: string;
    standalone?: boolean;
};
export type Scope = {
    members: Member[];
    sources: string[];
    label: string;
};
export type Source = {
    kind: string;
    key: string;
    attachment?: string;
    pageLabel?: string;
    date?: string;
    revision: string;
    truncated?: boolean;
};
export type Chunk = {
    start: number;
    text: string;
    normalized: string;
};
export type Document = {
    source: Source;
    chunks: Chunk[];
};
export type Manifest = {
    ids: string[];
    warnings: string[];
    choices?: {
        key: string;
        title: string;
    }[];
};
export declare function normalize(s: string): string;
export declare function scope(a: Args, session: string, signal: AbortSignal): Promise<Scope>;
export declare function collect(c: Cache, p: Member, sources: string[], signal: AbortSignal): Promise<Manifest>;
