import { type Store } from './store.js';
import type { CardTemplate, Work } from './work.js';
export declare function checkCardConflict({ db, library }: Store, paper: string, id: string): void;
export declare function templateRef(row: Record<string, unknown>): CardTemplate | undefined;
export declare function pinTemplate({ db, library }: Store, work: Work, previous: Work | undefined, columns: string[]): CardTemplate;
