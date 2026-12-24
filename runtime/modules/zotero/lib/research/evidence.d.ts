import { type Args } from './store.js';
import type { Entry, Preview, Snapshot } from './types.js';
export declare function positions(content: string, quote: string): [number, number][];
export declare function preview(input: unknown, old?: Entry, replacement?: unknown, partialAnnotation?: boolean): Promise<Preview>;
export declare function fingerprint(s: Snapshot): string;
export declare function evidenceAction(args: Args): Promise<number | boolean | Entry | import("./types.js").EvidenceList | import("./types.js").TagCount[] | {
    history: Entry[];
    usages: import("./types.js").Usage[];
} | {
    matches: {
        token: string;
        library: string;
        title: string;
        uri?: string;
        revision: string;
        attachmentVersion?: number;
        quote: string;
        hash: string;
        before: string;
        after: string;
        start: number;
        end: number;
        page?: number;
        rects?: number[][];
        annotationComment?: string;
        kind: import("./types.js").Kind;
        sourceKey: string;
        paperKey?: string;
        attachmentKey?: string;
        run?: string;
        citation?: string;
        version?: number;
    }[];
    reason: string;
    history?: undefined;
    usages?: undefined;
}>;
