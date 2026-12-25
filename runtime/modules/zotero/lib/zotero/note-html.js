// dsh-engine-mode · Zotero 笔记 HTML 清洗（从 client.js 抽取的纯函数模块）
// 仅做字符串处理，无外部依赖，便于单独测试与复用。

// ---- 笔记正文清洗 ------------------------------------------------------------
/**
 * 笔记正文清洗。
 *
 * Zotero 的笔记 HTML 里塞了大量冗余标记，必须处理后再交给前端渲染：
 * - `data-citation-items`：整份被引条目的 JSON（URL 编码），单条笔记能占几 KB；
 * - `data-pid` / `data-first-child` 等 ProseMirror 内部标记；
 * - `data-original-token` / `data-rawwidth` 等图片内部属性。
 *
 * 同时去掉脚本类标签与事件属性，避免正文里的原始 HTML 被直接注入 DOM。
 * 图片的 `src` 保留（外链图），并去掉 `data-original-token` 等冗余属性。
 */
const NOTE_BLOCKED_TAGS = /<(script|style|noscript|iframe|object|embed)\b[\s\S]*?<\/\1\s*>/giu;
/** 无闭合标签的阻塞元素（base / link / meta 等）。 */
const NOTE_BLOCKED_VOID = /<\/?(?:base|link|meta)\b[^>]*>/giu;
const NOTE_EVENT_ATTR = /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/giu;
const NOTE_DATA_ATTR = /\s+data-[a-z-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/giu;
const NOTE_JS_URL = /\s+(?:href|src)\s*=\s*(?:"javascript:[^"]*"|'javascript:[^']*'|javascript:[^\s>]+)/giu;
/** 笔记正文最大字节数，超出截断。 */
const NOTE_MAX_BYTES = 200 * 1024;
/** HTML 实体解码表（用字符码拼装，避免源码里直接写实体被二次解码）。 */
const NAMED_ENTITIES = {
    nbsp: ' ',
    amp: String.fromCharCode(38),
    lt: String.fromCharCode(60),
    gt: String.fromCharCode(62),
    quot: String.fromCharCode(34),
    apos: String.fromCharCode(39),
};
/** 解码 HTML 实体（命名实体 + 数字实体）。 */
function decodeEntities(text) {
    return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/giu, (match, body) => {
        if (body.startsWith('#x') || body.startsWith('#X')) {
            const code = Number.parseInt(body.slice(2), 16);
            return Number.isFinite(code) ? String.fromCodePoint(code) : match;
        }
        if (body.startsWith('#')) {
            const code = Number.parseInt(body.slice(1), 10);
            return Number.isFinite(code) ? String.fromCodePoint(code) : match;
        }
        return NAMED_ENTITIES[body.toLowerCase()] ?? match;
    });
}
/** 去标签后取纯文本（用于笔记标题摘要）。 */
export function toPlainText(html) {
    return decodeEntities(html
        .replace(/<[^>]*>/gu, ' ')
        .replace(/&nbsp;/giu, ' '))
        .replace(/\s+/gu, ' ')
        .trim();
}
/** 清洗笔记正文 HTML。 */
export function sanitizeNoteHtml(html) {
    return html
        .replace(NOTE_BLOCKED_TAGS, '')
        .replace(NOTE_BLOCKED_VOID, '')
        .replace(NOTE_EVENT_ATTR, '')
        .replace(NOTE_JS_URL, '')
        .replace(NOTE_DATA_ATTR, '')
        // 笔记里的图是外链图，限宽避免撑破右栏。
        .replace(/<img\b([^>]*)>/giu, (match, attrs) => attrs.includes('style=') ? match : `<img${attrs} style="max-width:100%;height:auto">`)
        .trim();
}

export { NOTE_MAX_BYTES };
