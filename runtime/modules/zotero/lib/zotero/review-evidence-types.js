const RUN = /^[a-f0-9]{24}(?:_\d{4}-\d{2}-\d{2})?$/u;
const ID = /^Z[1-9]\d{0,5}\.[1-9]\d{0,5}$/u;
export const REVIEW_FRAGMENT_MAX = 760;
export function isReviewEvidenceRun(run) {
    return typeof run === 'string' && RUN.test(run);
}
export function isReviewEvidenceId(id) {
    return typeof id === 'string' && ID.test(id);
}
