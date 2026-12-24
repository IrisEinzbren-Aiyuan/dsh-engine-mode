/**
 * Zotero Style 结果里已知字段的并集。
 *
 * 现在只用于判断 `zoterostyle.json` 的结构有没有整体变化（避免字段名改版后
 * 静默变成「查不到」）。显示范围与短标签已改由 `publicationTags.ts` 按用户的
 * Fields / Map 配置决定，这里不再承担展示白名单。
 */
export interface StyleExtraTag {
    /** Style 缓存里的原始字段名，便于排查。 */
    field: string;
    /** 我们自己的短标签，不读用户的 Map 配置。 */
    label: string;
    /** 展示值；布尔型收录标记为空串。 */
    value: string;
}
/** Style 已知字段并集，供 journal-tags 判断文件结构是否整体变化。 */
export declare const KNOWN_STYLE_FIELDS: ReadonlySet<string>;
/**
 * 从 Style 的 `rank` 里取核心六枚之外的全部标签。
 *
 * 空值跳过；未知字段忽略（宁可漏，也不把备注当档次）；不做模糊匹配。
 */
export declare function styleExtraTags(raw: unknown): StyleExtraTag[];
