/**
 * Zotero 本地 API 客户端（只读）。
 *
 * 全部走 Node 全局 `fetch`；无鉴权（本地 API 的读端点不需要），
 * 失败统一归一化为 {@link ZoteroError}，由 router 转成 §6 的错误码。
 *
 * 实测要点（本机 Zotero 10.0.6 / Zotero-API-Version 3）：
 * - 列表端点的总数在响应头 `Total-Results` 里。
 * - 顶层条目本身可能是附件（直接导入的 PDF），此时 `itemType === 'attachment'`。
 * - 附件大小来自 `links.enclosure.length`（`data` 里没有 size）。
 * - `/collections/<key>/items?format=bib` 返回**空** csl-bib-body；
 *   要拿整目录引用必须走 `/items?itemKey=a,b&format=bib`（每批 ≤ 50）。
 * - `?include=bib` 会让响应**丢掉 `data`**，因此条目详情与 bib 必须分两次请求。
 */
import { type RawAnnotation } from './annotations.js';
import { type BibliographyStyle, type ZoteroBibliography } from './bibliography.js';
import type { ApiErrorCode, ApiFix, ZoteroAnnotationState, ZoteroAttachmentFile, ZoteroCollection, ZoteroFulltext, ZoteroGroup, ZoteroHealth, ZoteroItemDetail, ZoteroItemScope, ZoteroItemSummary, ZoteroNote, ZoteroNoteRaw, ZoteroReadPosition, ZoteroSavedSearch, ZoteroSearchMode, ZoteroTags } from './types.js';
/** 归一化后的 Zotero 访问错误。 */
export declare class ZoteroError extends Error {
    readonly code: ApiErrorCode;
    /** 可一键执行的修复动作；有值时前端会多出一个「去修复」按钮。 */
    readonly fix?: ApiFix;
    constructor(code: ApiErrorCode, message: string, fix?: ApiFix);
}
interface RawCreator {
    name?: string;
    firstName?: string;
    lastName?: string;
    creatorType?: string;
}
interface RawTag {
    tag?: string;
    /** 条目 `data.tags` 上的类型（0 自动标签，1 手动标签）；`/tags` 端点在 `meta.type`。 */
    type?: number;
    meta?: {
        /** 0 自动标签，1 手动标签。 */
        type?: number;
        numItems?: number;
    };
}
interface RawItemData {
    itemType?: string;
    /** 条目版本：写操作的并发前置条件。顶层 `raw.version` 的兜底来源。 */
    version?: number;
    title?: string;
    abstractNote?: string;
    date?: string;
    publicationTitle?: string;
    /** 期刊 ISSN；Zotero 里多值以空格分隔，单值也可能没有连字符。 */
    ISSN?: string;
    /** 期刊缩写，`J. Am. Chem. Soc.` 这种形态。 */
    journalAbbreviation?: string;
    /**
     * 自由文本备注。Zotero 官方没有影响因子 / 分区 / 被引字段，社区插件一律写这里，
     * 所以它也是本插件唯一能读到这类指标的通道（只读，不回写）。
     */
    extra?: string;
    url?: string;
    DOI?: string;
    creators?: RawCreator[];
    tags?: RawTag[];
    collections?: string[];
    contentType?: string;
    filename?: string;
    /** 附件形态：`imported_file` / `linked_file` / `imported_url` / `linked_url`。 */
    linkMode?: string;
    /**
     * 链接附件的路径，只有 `linkMode: linked_file` 才有。
     *
     * 相对路径以 `attachments:` 开头，由 Zotero 的「链接附件基础目录」补全 ——
     * 这个补全过程只在 Zotero 进程里发生，本地 API 的 `links.enclosure` 可能因此
     * 缺席，插件拿不到绝对路径。
     */
    path?: string;
    /** 笔记正文（HTML），仅 `itemType === 'note'` 有。 */
    note?: string;
    /** 标注所属附件，仅 `itemType === 'annotation'` 有。 */
    parentItem?: string | false;
    /** 附件最后阅读时间（Unix 秒）；本地 API 在附件 JSON 里直接给出。 */
    lastRead?: number;
    /** 关联关系：谓词 → 条目 URI（`dc:relation` 即信息栏的「相关」）。 */
    relations?: Record<string, string[] | string>;
    annotationType?: string;
    annotationText?: string;
    annotationComment?: string;
    annotationColor?: string;
    annotationPageLabel?: string;
    annotationSortIndex?: string;
    /** PDF 几何或网页选择器的 JSON 字符串；PDF 墨迹使用 paths 而非 rects。 */
    annotationPosition?: string;
    dateAdded?: string;
    dateModified?: string;
}
interface RawEnclosure {
    href?: string;
    type?: string;
    title?: string;
    length?: number;
}
interface RawItem {
    key: string;
    version?: number;
    meta?: {
        creatorSummary?: string;
        parsedDate?: string;
        numChildren?: number;
        numItems?: number;
    };
    links?: {
        self?: {
            href?: string;
        };
        alternate?: {
            href?: string;
        };
        enclosure?: RawEnclosure;
    };
    data?: RawItemData;
}
/** 把连接失败转为面向普通用户的提示，避免直接暴露本地端口与 `fetch failed`。 */
export declare function zoteroUnreachableMessage(error: unknown): string;
/** 去标签后取纯文本（用于笔记标题摘要）。 */
export declare function toPlainText(html: string): string;
/** 清洗笔记正文 HTML。 */
export declare function sanitizeNoteHtml(html: string): string;
/**
 * 正文是否含 Zotero 的结构锚点。
 *
 * 导出给界面复用：判定口径只能有一处，不同地方各写一份正则，早晚会漂移。
 */
