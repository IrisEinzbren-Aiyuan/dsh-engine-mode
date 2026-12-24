/**
 * 按 Zotero Style「期刊标签」列的有效配置生成胶囊。
 *
 * 用户拍板改成「Zotero 显示什么，我们就显示什么」：有效配置 = 本机 profile
 * `prefs.js` 的 `user_pref` 覆盖 + Style 插件包自带 `prefs.js` 的默认值。这里
 * 只读 Fields / Map / source / gardenFields 四项，不读密钥、不改第三方文件。
 *
 * 渲染口径与 Style 一致：按 Fields 顺序取非空值 → 字段自己的显示名 → 显示名和
 * 值分别过 Map → 同一枚内去重 → 拼成一枚胶囊。Map 只改名，不增加字段。
 */
import type { JournalRank, JournalTagEntry } from './types.js';
/** Style 插件包 prefs.js 里的默认值（本机 11-27 实测，用户未改过时即此值）。 */
export declare const DEFAULT_PUBLICATION_TAGS: {
    readonly source: "easyscholar";
    readonly fields: "sciif, sci, utd24, ajg, sciBase, ssci, pku, 复合影响因子";
    readonly gardenFields: "IF, JCI, JCR, 中科院 2025, CiteScore, 5YIF, 新锐";
    readonly map: "北大中文核心=北核, SCIIF=IF, SCIIF(5)=IF(5), SCI基础版=中科院";
};
export interface PublicationTagsPrefs {
    source: string;
    fields: string[];
    map: Array<[string | RegExp, string]>;
}
/** 从 prefs.js 文本解析出期刊标签列配置；缺项一律用默认值。 */
export declare function parsePublicationTagsPrefs(text: string): PublicationTagsPrefs;
/** 供测试在改过 prefs.js 后强制重读。 */
export declare function clearPublicationTagsPrefsCache(): void;
/** 读本机有效的 Style 标签列配置；profile 找不到时给默认值。 */
export declare function readPublicationTagsPrefs(): Promise<PublicationTagsPrefs>;
/** 从一份 Style rank 生成与 Zotero 列同口径的胶囊（顺序、改名、值都一致）。 */
export declare function publicationTagEntries(raw: unknown, prefs: PublicationTagsPrefs): JournalTagEntry[];
/** API / 本地缓存的结构化结果没有原始 rank，按同一组键反推一份。 */
export declare function journalRankToRaw(rank: JournalRank): Record<string, string>;
