import type { ZoteroPdfPosition } from './types.js';
/** 只读取显示需要的几何数据；坏路径不能影响同条注释的其它有效路径。 */
export declare function parsePdfPosition(value: unknown): ZoteroPdfPosition | null;