export declare function hasZoteroAnchors(html: string): boolean;
/**
 * 笔记原始正文（编辑器取数用）。
 *
 * 与 {@link toNote} 的区别刻意为之：不清洗、不截断。清洗会剥掉 `data-*`，截断会腰斩
 * 标签，两者回写进 Zotero 都是数据损伤。
 */
export declare function getNoteRaw(key: string): Promise<ZoteroNoteRaw>;
/** 当前文库的全部笔记，包含子笔记与独立笔记；按最近修改分页。 */
export declare function listNotes(options: {
    q?: string;
    offset: number;
    limit: number;
}): Promise<{
    notes: ZoteroNote[];
    total: number;
}>;
/** 写入前重新读取并核对归属，面板与模型工具共用。 */
export declare function getNoteParent(key: string): Promise<string>;
export declare function getItemCollectionState(key: string): Promise<{
    key: string;
    version: number;
    collections: string[];
}>;
export declare function getCollectionVersion(key: string): Promise<number>;
export declare function invalidateCollectionCache(): void;
/** 写标签前读取完整标签及版本，保留未修改标签的自动/手动属性。 */
export declare function getItemTagState(key: string): Promise<{
    version: number;
    tags: {
        tag: string;
        type?: number;
    }[];
}>;
/**
 * 标注的当前状态（写入前的核对用）。
 *
 * 只回校验用得着的字段：写侧需要确认「这确实是一条标注、而且是高亮/划线」，
 * 而不是把整条数据拉过来再丢掉。目标不存在时这里就抛 404，不会白跑一次 PATCH。
 */
