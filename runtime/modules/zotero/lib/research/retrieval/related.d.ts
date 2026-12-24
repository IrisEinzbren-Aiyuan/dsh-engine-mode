import { type Args } from '../store.js';
import type { Runtime } from '../tasks.js';
import { type Ref } from './search.js';
import { type Member } from './sources.js';
import type { Cache } from './store.js';
export type Relation = 'claim' | 'method' | 'dataset' | 'notes';
export declare const RELATIONS: readonly Relation[];
export declare const MAX_RELATED_PAPERS = 20;
export declare const MAX_RELATE_CHARS = 4000;
export type DatasetFields = {
    source?: string;
    sampleSize?: string;
    period?: string;
};
export type OverlapStatus = 'likely_overlap' | 'not_overlap' | 'insufficient';
export type RelatedSnippet = {
    citationId: string;
    kind: string;
    key: string;
    attachment?: string;
    pageLabel?: string;
    date?: string;
    quote: string;
    before: string;
    after: string;
    url: string;
    markdown: string;
    ref: Ref;
};
export type RelatedCandidate = {
    paper: Member;
    score: number;
    snippets: RelatedSnippet[];
    firstUrl: string;
    role?: string;
    roleSummary?: string;
};
export type RelatedRun = {
    runId: string;
    relation: Relation;
    anchor: {
        key: string;
        title: string;
        abstract: string;
        claim?: string;
    };
    scopeLabel: string;
    sources: string[];
    candidates: RelatedCandidate[];
    totalPapers: number;
    scanned: number;
    cacheKey?: string;
    termGroups?: string[][];
    expandedByAi?: boolean;
    rolesAnnotated?: boolean;
};
export type RelatedCacheRecord = {
    response: Record<string, unknown>;
    runId: string;
    lastResultSetId?: string;
    updatedAt: number;
};
export declare function relatedCacheKey(paperKey: string, relation: string, claim?: string, question?: string, scopeKey?: string): string;
export declare function relatedRunKey(runId: string): string;
export declare function updateRelatedCacheResult(c: Cache, runId: string, resultSetId: string): void;
/** 从锚点结论/标题/摘要中提取关键词组（客户端面板无对话模型时使用，不调用模型）。 */
export declare function extractKeywords(text: string, maxGroups?: number): string[][];
/** 确定性比对两篇论文的数据集字段（来源 + 样本量 + 采集时间），缺项不推断。 */
export declare function compareDatasetOverlap(anchor?: DatasetFields, candidate?: DatasetFields): OverlapStatus;
export declare function relatedSearch(c: Cache, a: Args, r: Runtime): Promise<{
    runId: string;
    scopeId: string;
    relation: Relation;
    anchor: {
        key: string;
        title: string;
        abstract: string;
        claim: string | undefined;
    };
    range: string;
    sources: string[];
    mode: string;
    scanned: number;
    totalPapers: number;
    maxJudgePapers: number;
    maxCharsPerPaper: number;
    termGroups: string[][];
    expandedByAi: boolean;
    rolesAnnotated: boolean;
    fromCache: boolean;
    cachedAt: number;
    coverage: Args;
    citationGuide: string;
    candidates: {
        paperKey: string;
        title: string;
        standalone: boolean | undefined;
        score: number;
        firstUrl: string;
        role: string | undefined;
        roleSummary: string | undefined;
        snippets: {
            citationId: string;
            kind: string;
            key: string;
            attachment?: string;
            pageLabel?: string;
            date?: string;
            quote: string;
            url: string;
            markdown: string;
        }[];
    }[];
} | {
    anchor: {
        abstract: string;
    };
    fromCache: boolean;
    lastResultSetId: string | undefined;
    cachedAt: number;
}>;
