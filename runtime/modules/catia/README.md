# dsh-engine-mode · CATIA V5 模块（原生）

本模块是 `dsh-engine-mode` 的原生实现，由 `cordis.patch.yml` 以文件路径 `./runtime/modules/catia/lib/index.js` 直接加载，**不引用、也不依赖任何外部 DSH 插件**。它把本机的 `catia-v5-mcp-server`（Python，MCP over stdio，约 111 个工具）注册为一个 MCP server 行，`serverName` 为 `catia`。

- 服务器目录：`%USERPROFILE%\.dsh\catia-v5-mcp-server`（`pip install -e .`，venv `.venv`）
- 启动：`<repo>\.venv\Scripts\python.exe -m catia_mcp`
- 工具命名空间：`catia` → `mcp__catia__*` / `catia_connect` / `catia_diagnose` 等
- 未安装 CATIA 属正常状态，`failOnStartupError=false`，不会阻断 dsh 启动

## 重建上游服务器

```powershell
python -m venv %USERPROFILE%\.dsh\catia-v5-mcp-server\.venv
%USERPROFILE%\.dsh\catia-v5-mcp-server\.venv\Scripts\python.exe -m pip install -e %USERPROFILE%\.dsh\catia-v5-mcp-server
```
