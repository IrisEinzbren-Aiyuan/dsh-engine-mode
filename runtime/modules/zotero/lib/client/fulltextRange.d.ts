/**
 * 全文范围的表达式与「范围 → 正文字符切片」定位。
 *
 * 引用提交时按范围表达式，从当前附件的索引正文切出用户确认的片段：
 *
 * - `all`：整篇；
 * - `c:<start>:<end>`：字符区间（start / end 为字符下标，非字节）；
 * - `h:<起标题>:<止标题>`：两个 Markdown 标题之间（正文无 `#` 时降级整篇）；
 * - `o:<start>:<end>`：文档标题锚点的字符偏移（快照/笔记/纯文本，由渲染器上报）；
 * - `m:<start>-<end>,…`：多个不相邻的选区；
 * - `p:<起页>:<止页>:<总页>:<标题列表>`：旧版本的 PDF 书签估算，供已保存的草稿使用。
 *
 * 定位原则：能精确定位就精确（`c:` / `o:` 直取，`h:` / `p:` 标题匹配），
 * 匹配不到才按页码比例估算（`p:`）或降级整篇（`h:`），并且都返回 `estimated`
 * 标记——调用方据此在展开文本头部显式声明，绝不静默给出可能错位的切片。
 */
/** 章节定位结果。 */
export interface FulltextSlice {
    /** 切出的正文（原样，不改写）。 */
    text: string;
    /** 给展开文本头部用的范围标注原文（如「字符 4000–12000」「章节 2 Method（P4）」）。 */
    scopeLabel: string;
    /** 定位是否走了估算 / 降级；为真时头部必须带声明。 */
    estimated: boolean;
    /** 是否因降级取了整篇（h: 标题没匹配到）。 */
    fallbackAll: boolean;
}
/**
 * 把字符串规整成便于比较标题的形式（去空白差异与汉字间空格）。
 *
 * 零宽字符（网页标题里常见的 `\u200b`）不是 `\s`，必须先单独剥掉：
 * Zotero 抽取的正文标题行没有它、iframe 扫出来的 h1–h6 文本却有，
 * 不剥就永远对不上，只能整篇兜底。
 */
export declare function tidyHeading(value: string): string;
/**
 * 在正文里找一个标题第一次出现的字符偏移。
 *
 * 逐行扫（而不是整段 `indexOf`）：标题独占一行，按行匹配可避免把正文里偶然
 * 出现的同样词句当成章节起点。返回的是**原始 content 的下标**（匹配用 tidy 后的
 * 副本，但偏移按原行累加），这样切出来的区间与原正文严格对齐。
 */
export declare function findHeadingOffset(content: string, title: string): number | null;
export type ParsedFulltextRange = {
    mode: 'all';
    label: string | null;
} | {
    mode: 'chars' | 'offsets';
    start: number;
    end: number;
    label: string | null;
} | {
    mode: 'segments';
    offsets: [number, number][];
    label: string | null;
} | {
    mode: 'headings';
    from: string;
    to: string;
    label: string | null;
} | {
    mode: 'pages';
    start: number;
    end: number;
    total: number;
    titles: string[];
    label: string | null;
};
export declare function parseFulltextRange(expr: string): ParsedFulltextRange;
/**
 * 把正文按范围切片。
 *
 * @param content 现取到的全文（未截断前的原样正文）
 * @param expr    范围表达式
 */
export declare function sliceFulltext(content: string, expr: string): FulltextSlice;
