/**
 * PDF.js 静态资产：`GET /dsh-zotero/static/*`。
 *
 * 只服务 `client/pdfjs/` 下的白名单内容（Worker、cmaps、标准字体、wasm），
 * 不做通用静态服务器。路径在 `path.resolve` 后必须仍落在资产根内，
 * 因此 `..`、绝对路径、跨平台分隔符都穿不出去。
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
export declare function createStaticHandler(): (req: IncomingMessage, res: ServerResponse) => Promise<void>;
