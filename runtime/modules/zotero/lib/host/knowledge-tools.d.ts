import type { Context } from '@deepseek-ai/cordis';
import { type ApprovalExec } from './approval.js';
export declare const knowledgeTools: {
    name: string;
    description: string;
    properties: {
        library: {
            type: string;
        };
    };
    required: string[];
}[];
export declare function runKnowledge(ctx: Context, name: string, input: unknown, exec?: ApprovalExec): Promise<unknown>;
