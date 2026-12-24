export const states = {
    confirmed: '已确认',
    pending: '待复核',
    missing: '缺失',
    personal: '个人记录',
    rejected: '已驳回',
};
/** 界面显示用状态：只有待复核的数值冲突才显示「数值待核」，其余显示真实复核状态。 */
export function stateLabel(c) {
    return c.state === 'pending' && c.warning ? '数值待核' : states[c.state];
}
export const defaultFields = [
    '研究问题',
    '研究对象或材料',
    '方法或论证过程',
    '主要发现',
    '贡献与局限',
    '对我的研究有什么帮助',
    '待核事项',
];
export const generalTemplate = {
    id: 'builtin:general', name: '通用精读模板',
    columns: defaultFields.join('\n'),
    instruction: '概括作者提出的问题、采用的方法或论证过程，以及得出的结论。说明结论的依据和适用范围，原文未说明的内容留空。',
};
export const cardTemplateName = '沿用精读卡片';
export const customTemplate = { name: '自定义模板', columns: '', instruction: '' };
export const builtins = [
    generalTemplate,
    {
        id: 'builtin:concepts', name: '核心概念梳理',
        columns: '核心概念\n原文定义\n使用语境\n相关概念\n概念间的联系与区别\n文中示例',
        instruction: '按概念分别整理，说明作者如何定义和使用每个概念。用文中的例子解释概念之间的联系与区别，不补充文外定义。',
    },
    {
        id: 'builtin:methods', name: '研究方法分析',
        columns: '研究目标\n采用的方法\n选择理由\n材料或数据来源\n关键步骤\n结果验证方式\n适用条件与局限',
        instruction: '说明作者为何选择该方法、如何使用材料或数据、怎样验证结果。按原文顺序梳理关键步骤，保留影响方法适用性的条件。',
    },
    {
        id: 'builtin:arguments', name: '观点与证据对照',
        columns: '核心观点\n支持证据\n证据来源\n论证过程\n不同观点或反例\n作者的回应\n结论适用范围',
        instruction: '逐一对应观点和证据，说明证据如何支持观点。区分作者自己的判断与引用的他人观点，保留原文中的限定条件和不确定性。',
    },
    customTemplate,
];
export function emptyCell(reason = '尚未提取') {
    return { value: '', state: 'missing', reason };
}
export function replaceValue(old, next) {
    const { history = [], ...snapshot } = old;
    return { ...next, history: [snapshot, ...history].slice(0, 30) };
}
export function distinctPapers(w) {
    return [...new Map(w.rows.map((r) => [r.paper.key, r.paper])).values()];
}
export function summaries(w) {
    const cells = w.rows.flatMap((r) => r.cells);
    return {
        total: cells.length,
        confirmed: cells.filter((c) => c.state === 'confirmed').length,
        missing: cells.filter((c) => c.state === 'missing').length,
        issues: cells.filter((c) => c.state === 'pending' && c.warning).length,
    };
}
// The primary proof remains readable in pre-existing snapshots.
export function proofsOf(c) {
    return c.proof ? [c.proof, ...(c.additionalProofs ?? [])] : [];
}
export function quotesOf(c) {
    return proofsOf(c)
        .map((q) => q.quote)
        .join('\n');
}
export function numericWarning(value, quote) {
    const numbers = (text) => text
        .normalize('NFKC')
        .replace(/\s+%/g, '%')
        .match(/\d+(?:\.\d+)?%?/g) ?? [];
    const actual = new Set(numbers(quote));
    const missing = [...new Set(numbers(value).filter((v) => !actual.has(v)))];
    if (!missing.length)
        return;
    return '摘录中未找到 ' + missing.slice(0, 6).join('、') + (missing.length > 6 ? ' 等数值' : '');
}
export function canReuse(c) {
    return (c.state === 'confirmed' || (c.state === 'pending' && !c.reason)) && !!c.proof && !c.warning;
}
/** Zotero titles may contain inline rich text. Research views and exports use plain text. */
export function paperTitle(title) {
    return title.replace(/<\/?(?:i|b|em|strong|sub|sup|span|small|sc)\b[^>]*>/gi, '').trim();
}
// Batch lookups keep all candidates so duplicate papers never overwrite one another.
export function cardsByPaper(entries) {
    const result = new Map();
    for (const entry of entries) {
        if (entry.kind !== 'card' || entry.archived)
            continue;
        const key = entry.papers[0].key;
        const group = result.get(key) ?? [];
        group.push(entry);
        result.set(key, group);
    }
    return result;
}
// Multiple matches must not implicitly select the most recently opened card.
export function cardFor(entries, paper, selection) {
    const matches = entries.filter(c => c.kind === 'card' && !c.archived && c.papers[0]?.key === paper &&
        (!selection?.id || c.id === selection.id) &&
        (!selection?.templateId || c.template?.id === selection.templateId));
    return matches.length === 1 ? matches[0] : undefined;
}
