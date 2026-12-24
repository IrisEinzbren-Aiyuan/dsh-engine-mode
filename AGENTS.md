# dsh-engine-mode 开发说明

- 这是自包含 Host + Agent 预设组合包，不修改全局 profile 文件，不依赖其他 DSH 插件。
- `runtime/modules/` 与 `runtime/research/` 是随包分发的运行时实现；运行时不得回指 profile 中其他插件目录。
- 本地功能放入 `skills/<name>/`，脚本仅使用 Python 标准库。
- 修改后运行 `npm test`，并用 DSH 自带 YAML 解析器校验 patch。
- 不写入真实用户路径、凭据或本机配置到插件。
