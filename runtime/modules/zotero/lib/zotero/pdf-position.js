function finite(value) {
    return typeof value === 'number' && Number.isFinite(value);
}
/** 只读取显示需要的几何数据；坏路径不能影响同条注释的其它有效路径。 */
export function parsePdfPosition(value) {
    if (typeof value !== 'string' || !value)
        return null;
    let parsed;
    try {
        parsed = JSON.parse(value);
    }
    catch {
        return null;
    }
    if (!parsed || typeof parsed !== 'object')
        return null;
    const data = parsed;
    const { pageIndex } = data;
    if (!finite(pageIndex) || !Number.isInteger(pageIndex) || pageIndex < 0)
        return null;
    const rects = Array.isArray(data.rects) ? data.rects.filter((rect) => Array.isArray(rect)
        && rect.length === 4 && rect.every(finite)) : [];
    const paths = Array.isArray(data.paths) ? data.paths.filter((path) => Array.isArray(path) && path.length >= 4
        && path.length % 2 === 0 && path.every(finite)) : [];
    if (!rects.length && !paths.length)
        return null;
    const position = { pageIndex, rects };
    if (paths.length)
        position.paths = paths;
    if (finite(data.width) && data.width > 0)
        position.width = data.width;
    if (finite(data.fontSize) && data.fontSize > 0)
        position.fontSize = data.fontSize;
    if (finite(data.rotation))
        position.rotation = data.rotation;
    return position;
}
