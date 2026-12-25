// dsh-engine-mode · Office 原生模块入口（engine-mode 自身实现）
// 由 cordis.patch.yml 以 ./runtime/modules/office/lib/index.js 直接加载；
// 具体实现位于 office-core.js（体量大、为编译合卷），本文件仅作为 engine-mode 身份入口并转发导出。
import { apply, inject, Config, DEFAULTS, ENTRY_ID, STATUS_ROUTE, resolveConfig } from './office-core.js'

export const name = 'dsh-engine-mode-office'
export { apply, inject, Config, DEFAULTS, ENTRY_ID, STATUS_ROUTE, resolveConfig }
