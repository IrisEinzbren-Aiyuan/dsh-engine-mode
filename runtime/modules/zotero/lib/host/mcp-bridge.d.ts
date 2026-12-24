import type { Context } from '@deepseek-ai/cordis';
import { type McpToolInfo } from '../zotero/client.js';
import { type ApprovalExec } from './approval.js';
export interface ToolsService {
    register(definition: unknown): () => void;
}
type Args = Record<string, unknown>;
type Route = {
    method: string;
    fields: string[];
    write: boolean;
    operation?: string;
};
declare const catalog: {
    library: {
        list: Route;
        byName: Route;
        tree: Route;
        details: Route;
        children: Route;
    };
    collection: {
        create: Route;
        update: Route;
        delete: Route;
        add: Route;
        remove: Route;
    };
    item: {
        metadata: Route;
        create: Route;
        reparent: Route;
        importFile: Route;
        trash: Route;
    };
    tag: {
        [k: string]: Route;
    };
    import: {
        identifiers: Route;
    };
    citation: {
        styles: Route;
        format: Route;
        export: Route;
    };
    note: {
        [k: string]: Route;
    };
    research_search: {
        advanced: Route;
        annotationFilter: Route;
        exactText: Route;
        collectionName: Route;
    };
    research_read: {
        metadata: Route;
        abstract: Route;
        content: Route;
        annotations: Route;
        members: Route;
        cache: Route;
    };
};
export type Group = keyof typeof catalog;
export declare function actions(group: Group): string[];
export declare function mapping(method: string): {
    entry: string;
    actions: string[];
    write: boolean;
} | undefined;
export declare function options(group: Group): {
    type: string;
    additionalProperties: boolean;
    properties: Record<string, Args>;
    description: string;
} | {
    type: string;
    additionalProperties: boolean;
    properties: Record<string, Args>;
    description?: undefined;
};
export declare function blocksToText(content: unknown): string;
export declare const toolOutput: {
    schema: {
        type: string;
        properties: {
            content: {
                type: string;
                items: {};
            };
        };
        required: string[];
        additionalProperties: boolean;
    };
    render: (_: unknown, value: {
        content: unknown;
    }) => {
        type: string;
        text: string;
    }[];
};
export declare function dispatch(ctx: Context, group: Group, action: unknown, input: unknown, exec?: ApprovalExec): Promise<{
    content: unknown[];
}>;
export declare class McpToolBridge {
    private readonly ctx;
    private disposers;
    private enabled?;
    constructor(ctx: Context);
    register(): void;
    sync(): Promise<McpToolInfo[]>;
    dispose(): void;
}
export {};