export declare function getAnnotationState(key: string): Promise<ZoteroAnnotationState>;
/** Read native backlink data from Zotero, rather than asking the model to invent coordinates. */
export declare function getNoteAnnotationData(key: string): Promise<{
    attachmentKey: string;
    attachmentURI: string;
    annotationKey: string;
    position: import("./types.js").ZoteroPdfPosition;
    color: string;
    pageLabel: string;
} | null>;
/** 标注挂载点（父条目）的校验信息。 */
export interface AnnotationHostInfo {
    key: string;
    /** Zotero 的条目类型，如 `attachment` / `journalArticle`。 */
    itemType: string;
    /** 附件的 MIME；非附件为空串。 */
    contentType: string;
    /** 磁盘文件名；MIME 不可靠时用它判扩展名（网页快照常给 `text/html`）。 */
    filename: string;
    /** 文件名或条目标题，只用于错误文案。 */
    title: string;
}
/**
 * 读一条「准备挂标注」的条目，回够校验用的几个字段。
 *
 * Zotero 只允许标注长在附件（PDF/EPUB）下面，把 key 递错成父条目时它那边报的是一句
 * 英文内部错误；与其让用户看见那种话，不如在这里挡住并说清该选哪一层。
 */
export declare function getAnnotationHost(key: string): Promise<AnnotationHostInfo>;
/** 探活 Zotero 本地 API，返回版本信息；不可达时 running=false。 */
export declare function probe(): Promise<ZoteroHealth['zotero']>;
/** 用 TCP 连接探活 Zotero 集成 MCP 端口（轻量、不建会话）。 */
export declare function probeMcp(): Promise<boolean>;
/** 集成 MCP 暴露的一个工具。 */
export interface McpToolInfo {
    name: string;
    description: string;
    /** 上游 JSON Schema，直接作为 dsh 工具的参数声明。 */
    parameters: unknown;
}
/** 集成 MCP 一次工具调用的结果。 */
export interface McpCallResult {
    content: unknown[];
    isError: boolean;
}
/** 拉取集成 MCP 的工具清单。 */
export declare function listMcpTools(): Promise<McpToolInfo[]>;
/** 调用一个集成 MCP 工具（原始名，非 `mcp__zotero__*` 公开名）。 */
export declare function callMcpTool(name: string, args: unknown, signal?: AbortSignal): Promise<McpCallResult>;
/**
 * 探测文库名。
 *
 * 用户文库取自条目 / 分类上的 `library.name`；群组文库没有这层元数据，直接问
 * `/api/groups/<id>`（本地端点只回群组识别信息，足够拿名字）。
 */
export declare function getLibraryName(): Promise<string>;
/** 当前用户可访问的群组文库（本地 API 只读）。 */
export declare function listGroups(): Promise<ZoteroGroup[]>;
/** 当前文库的已保存搜索（本地 API 只给元数据，执行另走 {@link listSavedSearchItems}）。 */
export declare function listSavedSearches(): Promise<ZoteroSavedSearch[]>;
/**
 * 执行一条已保存搜索。
 *
 * 条件由 Zotero 在本地求值（本地 API 独有的能力，Web API 只能读元数据）；
 * 结果集上仍支持 `q` / 标签 / 排序 / 分页，与面板其它列表口径一致。
 */
export declare function listSavedSearchItems(searchKey: string, options: ListItemsOptions): Promise<{
    total: number;
    items: ZoteroItemSummary[];
}>;
/** 全量分类（扁平，含 parentCollection 与 numItems）。 */
export declare function listCollections(strict?: boolean): Promise<ZoteroCollection[]>;
/**
 * 文库级标签列表。
 *
 * 本地 API 没有「按分类的标签」端点（`/tags` 上的 `collectionKey` / `q` 实测被忽略），
 * 所以计数是**全库**的；范围用量另走 {@link listTagUsage}。
 * 按名称去重（同名标签只可能来自分页重复），`meta.type` / `numItems` 缺失时
 * 分别按手动标签与 0 处理，避免 UI 出现 `NaN`。
 */
