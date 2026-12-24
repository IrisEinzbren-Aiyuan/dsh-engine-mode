/**
 * 期刊标签的「读结果 + 本地缓存」层。
 *
 * 复用边界：读 Style 算好的 `zoterostyle.json`，并按用户明确授权读取它的
 * PublicationTags 列配置（Fields / Map / source）来复刻显示范围；仍然不读密钥、
 * 不改它的文件、不复刻第二个设置页。显示口径的实现见 `publicationTags.ts`。
 *
 * 查询优先级（详见 `host/journal-tags.ts`）：
 *   ① Style 的 `zoterostyle.json`（用户装了并且查过这本刊）
 *   ② 本插件的 `journal-ranks.json`（我们自己的 API 补过的结果）
 *   ③ easyScholar API（由 Host 归一层发起，结果写回②）
 *
 * 本模块**不发网络请求**：列表摘要构造时会同步消费①②，一屏几十行不能打接口。
 */
import type { JournalRank, JournalTags } from './types.js';
export declare function styleRankToJournalRank(raw: unknown): JournalRank | null;
/**
 * 归一成可展示标签。缺项留空，由界面跳过那一枚胶囊；旧缓存条目没有新字段时
 * 用 `?? ''` 兜底，不能让 `undefined` 混进 `hasTags` 被当成命中。
 */
export declare function rankToTags(rank: JournalRank, source: JournalTags['source']): JournalTags;
/** 查 Style 结果；关掉开关、没装插件、没查过这本刊都返回 `null`。 */
export declare function lookupStyleTags(name: string): Promise<JournalTags | null>;
/** 读缓存里的 API 结果（已过 TTL 的按未命中；过期项不主动删，写时统一淘汰）。 */
export declare function lookupCachedTags(name: string): Promise<JournalTags | null>;
/** API 查到结果后写回本地缓存，供列表与下次打开直接复用。 */
export declare function rememberRank(name: string, rank: JournalRank): Promise<void>;
/**
 * 列表摘要用：只从①②取，绝不在构造一屏条目时打接口。
 *
 * 每次调用都读一次内存缓存 Promise（首次会读盘），之后是纯内存查找。
 */
export declare function tagsForSummary(name: string): Promise<JournalTags | null>;
