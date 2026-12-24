/**
 * 把标注原文锚定到全文纯文本上。
 *
 * PDF 抽取的全文会在汉字之间插空格，`annotationText` 原串因此通常直接搜不到。
 * 这里做「去空白 + 全角 ASCII 转半角」的 1:1 折叠，再在折叠串上查找，
 * 通过 map 把折叠下标还原成原文下标。
 */
import type { ZoteroFulltext, ZoteroTagRef, ZoteroWebPosition, ZoteroPdfPosition } from './types.js';
/** Host 侧归一化后的标注。 */
export interface RawAnnotation {
    attachmentURI?: string;
    key: string;
    attachmentKey: string;
    type: string;
    text: string;
    comment: string;
    color: string;
    pageLabel: string;
    /** 零填充的 `annotationSortIndex`，可按字典序比较。 */
    sortIndex: string;
    /** PDF 页位置；缺失时为 null。 */
    position: ZoteroPdfPosition | null;
    /** 网页快照里的位置；PDF 标注为 null。这一层只透传，不参与全文锚定。 */
    webPosition: ZoteroWebPosition | null;
    /** Zotero 条目版本：改色 / 改评论 / 删除要原样带回做并发前置条件。 */
    version: number;
    /** 标注自身的标签。 */
    tags: ZoteroTagRef[];
}
/**
 * 为每条标注计算它在 `fulltext.content` 里的区间。
 *
 * 传入顺序即展示顺序（按附件、再按 `annotationSortIndex`），锚定依赖这个顺序。
 */
export declare function anchorAnnotations(annotations: RawAnnotation[], fulltext: ZoteroFulltext | null): (RawAnnotation & {
    range: {
        start: number;
        end: number;
    } | null;
})[];
