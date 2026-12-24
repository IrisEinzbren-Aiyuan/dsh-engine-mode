export declare const REVIEW_FRAGMENT_MAX = 760;
export interface ReviewEvidenceRecord {
    id: string;
    key: string;
    attachmentKey: string;
    library?: string;
    revision: string;
    start: number;
    end: number;
    excerpt: string;
}
export declare function isReviewEvidenceRun(run: unknown): run is string;
export declare function isReviewEvidenceId(id: unknown): id is string;
