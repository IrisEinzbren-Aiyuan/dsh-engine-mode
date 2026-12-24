/**
 * easyScholar 期刊等级查询：Host 侧代理。
 *
 * 为什么走 Host 而不是渲染层：
 * - 面板跑在宿主 webview 里，直连第三方接口会被 CORS 挡住；
 * - SecretKey 不能落到渲染层，只能留在 Host。
 *
 * 接口是 easyScholar 的**官方开放接口**（`/open/getPublicationRank`），免登录、
 * 不与会员服务绑定、靠用户自己的 SecretKey 识别身份。它返回的是第三方转抄的
 * 期刊等级数据，权威性有限 —— 插件**不写回 Zotero**：写回会污染用户文库并让
 * 插件替数据错误负责。查询结果只落在本插件自己的缓存文件里（24h TTL），
 * 供条目列表直接复用，列表不会为此打接口。
 *
 * 文档明确要求「每秒最多 2 次请求」，这里用一个全局时间槽做节流，并对同一刊名
 * 做内存缓存（跨文献复用，切来切去不会反复打接口）。
 */
import type { JournalRank, JournalRankOutcome } from '../zotero/types.js';
export type { JournalRank, JournalRankOutcome };
export interface JournalRankInput {
    publicationName: string;
}
/**
 * 创建查询器。返回值即 Host 的 `journalRank` 依赖，按刊名查询期刊等级。
 */
export declare function createJournalRanker(): (input: JournalRankInput) => Promise<JournalRankOutcome>;
