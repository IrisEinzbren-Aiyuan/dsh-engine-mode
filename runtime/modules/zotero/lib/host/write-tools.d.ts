/** 本地笔记写入保留证据回链和版本校验，修改标注沿用阅读器的安全约束。 */
import type { Context } from '@deepseek-ai/cordis';
export declare class ZoteroWriteToolBridge {
    private readonly ctx;
    private disposers;
    constructor(ctx: Context);
    sync(): void;
    dispose(): void;
}
