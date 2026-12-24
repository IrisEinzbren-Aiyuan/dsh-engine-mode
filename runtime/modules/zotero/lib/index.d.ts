/**
 * dsh-plugin-zotero —— 插件入口（Host 半）。
 *
 * 做三件事：
 * 1. 把 Zotero 本地 API 包装成只读 HTTP 端点，挂在 DSH 自己的 web server 上
 *    （`/dsh-zotero/api/*`）。
 * 2. 由插件注册稳定的业务工具，集成 MCP 仅作为内部能力来源。
 * 3. 导出 Schemastery `Config`（逐字段 `.volatile()`），让 dsh「插件」页能
 *    渲染本插件的配置表单；保存后无需重启即生效。
 *
 * `webServer` / `tools` 的类型不在已安装的 dsh 包里，因此自定义最小结构接口并
 * 强转（与社区插件 dshmarket 同法）。
 */
import type { Context } from '@deepseek-ai/cordis';
import Schema from '@deepseek-ai/schemastery';
export declare const name = "dsh-plugin-zotero";
/**
 * 插件配置 schema（逐字段 volatile）。
 *
 * volatile 是 dsh 配置表单的硬前提：无 volatile 字段的条目不会出现在
 * `settings.describe` 里，也无法写入。字段用 `.volatile()` 后，保存只提交
 * 新值并唤醒引用，条目本身不重挂 —— 因此改配置无需重启 dsh。
 *
 * 注意：不要写成 `Schema<Config>` 显式注解，那会把模式固化成 `plain`，
 * 擦掉 volatile 的 `.get()` 读取面。这里交给 TS 推导，`apply` 用
 * `Schemastery.TypeT<typeof Config>` 取「含 volatile 引用」的输出类型。
 */
export declare const Config: Schema<Schemastery.ObjectS<NoInfer<{
    zoteroBaseUrl: Schema<string, string, "volatile-defined">;
    mcpUrl: Schema<string, string, "volatile-defined">;
    requestTimeoutMs: Schema<number, number, "volatile-defined">;
    mcpProbeTimeoutMs: Schema<number, number, "volatile-defined">;
    /** 键名保留旧名，语义已改为「字符」：改名会让用户已保存的值静默回落默认。 */
    fulltextMaxBytes: Schema<number, number, "volatile-defined">;
    defaultLimit: Schema<number, number, "volatile-defined">;
    /** 被关掉的集成 MCP 工具原始名；模型侧据此过滤注册。 */
    disabledMcpTools: Schema<NoInfer<string[]>, NoInfer<string[]>, "volatile-defined">;
    /**
     * 写入总开关（默认关）。
     *
     * 只影响写路径（面板的标注/笔记编辑 + 模型侧写工具），读能力不受影响。
     * 关掉即彻底回滚到「严格只读」，这也是出问题时的止血手段。
     */
    researchAccess: Schema<string, string, "volatile-defined">;
    writeEnabled: Schema<boolean, boolean, "volatile-defined">;
    /** 划词翻译引擎：bing = 免密钥直连，deepseek = 当前账号模型。 */
    translateProvider: Schema<string, string, "volatile-defined">;
    /** 翻译目标语言（默认 `auto`：按原文语种中英互译，也可手动锁定具体语言）。 */
    translateTarget: Schema<string, string, "volatile-defined">;
    /**
     * easyScholar 开放接口密钥（空 = 未配置，面板不发请求只给跳转入口）。
     *
     * 明文存在本地 DSH 配置里：这是用户自己的第三方密钥，需要在设置页可见可改。
     */
    easyScholarKey: Schema<string, string, "volatile-defined">;
    /** 期刊标签优先复用 Zotero Style 算好的结果；没装或没查过时走本插件缓存 / API。 */
    styleJournalTags: Schema<boolean, boolean, "volatile-defined">;
}>>, Schemastery.ObjectT<NoInfer<{
    zoteroBaseUrl: Schema<string, string, "volatile-defined">;
    mcpUrl: Schema<string, string, "volatile-defined">;
    requestTimeoutMs: Schema<number, number, "volatile-defined">;
    mcpProbeTimeoutMs: Schema<number, number, "volatile-defined">;
    /** 键名保留旧名，语义已改为「字符」：改名会让用户已保存的值静默回落默认。 */
    fulltextMaxBytes: Schema<number, number, "volatile-defined">;
    defaultLimit: Schema<number, number, "volatile-defined">;
    /** 被关掉的集成 MCP 工具原始名；模型侧据此过滤注册。 */
    disabledMcpTools: Schema<NoInfer<string[]>, NoInfer<string[]>, "volatile-defined">;
    /**
     * 写入总开关（默认关）。
     *
     * 只影响写路径（面板的标注/笔记编辑 + 模型侧写工具），读能力不受影响。
     * 关掉即彻底回滚到「严格只读」，这也是出问题时的止血手段。
     */
    researchAccess: Schema<string, string, "volatile-defined">;
    writeEnabled: Schema<boolean, boolean, "volatile-defined">;
    /** 划词翻译引擎：bing = 免密钥直连，deepseek = 当前账号模型。 */
    translateProvider: Schema<string, string, "volatile-defined">;
    /** 翻译目标语言（默认 `auto`：按原文语种中英互译，也可手动锁定具体语言）。 */
    translateTarget: Schema<string, string, "volatile-defined">;
    /**
     * easyScholar 开放接口密钥（空 = 未配置，面板不发请求只给跳转入口）。
     *
     * 明文存在本地 DSH 配置里：这是用户自己的第三方密钥，需要在设置页可见可改。
     */
    easyScholarKey: Schema<string, string, "volatile-defined">;
    /** 期刊标签优先复用 Zotero Style 算好的结果；没装或没查过时走本插件缓存 / API。 */
    styleJournalTags: Schema<boolean, boolean, "volatile-defined">;
}>>, "plain">;
export declare function apply(ctx: Context, config: Schemastery.TypeT<typeof Config>): void;
