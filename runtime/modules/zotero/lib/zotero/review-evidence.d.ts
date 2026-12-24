import { type ReviewEvidenceRecord } from './review-evidence-types.js';
export declare function requireReviewRun(run: unknown): string;
export declare function requireReviewEvidenceId(id: unknown): string;
export declare function cleanExpiredReviewEvidence(): Promise<void>;
export declare function scheduleReviewEvidenceCleanup(): () => void;
/** Publish a complete index once. Retrying the same draft is safe across concurrent hosts. */
export declare function saveReviewEvidence(run: string, value: unknown): Promise<void>;
export declare function getReviewEvidence(run: string, id: string): Promise<ReviewEvidenceRecord | null>;
