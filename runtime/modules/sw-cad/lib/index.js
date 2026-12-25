// dsh-engine-mode · SolidWorks/AutoCAD 原生模块入口（engine-mode 自身实现）
// 由 cordis.patch.yml 以 ./runtime/modules/sw-cad/lib/index.js 直接加载；
// 具体实现位于 sw-cad-core.js，本文件仅作为 engine-mode 身份入口并转发导出。
import { apply, inject } from './sw-cad-core.js'

export const name = 'dsh-engine-mode-sw-cad'
export { apply, inject }
