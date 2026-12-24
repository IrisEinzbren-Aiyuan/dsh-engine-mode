import { type Args } from './store.js';
export declare function researchAction(args: Args, getLlm?: () => unknown, signal?: AbortSignal, defaultModel?: () => {
    provider: string;
    model: string;
} | undefined): Promise<unknown>;
