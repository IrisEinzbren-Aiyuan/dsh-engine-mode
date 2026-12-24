/**
 * Zotero 本地 API key 的**落盘**（「授权一次、永久可用」的那半条命）。
 *
 * `POST /api/local/authorize` 每次调用都必弹框（Zotero 内部没有「按应用名免弹」
 * 分支），所以「不再重复授权」只能靠**自己把 key 存住**。Zotero 把「始终允许」
 * 的 key 写在 profile 目录的 `localAPIKeys.json` 里，长期有效、可无限复用；本插件
 * 复制一份到 dsh 自己的数据目录，这样：
 *
 * 1. 重启 dsh / 重启 Zotero 都不用再点授权；
 * 2. 用户早先点过的「始终允许」能直接**导入**过来（升级后零点击）；
 * 3. 用户以后在 Zotero 里撤销授权 → 写请求 401 → 删掉本地副本，回到未授权态。
 *
 * 安全边界：key 等于「可写整个文库」的凭证。本文件只由 Host 进程读写，权限压到
 * `0600`（目录 `0700`），不经 HTTP 暴露、不进配置表单、不回显给模型。
 */
/** 读本地副本；没有、坏了、形状不对都当「没有」。 */
export declare function loadStoredKey(): Promise<string | null>;
/** 存本地副本（best-effort：存不下来不影响本次授权本身）。 */
export declare function storeKey(key: string): Promise<void>;
/** 删本地副本（key 失效或用户撤销授权时调用）。 */
export declare function forgetKey(): Promise<void>;
/**
 * 找一条 Zotero 已经发给**本插件**（按 appName 认）的「始终允许」key。
 *
 * 用于升级后首次启动：用户之前点过「始终允许」，key 一直躺在 Zotero 的密钥库里，
 * 不需要再弹一次框。找不到就返回 `null`（再点一次授权即可）。
 */
export declare function readZoteroRememberedKey(appName: string): Promise<string | null>;
