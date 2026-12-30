# dsh-engine-mode 开发说明

- 这是自包含 Host + Agent 预设组合包，不修改全局 profile 文件，不依赖其他 DSH 插件。
- 插件**不随包分发任何第三方运行时**（v3.0.0 起已移除 `runtime/modules` 与 `runtime/research`）；自身逻辑仅用 Node.js 内置模块与 DSH 原生 API，不引入外部 npm 依赖。
- 插件自身逻辑统一使用 **Node.js（ESM）**；本地功能放入 `skills/<name>/`，脚本用 Node.js 实现（仅随包的平台运行时适配保留 Python/C#，见 README「实现语言」）。
- 修改后运行 `npm test`，并用 DSH 自带 YAML 解析器校验 patch。
- 不写入真实用户路径、凭据或本机配置到插件。
