import type { MatrixReport } from './matrix.js';
import { type Work, type WorkRow } from './work.js';
export declare function backupJson(work: Work, history?: unknown[]): string;
export declare function workText(work: Work, rows?: WorkRow[], cols?: number[]): string;
export declare function escapeHtml(text: string): string;
export declare function noteHtml(work: Work): string;
export declare function csv(work: Work, rows: WorkRow[], cols: number[], report?: MatrixReport): string;
export declare function workbook(work: Work, rows: WorkRow[], cols: number[], report?: MatrixReport): Blob;
