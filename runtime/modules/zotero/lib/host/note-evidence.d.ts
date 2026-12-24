/** Read only the calling session's submitted references, never assistant guesses or other chats. */
export declare function noteEvidenceSources(messages: readonly unknown[]): Map<string, string | null>;
/** Change text nodes only. Existing citations, annotations, code and unrelated links round-trip. */
export declare function linkNoteEvidence(html: string, messages: readonly unknown[], annotations?: Map<string, string | null>): {
    html: string;
    linked: number;
    unresolved: string[];
};
/** Resolve each referenced PDF annotation once, in its original library. */
export declare function prepareNoteEvidence(html: string, messages: readonly unknown[]): Promise<{
    html: string;
    linked: number;
    unresolved: string[];
}>;
export declare function noteEvidenceReport(result: {
    linked: number;
    unresolved: string[];
}): string;
