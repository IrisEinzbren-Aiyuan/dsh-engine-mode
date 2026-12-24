/**
 * Zotero 本地 API 的**写**通道（面板与模型侧改库的唯一路径）。
 *
 * 与只读的 `client.ts` 分家：读路径是纯 GET、成熟且量大；写路径的复杂度全在
 * 「鉴权状态 + 并发前置条件 + 错误语义」上，混在一起只会互相拖累。
 *
 * 下面三条来自本机 Zotero 10.0.7 源码（`xpcom/server/server_localAPI.js`）的事实
 * 决定了本模块的形状：
 *
 * 1. `POST /api/local/authorize` **每次必弹框**（没有「已记住就免弹」分支），且
 *    每分钟 5 次限流（超限 429 + `Retry-After`）。因此「一次授权、永久可用」靠的是
 *    **自己把 key 存住**（{@link key-store}）：授权成功即落盘，启动时静默复用，
 *    写操作里永远不主动申请授权。
 * 2. 只有「始终允许」的 key 可复用；「允许」的 key 被首个成功写请求消耗
 *    （`consumeLocalAPIKey`）。所以一次性 key **不落盘**，且一次用户操作尽量压进
 *    单个请求；**401 只提示不自动重试** —— 自动重新授权等于替用户点弹窗。
 * 3. 写请求必须带 `Zotero-Server-ID`（缺失 428、不匹配 412，正文含 "Server-ID"），
 *    更新/删除必须带版本（body 的 `version` 或 `If-Unmodified-Since-Version`，
 *    缺失 428）。版本对不上 → 412，语义是「Zotero 那边改过了」，与实例变更不同，
 *    因此只对 412/428 且正文提到 Server-ID 的响应换 ID 重试一次。
 */
/** 写通道支持的 HTTP 动词（本地 API 与 Web API 同构）。 */
export type WriteMethod = 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export interface WriteOptions {
    /** 请求体；对象或数组都行，一律 JSON 序列化。 */
    body?: unknown;
    /**
     * 并发前置条件的条目 / 库版本。
     *
     * 更新与删除必须给：Zotero 缺它就直接 428，绝不「盲写」。
     */
    version?: number;
    /** 额外请求头（如 `Zotero-Write-Token`）。 */
    headers?: Record<string, string>;
    timeoutMs?: number;
}
/** 一次写请求的结果。 */
export interface WriteResult<T> {
    status: number;
    /** 解析后的 JSON 正文；`204` 与无正文时为 `null`。 */
    data: T | null;
    /** 响应头 `Last-Modified-Version`（写完成后的**库**版本）；缺失为 `null`。 */
    version: number | null;
}
/** 写通道状态（进程内快照，不含 key 本体）。 */
export interface WriteChannelStatus {
    enabled: boolean;
    hasKey: boolean;
    remembered: boolean;
}
/** 当前写通道状态，供配置卡渲染状态徽标与按钮。 */
export declare function writeChannelStatus(): Promise<WriteChannelStatus>;
/**
 * 写操作的前置检查：开关打开 + 手上有 key，否则直接抛错不发请求。
 *
 * 放在 {@link requestWrite} 内部做唯一闸门，面板路由与模型工具因此同受约束。
 * 手上有 key 就不会再问用户要授权 —— 这是「一次授权永久可用」的落点。
 */
export declare function ensureWritable(): Promise<void>;
/**
 * 申请本地写权限（会弹 Zotero 对话框，等用户点按钮才返回）。
 *
 * 只在用户明确点击配置卡上的授权按钮时调用；写请求收到 401 时**不**自动调它。
 *
 * 用户选「始终允许」时**立刻落盘**，从此重启 dsh 也复用同一把 key —— 这正是
 * 「一次授权、永久使用」。选「允许」（一次性）则不落盘，用完即废。
 */
export declare function authorize(): Promise<{
    remembered: boolean;
}>;
/**
 * 向 Zotero 本地 API 发一次写请求。
 *
 * 走 {@link ensureWritable} 闸门：总开关未开或没有 key 时直接抛错，不产生任何请求。
 * Server ID 失配是唯一会被自动重试的情形（换 ID 再试一次，不会重复落库）。
 */
export declare function requestWrite<T = unknown>(method: WriteMethod, path: string, options?: WriteOptions): Promise<WriteResult<T>>;
/** 新建条目的回执。 */
export interface WrittenItem {
    key: string;
    /** Zotero 未回版本时为 `null`（调用方随后重取即可，别拿它当前置条件）。 */
    version: number | null;
}
/**
 * 一次请求里新建若干条目（笔记 / 标注）。
 *
 * 批量而非逐条：一次性授权（用户只点了「允许」）的 key 会被首个写请求消耗，
 * 把用户的这一次操作压进单个请求，才不会做一半就断。
 */
export declare function createItems(objects: Record<string, unknown>[]): Promise<WrittenItem[]>;
/**
 * 局部更新一个条目。
 *
 * 只用 PATCH：PUT 会把 `data` 里未提交的既有字段静默移除。
 * 响应是 `204` 无正文，因此不回条目版本；调用方写完重取详情即可。
 */
export declare function patchItem(key: string, patch: Record<string, unknown>, version: number): Promise<void>;
/**
 * 删除一个条目。
 *
 * 实测是**硬删**（不进回收站、无法撤销），调用方必须自己做二次确认，
 * 且失败时不得自动重试到底——412 意味着库里内容已变，硬删旧目标可能删错东西。
 */
export declare function deleteItem(key: string, version: number): Promise<void>;
