import { type Args, type Store } from './store.js';
import type { Runtime, Task } from './tasks.js';
import type { Work } from './work.js';
export declare function prepareEdit(s: Store, t: Task, r: Runtime, makeMatrix: (args: Args) => Work): Promise<void>;
export declare function executeEdit(s: Store, t: Task, r: Runtime, receipt: (w: Work) => Args): Promise<Args>;
export declare function validateEditArgs(a: Args, op: string): void;
export declare function editSummary(t: Task): string;
