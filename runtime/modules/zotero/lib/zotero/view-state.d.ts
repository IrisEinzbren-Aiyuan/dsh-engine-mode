/**
 * 本插件的「视图状态」——**一个文件管三件事**：
 *
 * - `positions`：每篇读到第几页（按附件 key）——左侧栏「最近阅读」也靠它排序；
 * - `sections`：信息浮层六块的开合（全局一份，换哪篇都一样）；
 * - `boxes`：目录 / 信息浮层被拖到哪、拉多大（按条目 key 各一份）。
 *
 * 文件：`<dsh 数据目录>/storages/dsh-plugin-zotero/view-state.json`。
 * 早先这份数据叫 `read-positions.json`，只装阅读进度；功能变多之后换了个贴合
 * 实际内容的文件名，**老文件会在首次读到时就地迁移过来并删除**（内容先落新文件
 * 再删旧文件，中途失败最多留一份旧的，不会丢数据）。
 *
 * 为什么阅读进度不去读 Zotero 那份：
 *
 * 1. 它的位置分散在 `<dataDir>/storage/<key>/.zotero-reader-state`，而 `dataDir`
 *    可能是 macOS / Windows 的默认位置，也可能是用户在 Zotero 里改过的任意目录，
 *    插件没有可靠办法拿到（Zotero 本地 API 不报告这个路径）。读不到就是永久失效。
 * 2. 更重要的是语义不对：用户完全可能在面板里读、在 Zotero 里读，两边的进度本就
 *    是两回事。把 Zotero 的页码搬过来，反而会在「我明明在这读到 20 页」时跳回
 *    Zotero 记的第 3 页。
 *
 * 页号一律 **0 基**（与 Zotero 的 `pageIndex` 同约定，便于将来导出），
 * 进位到界面的 1 基换算只在 Client 的 `useReadPosition` 里做。
 */
import type { ZoteroInfoTab, ZoteroPanelKind, ZoteroPanelPos, ZoteroPanelSize, ZoteroReadPosition, ZoteroViewState } from './types.js';
/** 「最近阅读」最多列出多少篇（按 `updatedAt` 倒序取头部）。 */
export declare const RECENT_LIMIT = 50;
/** 某个附件上次读到第几页（0 基）；没记过则 `null`。 */
export declare function loadPosition(key: string): Promise<ZoteroReadPosition | null>;
/**
 * 「最近阅读」：按最后记录时间倒序取前 `limit` 篇。
 *
 * 只回附件 key 与时间；条目摘要（标题 / 作者 / 年份）由调用方再去 Zotero 换，
 * 这样删掉的条目不会在列表里留下空壳，元数据也始终是库里的最新值。
 */
export declare function listRecent(limit?: number): Promise<ZoteroReadPosition[]>;
/** 记下「这个附件读到第几页」（0 基）。 */
export declare function savePosition(key: string, pageIndex: number): Promise<ZoteroReadPosition>;
/** 一次写入的浮层几何：只传这次真的动过的那一项。 */
export interface PanelBoxPatch {
    itemKey: string;
    kind: ZoteroPanelKind;
    pos?: ZoteroPanelPos;
    size?: ZoteroPanelSize;
}
/** 视图状态写请求：`sections` 整表替换，`boxes` 逐条合并。 */
export interface ViewStatePatch {
    infoTab?: ZoteroInfoTab;
    sections?: Record<string, boolean>;
    boxes?: PanelBoxPatch[];
}
/** 信息浮层开合 + 每个条目的浮层几何。 */
export declare function loadViewState(): Promise<ZoteroViewState>;
/**
 * 落盘一次视图状态改动。
 *
 * `sections` 是整表替换（条目少、语义就是「当前这份开合」）；`boxes` 按
 * `itemKey + kind` 合并，没传 `pos` / `size` 的那一项保持原样 —— 只拖了位置
 * 的条目不该因为这次写入多出一个写死的高度。
 */
export declare function saveViewState(patch: ViewStatePatch): Promise<{
    saved: boolean;
}>;
