/**
 * 划词翻译：Host 侧代理。
 *
 * 为什么要代理：面板跑在宿主 webview 里，直连微软翻译端点会被 CORS 挡掉
 * （对方不返回 `access-control-allow-origin`），而 Node 侧 fetch 没有这个限制。
 *
 * 两条通道，**互不回退**：
 * - `bing`：Edge 浏览器翻译用的网页端点，免密钥，国内直连可用，默认引擎。
 * - `deepseek`：宿主 `ctx.llm` 里当前账号的 Flash 模型，译文质量更好，但占账号额度。
 *   没装 provider / 模型缺失 / 调用失败一律把原因抛给界面标红，不偷偷换成 Bing ——
 *   静默换引擎会让译名口径悄悄变化，对要精确术语的场景比没有译文更坏。要换引擎
 *   由用户在浮层标题栏的下拉里自己选（那一下是显式的，且立刻重译）。
 *
 * 目标语言默认 `auto`：按选区语种自动判向，中文 → 英文、其它语种 → 中文简体，
 * 与 Zotero 翻译插件的「中英互译」一致；设置里选了具体语言则按它来。
 * 判向在 Host 做，两个引擎共用，且缓存 key 里存的是**判定后**的目标语言。
 *
 * 这里的 provider 只影响「这一次用谁」，最终用了谁要回给界面显示。
 */
import { type TranslateProvider } from '../zotero/config.js';
/** 请求体：文本必填，其余缺省时取设置里的默认值。 */
export interface TranslateInput {
    text: string;
    provider?: TranslateProvider;
    target?: string;
}
/** 结果里带上**实际**用到的引擎，界面据此显示「Bing / DeepSeek」。 */
export interface TranslateResult {
    text: string;
    provider: TranslateProvider;
    target: string;
}
/**
 * 宿主 `llm` 服务的最小结构接口。
 *
 * 完整类型在 `@deepseek-ai/dsh-llm` 里，但本插件不依赖该包（与 `WebServerLike`
 * 同法：只声明用到的成员再强转），避免为一次调用引入一个 peer 依赖。
 */
export interface LlmLike {
    listProviders(): readonly {
        id: string;
    }[];
    listModels(provider: string): Promise<readonly {
        id: string;
    }[]>;
    prepareCall(config: {
        provider: string;
        model: string;
        reasoningEffort?: unknown;
        maxTokens?: number;
    }, signal?: AbortSignal): Promise<{
        config: Record<string, unknown>;
        stream(options: Record<string, unknown>): AsyncIterable<{
            type: string;
            text?: string;
        }>;
    }>;
}
export interface TranslateDeps {
    /** 取宿主 llm 服务；取不到就报「模型通道不可用」，不退 Bing。 */
    getLlm(): unknown;
}
/**
 * 造一个翻译器：输入文本 + 可选覆盖，返回译文与实际引擎。
 *
 * 超出字符上限直接抛 `bad_request`（文案里带上限），不静默截断 —— 截断的译文
 * 比没有译文更容易误导人。
 */
export declare function createTranslator(deps: TranslateDeps): (input: TranslateInput, signal?: AbortSignal) => Promise<TranslateResult>;
