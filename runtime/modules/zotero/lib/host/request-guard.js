// dsh-engine-mode · Zotero Host 请求信任栅栏与错误码映射
// 从 host/router.js 抽取的纯逻辑（无外部依赖，便于单元测试）。
// router.js 重新导入这些符号，并 re-export isTrusted（snapshot.js / static.js 仍从 router 引用）。

export function isLoopbackHost(hostHeader) {
    if (!hostHeader)
        return false;
    const host = hostHeader.replace(/:\d+$/u, '').toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1';
}

export function isTrusted(req) {
    const site = req.headers['sec-fetch-site'];
    if (typeof site === 'string' && site.toLowerCase() === 'cross-site')
        return false;
    return isLoopbackHost(req.headers.host);
}

/**
 * 会改动 Zotero 数据、或会触发 Zotero 弹窗的 action。
 * 光靠回环 + `sec-fetch-site` 挡不住「本机上别的网页/内嵌视图诱导的表单式请求」；
 * 这批 action 额外要求写意图头（见 router 的 hasWriteIntent）。
 */
export const WRITE_ACTIONS = new Set([
    'open-in-zotero',
    'open-settings',
    'open-url',
    'authorize',
    'note-create',
    'note-update',
    'note-delete',
    'item-tag',
    'item-collection',
    'annotation-patch',
    'annotation-delete',
    'annotation-create',
    'read-position-save',
    'view-state-save',
    'research-work',
    'research-evidence',
    'review-evidence-save',
    'translate',
    'journal-rank',
    'journal-tags',
]);

/** 错误码 → 对外 HTTP 状态（与旧行为一致；写通道新码按 Zotero 语义透传）。 */
export const STATUS_BY_CODE = {
    zotero_unreachable: 502,
    zotero_disabled: 502,
    zotero_not_found: 404,
    bad_request: 400,
    internal_error: 500,
    zotero_need_auth: 401,
    zotero_denied: 403,
    zotero_stale: 412,
    zotero_conflict: 409,
    zotero_rate_limited: 429,
    translate_failed: 502,
    translate_unavailable: 503,
};
