/**
 * 笔记的写操作：新建 / 编辑 / 删除。
 *
 * 三条规矩各有出处：
 *
 * 1. **只发 PATCH**。PUT 会把 `data` 里未提交的既有字段静默移除（本地 API 参考 §更新），
 *    笔记虽然只有一个正文字段，但作者、日期、key 都由 Zotero 维护，不值得冒险。
 * 2. **不做正文规范化**。含引文（`class="citation"`）与标注反链（`data-annotation`）的
 *    笔记也能编辑：调用方给什么就写什么，锚点原样往返。风险提示交给界面（`note.anchored`），
 *    写入口不再一刀切拒绝——那会让「只想改一句话」的笔记连门都进不去。
 * 3. **并发前置条件用调用方给的版本**。比版本号新旧更靠谱的是 Zotero 自己的 412。
 */
import type { ZoteroWriteRef } from './types.js';
/**
 * 在父条目下新建笔记；parentItem 为 null 时创建当前文库的独立笔记。
 *
 * `note` 是 HTML 字符串：面板对新笔记会把纯文本按空行切成 `<p>`，因此这里不再加工。
 */
export declare function createNote(input: {
    parentItem: string | null;
    note: string;
}): Promise<ZoteroWriteRef>;
export declare function updateNote(input: {
    key: string;
    version: number;
    note: string;
    source?: 'model';
}): Promise<ZoteroWriteRef>;
/** 删除一条笔记。**硬删**，不进 Zotero 回收站，撤销不了。 */
export declare function deleteNote(input: {
    key: string;
    version: number;
}): Promise<void>;