export declare function listTags(): Promise<ZoteroTags>;
export interface ListTagUsageOptions {
    /** 虚拟分类范围；缺省或 `library` 走真实分类/全库。 */
    scope?: ZoteroItemScope;
    /**
     * 真实分类 key 列表（可含子目录）；空/缺省 = 全库。
     * 分类本身不含子分类条目，子树集合由调用方展开后传进来。
     */
    collectionKeys?: readonly string[];
    /** 与条目列表同一个搜索词，标签可用性才跟列表口径一致。 */
    q?: string;
    /** 搜索口径；缺省按 Zotero 默认的标题 / 作者 / 年份。 */
    qmode?: ZoteroSearchMode;
}
/**
 * 当前范围（分类 / 虚拟分类 + 搜索词）内的标签用量。
 *
 * 只能扫条目现算：逐页取范围内的顶层条目，读每条的 `data.tags` 累加计数。
 * 传多个 `collectionKeys` 时分目录扫描，并按条目 key 去重——同一篇条目可能
 * 同时挂在父分类与子分类里，不能重复计数。超过 `USAGE_SCAN_MAX` 条的大范围
 * 按前若干页截断，超大目录可能漏掉靠后的标签（本地 API 没有按分类列标签的端点）。
 *
 * 回收站走 `/items/trash/top`：不带 `/top` 会把子附件也扫进来，与列表口径不一致。
 */
export declare function listTagUsage(options: ListTagUsageOptions): Promise<ZoteroTags>;
export interface ListItemsOptions {
    /** 虚拟分类范围；缺省或 `library` 走真实分类/全库。 */
    scope?: ZoteroItemScope;
    collectionKey?: string;
    q?: string;
    /** 搜索口径，与列表搜索框左侧的选择保持一致。 */
    qmode?: ZoteroSearchMode;
    /** 标签过滤：AND（默认）逐个 `tag=`，OR 合并成 `tag=A || B`。 */
    tags?: readonly string[];
    tagMode?: 'all' | 'any';
    /** 排序字段；缺省用 Zotero 的原始顺序。 */
    sort?: 'title';
    direction?: 'asc' | 'desc';
    limit: number;
    offset: number;
}
/** 顶层条目列表（按虚拟分类、真实分类、或全库，或关键字搜索）。 */
export declare function listItems(options: ListItemsOptions): Promise<{
    total: number;
    items: ZoteroItemSummary[];
}>;
/** 子条目（附件 / 笔记）。 */
export declare function getItemChildren(key: string): Promise<RawItem[]>;
/** 「最近阅读」列表的筛选 / 排序参数（口径与普通条目列表一致）。 */
export interface RecentItemsOptions {
    q?: string;
    /** 搜索口径；默认与 Zotero 一致。 */
    qmode?: ZoteroSearchMode;
    tags?: readonly string[];
    tagMode?: 'all' | 'any';
    sort?: 'title';
    direction?: 'asc' | 'desc';
    limit: number;
    offset: number;
}
/**
 * 「最近阅读」：把本插件的阅读进度记录解析成条目摘要。
 *
 * 记录按**附件** key 存，所以先按附件找到父条目（同一篇文献被多份附件读到过时
 * 只保留最近一次），再批量取父条目元数据。列表里的「最后阅读」用**本插件记录的
 * 时间**，而不是 Zotero 的 `lastRead`——两边各读各的，排序口径不该混。
 *
 * 找不到的 key（条目已在 Zotero 里删除）直接跳过，不留空壳行。
 */
export declare function listRecentItems(positions: readonly ZoteroReadPosition[], options: RecentItemsOptions): Promise<{
    total: number;
    items: ZoteroItemSummary[];
}>;
/**
 * 条目下所有 PDF 附件上的标注。
 *
 * 必须显式带 `itemType=annotation`：实测 `/children` 不带参数时不返回标注。
 * 失败降级为空数组——标注是详情的附加信息，不能拖垮整个条目。
 */
