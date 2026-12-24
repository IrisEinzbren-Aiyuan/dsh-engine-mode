/** Links stored in note HTML must work without the DSH plugin. */
export interface NoteEvidenceLinkTarget {
    key: string;
    library?: string;
    attachmentKey?: string;
    annotationKey?: string;
    page?: number;
}
export declare function nativeNoteEvidenceHref(target: NoteEvidenceLinkTarget): string | null;
/** Only accept the item links that we can route in the plugin reader too. */
export declare function nativeNoteEvidenceTarget(href: string): NoteEvidenceLinkTarget | null;
