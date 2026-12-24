export const modes = { theme: '通用主题对照', single: '同条件对照', pair: '研究内配对' };
export function decision(r) {
    return (r.decision ?? {
        study: r.paper.key,
        rationale: '',
        excluded: '',
        checked: false,
        links: r.cells.map(() => null),
    });
}
export function comparableValue(c) {
    return [c.value, c.state, c.warning, c.proof, c.additionalProofs, c.reason || ''];
}
export function rowInputs(r) {
    return JSON.stringify([r.paper.key, r.subject, decision(r).study, r.cells.map(comparableValue)]);
}
// Do not infer a denominator, round an input or silently convert a bare number.
export function proportion(raw) {
    const value = raw.normalize('NFKC').trim();
    if (/\d\s+\d/.test(value))
        return;
    const compact = value.replace(/\s+/g, '');
    const counts = /^(\d+)\/(\d+)$/.exec(compact);
    const pct = /^(\d+(?:\.\d+)?)%\([nN]=(\d+)\)$/.exec(compact);
    if (!counts && !pct)
        return;
    const n = Number((counts ?? pct)[2]);
    const x = Number((counts ?? pct)[1]);
    if (!Number.isSafeInteger(n) || n <= 0 || x > (counts ? n : 100))
        return;
    return counts ? x / n : x / 100;
}
export const signed = (n) => (n > 0 ? '+' : '') + n;
export function assess(w, issues = new Map()) {
    const keys = new Map();
    const key = (r) => JSON.stringify([decision(r).study, r.subject.trim().normalize('NFKC').toLowerCase()]);
    for (const r of w.rows)
        if (!decision(r).excluded)
            keys.set(key(r), (keys.get(key(r)) ?? 0) + 1);
    return w.rows.map((r) => {
        const d = decision(r);
        const result = {
            id: r.id,
            study: d.study,
            issues: issues.get(r.id) ?? [],
            state: 'wait',
            reason: '',
        };
        if (d.excluded)
            return { ...result, state: 'out', reason: d.excluded };
        if (result.issues.length)
            return { ...result, reason: result.issues[0].reason };
        if (keys.get(key(r)) > 1)
            return { ...result, reason: '同研究同条件有多份结果，请选择报告或区分条件' };
        const index = r.cells.findIndex((c) => c.state !== 'confirmed' || !c.proof || c.warning);
        if (index >= 0) {
            const c = r.cells[index];
            const missing = c.state === 'missing';
            const reason = missing && r.paper.coverage === '摘要'
                ? '仅摘要，' + (c.reason || '当前材料未覆盖')
                : c.warning ||
                    (missing
                        ? c.reason || '缺失'
                        : c.state === 'personal'
                            ? '个人记录'
                            : c.state === 'rejected'
                                ? '已驳回'
                                : '待复核');
            return { ...result, reason: w.fields[index] + ' · ' + reason };
        }
        const pair = w.rule.mode === 'pair';
        const [a, b] = pair ? r.cells.map((c) => proportion(c.value)) : [];
        if (pair && (a === undefined || b === undefined))
            return { ...result, reason: '需填写有效的分子/分母或百分比（n=样本量）' };
        if (!d.checked)
            return { ...result, reason: '待核对比较条件' };
        return {
            ...result,
            state: 'ok',
            reason: d.rationale || '条件已核对',
            delta: pair ? Number(((b - a) * 100).toFixed(6)) : undefined,
        };
    });
}
export function describe(w, results, ids) {
    const rows = new Map(w.rows.map((r) => [r.id, r]));
    const checks = new Map(results.map((c) => [c.id, c]));
    if (!ids.length)
        return '没有已核实的可比结果，请先处理缺项或核对条件。';
    const lines = ids.map((id, i) => {
        const r = rows.get(id);
        const check = checks.get(id);
        const body = check.delta === undefined
            ? w.fields.map((f, j) => f + '：' + r.cells[j].value).join('，')
            : r.cells[0].value + ' → ' + r.cells[1].value + '，变化 ' + signed(check.delta) + ' 个百分点';
        return '[' + (i + 1) + '] ' + (r.paper.creators || r.paper.title) + ' · ' + r.subject + '　' + body;
    });
    const changes = ids.map((id) => checks.get(id).delta ?? 0);
    lines.push(new Set(ids.map((id) => checks.get(id).study)).size === 1
        ? '只有一项研究可用，不能外推。'
        : changes.some((x) => x > 0) && changes.some((x) => x < 0)
            ? '各组变化方向不同，请结合各自条件解释。'
            : w.rule.mode === 'pair'
                ? '仅列出配对的百分点差，不推断总体趋势或因果关系。'
                : '仅并排列出所选结果的字段原值，不判定异同、不推断趋势或因果关系。');
    return lines.join('\n');
}
