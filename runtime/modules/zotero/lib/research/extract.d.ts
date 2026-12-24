import type { LlmLike } from '../host/translate.js';
import { type Args } from './store.js';
import { type Paper, type Plan, type Proof, type Suggestion } from './work.js';
interface Material extends Omit<Proof, 'quote' | 'start' | 'end'> {
    saved?: Proof;
    content: string;
    selected: string;
}
export declare function materials(p: Paper, plan: Plan): Promise<Material[]>;
export declare function parseSuggestions(output: string, fields: string[], sources: Material[], model: string): Suggestion[];
export declare function listModels(llm?: LlmLike, preferred?: {
    provider: string;
    model: string;
}): Promise<{
    provider: string;
    model: string;
}[]>;
export declare function generate(llm: LlmLike | undefined, args: Args, system: string, input: unknown, signal: AbortSignal): Promise<string>;
export declare function extract(args: Args, llm: LlmLike | undefined, signal: AbortSignal): Promise<{
    chars: number;
    coverage: string;
    token: string;
    excerpts: {
        label: string;
        quote: string;
    }[];
    excerpt: string;
    rows?: undefined;
} | {
    rows: Suggestion[];
    coverage: string;
    chars?: undefined;
    token?: undefined;
    excerpts?: undefined;
    excerpt?: undefined;
}>;
export declare function compare(args: Args, llm: LlmLike | undefined, signal: AbortSignal): Promise<string>;
export {};
