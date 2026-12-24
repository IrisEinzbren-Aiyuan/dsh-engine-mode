/**
 * 高亮 / 下划线的写操作：新建、改色、改评论、换类型、改页码、改标签、删除。
 *
 * 四条规矩各有出处：
 *
 * 0. **新建的内容由客户端算，Host 只校验**。位置（`annotationPosition`）与排序键
 *    （`annotationSortIndex`）离不开真实排版：PDF 要 pdf.js 的 viewport 与文本层，
 *    网页快照要快照 iframe 里的 DOM。Host 拿不到，于是这里逐字段核对形状，
 *    越界一律抛错而不是替它补一个「看起来对」的值。
 *    PDF 的位置是 `{pageIndex, rects}`，网页快照是 `CssSelector` + `TextPositionSelector`，
 *    两者互斥，按附件类型分流（见 {@link hostKind}）。
 * 1. **只发 PATCH，且只发改动的那几个字段**。PUT 会把 `data` 里未提交的既有字段静默
 *    移除；实测（本机 Zotero 10.0.7）单字段 PATCH 不会冲掉 `annotationText` /
 *    `annotationPosition` / `annotationSortIndex`，所以按字段提交既安全又省流量。
 *    `tags` 是唯一例外：PATCH 对数组是**整表替换**，因此要改标签必须把全表发来。
 * 2. **只碰 highlight 与 underline**。截图、墨迹、文本框这几类的 `position` 结构不同，
 *    本插件不渲染也不重建，改错了在 Zotero 里也难复原，故一律只读（面板不给入口，
 *    这里再挡一次，模型工具同受约束）。
 * 3. **并发前置条件用调用方给的版本**。写前确实会读一次现状（为了核对类型），但拿
 *    那个新版本去写等于覆盖 Zotero 侧刚发生的改动，因此只读不采信。
 */
/**
 * 局部更新一条标注。
 *
 * `patch` 声明成 `unknown`：它可能来自面板，也可能来自模型工具，两条路都必须经过
 * 这里的同一套校验。
 */
export declare function patchAnnotation(input: {
    key: string;
    version: number;
    patch: unknown;
}): Promise<number>;
/** 删除一条标注。**硬删**，不进 Zotero 回收站，撤销不了。 */
export declare function deleteAnnotation(input: {
    key: string;
    version: number;
}): Promise<void>;
/**
 * 在某个附件下新建标注（PDF 选区跨页时会有多条；网页快照一次一条）。
 *
 * 单个 `POST /items` 数组体提交全部：一次授权可能被首个写请求消耗掉，把用户的这一个
 * 动作压成一次往返，才不会建了一半就断。
 */
export declare function createAnnotations(input: {
    parentItem: string;
    annotations: unknown;
}): Promise<{
    key: string;
    version: number | null;
}[]>;
