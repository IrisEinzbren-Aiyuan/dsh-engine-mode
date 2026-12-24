/**
 * Host 侧 HTTP 路由：`/dsh-zotero/api/<action>`。
 *
 * 统一信封 `{ok:true,data}` / `{ok:false,error:{code,message}}`（设计方案 §6）。
 * 信任栅栏：拒绝 `sec-fetch-site: cross-site`，且 Host 头必须是回环地址
 * （防御 DNS rebinding）。读端点无需会话 cookie。
 *
 * 写端点（{@link WRITE_ACTIONS}）在此之上再加两道：必须带自定义头
 * `x-dsh-zotero-write` 且 `content-type: application/json`。跨源要凑出这两样就成了
 * 非简单请求，必须先过 CORS 预检 —— 而我们从不回应预检，于是任何网页都驱动不了
 * 本插件的写入与删除。
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import * as zotero from '../zotero/client.js';
import type { TranslateInput, TranslateResult } from './translate.js';
import type { JournalRankInput, JournalRankOutcome } from './easyscholar.js';
import type { JournalTagsInput, JournalTagsOutcome } from './journal-tags.js';
/** dsh `webServer` 的最小结构接口（类型不在已安装的 dsh 包里）。 */
export interface WebServerLike {
    register(options: {
        kind: 'exact' | 'prefix';
        path: string;
        handler: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>;
    }): () => void;
}
export interface HandlerDeps {
    researchTools?: () => boolean;
    getLlm?: () => unknown;
    defaultModel?: () => {
        provider: string;
        model: string;
    } | undefined;
    /**
     * 读取工具清单时顺带重建注册（卡片打开/保存后调用），返回同一份清单。
     * 缺省时只读清单、不动注册。
     */
    syncTools?: () => Promise<zotero.McpToolInfo[]>;
    /** 划词翻译：由入口注入（要拿宿主 llm 服务），缺省时该端点返回不可用。 */
    translate?: (input: TranslateInput, signal?: AbortSignal) => Promise<TranslateResult>;
    /**
     * easyScholar 期刊等级查询：由入口注入。缺省时该端点返回不可用。
     *
     * 之所以不在这里直接实现，是因为它要读配置里的 SecretKey 并做限速缓存 ——
     * 状态属于创建它的那个实例，不该散在路由层。
     */
    journalRank?: (input: JournalRankInput) => Promise<JournalRankOutcome>;
    /** 期刊标签归一查询：Style → 本地缓存 → easyScholar，由入口注入。 */
    journalTags?: (input: JournalTagsInput) => Promise<JournalTagsOutcome>;
}
export declare function isTrusted(req: IncomingMessage): boolean;
/** Zotero key：8 位，字母表排除了易混淆的 0 / 1 / O。 */
export declare const KEY_PATTERN: RegExp;
/** 取一个合法的 Zotero key。 */
export declare function requireKey(record: Record<string, unknown>, field: string): string;
/** 构造挂在 `webServer` 上的前缀路由处理器。 */
export declare function createHandler(deps?: HandlerDeps): (req: IncomingMessage, res: ServerResponse) => Promise<void>;