export declare function getItemAnnotations(key: string): Promise<RawAnnotation[]>;
/** 附件全文；仅附件条目可用。 */
export declare function getItemFulltext(attachmentKey: string): Promise<ZoteroFulltext | null>;
/**
 * 附件内容类型的规范形态：小写、去掉 `;` 之后的参数，缺失时按后缀兜底。
 *
 * 不规范化的后果是同一份 PDF 在有的库里能预览、有的库里被 415 挡掉——判断
 * 「能不能直接流出去」和「用哪个渲染器」都依赖这一个值。
 */
export declare function normalizeContentType(contentType: string, filename: string): string;
/**
 * 解析附件在磁盘上的真实路径。
 *
 * 路径只来自 Zotero 条目 JSON（`links.enclosure.href`，其次 `data.path`），
 * 客户端传来的任何路径都不接受。用 `stat` 而不是 `lstat`：把大文件放外置盘、
 * storage 里留软链是很常见的用法，`lstat` 会把这种附件当成「不是普通文件」拒掉。
 * 链接附件（`linkMode: linked_file`）同样走这里，不限制必须在 storage 下。
 */
export declare function getAttachmentFile(key: string): Promise<ZoteroAttachmentFile>;
/** 单条条目的 CSL HTML（`format=bib`）；失败返回 null。 */
export declare function getItemBib(key: string, style: string): Promise<string | null>;
/** 条目详情：元数据 + 附件 + 笔记 + 标注 + 首个可读附件全文 + CSL。 */
export declare function getItemDetail(key: string, style: string): Promise<ZoteroItemDetail>;
/**
 * Resolve the selected keys before rendering. Read top-level items and filter
 * their types directly: adding itemType filters can bring children into the results.
 * The final request must render the complete set together for CSL sorting/numbering.
 */
export declare function getBibliography(keys: readonly string[], style: BibliographyStyle): Promise<ZoteroBibliography>;
/**
 * 整目录参考文献列表。
 *
 * 实测 `/collections/<key>/items?format=bib` 返回空 body，因此改为
 * 「先取条目标题 key，再按 ≤50 一批走 `/items?itemKey=` 取 bib」。
 */
export declare function getCollectionBib(collectionKey: string, style: string): Promise<{
    bib: string;
    count: number;
}>;
/** Read only the requested record. Never substitute the first attachment or the abstract. */
export declare function readResearchItem(key: string): Promise<{
    key: string;
    parent: string;
    type: string | undefined;
    version: number;
    date: string;
    uri: string | undefined;
    title: string;
    abstract: string;
    note: string;
    annotation: RawAnnotation | null;
}>;
export declare function retrievalPages(options: {
    collectionKey?: string;
    savedSearch?: string;
    tags?: string[];
    tagMode?: 'any' | 'all';
    parent?: string;
    type?: 'annotation' | 'note';
}, signal: AbortSignal): Promise<{
    key: string;
    parent: string;
    type: string;
    title: string;
    date: string;
    mime: string | undefined;
    version: number;
    note: string;
    annotation: RawAnnotation | null;
}[]>;
export declare function checkRetrievalAccess(): Promise<void>;
/** Only the bibliographic record, without fetching attachments, notes or full text; fields stay flat like MCP details. */
export declare function readBibliographicData(key: string): Promise<{
    key: string;
    version: number;
    rev: number;
    itemType?: string;
    title?: string;
    abstractNote?: string;
    date?: string;
    publicationTitle?: string;
    ISSN?: string;
    journalAbbreviation?: string;
    extra?: string;
    url?: string;
    DOI?: string;
    creators?: RawCreator[];
    tags?: RawTag[];
    collections?: string[];
    contentType?: string;
    filename?: string;
    linkMode?: string;
    path?: string;
    note?: string;
    parentItem?: string | false;
    lastRead?: number;
    relations?: Record<string, string[] | string>;
    annotationType?: string;
    annotationText?: string;
    annotationComment?: string;
    annotationColor?: string;
    annotationPageLabel?: string;
    annotationSortIndex?: string;
    annotationPosition?: string;
    dateAdded?: string;
    dateModified?: string;
}>;
export {};
