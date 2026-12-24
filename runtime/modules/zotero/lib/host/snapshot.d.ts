/**
 * 网页快照：`GET /dsh-zotero/snapshot/<附件key>/[子路径]`。
 *
 * 与 `/api/file` 分开的两条硬理由：HTML 要注入桥接脚本（字节数变了，和 PDF 的
 * Range 语义没法共存），且它需要一套自己的 CSP 把文档锁进沙箱。
 *
 * 安全边界（三层，任一层单独都够用）：
 *   1. iframe 带 `sandbox="allow-scripts"`，不给 `allow-same-origin` → origin 是
 *      opaque，脚本摸不到父页面，也带不上本机 API 的同源凭据；
 *   2. 这里的 `sandbox allow-scripts` 指令让上述限制**不依赖** iframe 属性；
 *   3. `default-src 'none'` 关掉一切外连，图片/字体只放 `data:` 与 `blob:`。
 *
 * 代价是相对路径资源加载不了（SingleFile 快照自包含，可接受）。子路径分支保留
 * 下来是为了将来放开 CSP 时不用再改路由。
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
export declare function createSnapshotHandler(): (req: IncomingMessage, res: ServerResponse) => Promise<void>;
