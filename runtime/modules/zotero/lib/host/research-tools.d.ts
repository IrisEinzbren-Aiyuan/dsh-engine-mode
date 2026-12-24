import type { Context } from '@deepseek-ai/cordis';
import { type Args } from '../research/store.js';
export declare function readEvidence(name: string, input: unknown): Promise<Args[] | {
    library: string;
    next: number | null;
    items: {
        id: string;
        versionNumber: number;
        paperKey: string | undefined;
        title: string;
        kind: import("../research/types.js").Kind;
        status: import("../research/types.js").Status;
        field: string;
        tags: string[];
        excerpt: string;
    }[];
}>;
export declare function registerResearchTools(ctx: Context): () => void;
