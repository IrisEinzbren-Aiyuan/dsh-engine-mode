# dsh-engine-mode 协议参考

本文描述本插件与 DSH、模型工具、工作区存储以及外部应用的接口。实现以仓库代码为准。

## 1. DSH 集成协议

### 1.1 发行清单

```json
{
  "name": "dsh-engine-mode",
  "version": "2.0.0",
  "type": "module",
  "main": "index.js",
  "dsh": { "bundle": { "patch": "./cordis.patch.yml" } }
}
```

- `type: module`：ESM。
- `main` / `exports["."]`：原生 Host 核心入口。
- `dsh.bundle.patch`：DSH 组合层入口。
- `engines.node >= 22.19.0`：使用 `node:sqlite` 等能力的通用下限；本插件原生核心只使用标准库。
- 没有 `dependencies`；仅声明 DSH 宿主提供的核心 `peerDependencies`。

### 1.2 组合补丁

`cordis.patch.yml` 使用 Cordis Loader 方言：

- 非 `insert` 行按 `id` 覆盖已有行。本插件将旧的外部 `dsh-sw-cad`、`dsh-catia-mcp`、`dsh-cae-agent`、`copylee-office`、`dsh-plugin-zotero` 行设为 `disabled: true`，防止同名工具重复注册。旧行不存在时由 Loader 跳过。
- `insert` 行加载五个内置 Host 模块和一个 Agent 预设：

| Loader row id | 模块 |
|---|---|
| `engine-native-sw-cad` | `runtime/modules/sw-cad/lib/index.js` |
| `engine-native-catia` | `runtime/modules/catia/lib/index.js` |
| `engine-native-cae` | `runtime/modules/cae/lib/index.js` |
| `engine-native-office` | `runtime/modules/office/lib/index.js` |
| `engine-native-zotero` | `runtime/modules/zotero/lib/index.js` |
| `preset-engine-mode` | 工程模式 Agent 声明 |

相对模块路径锚定在补丁文件所在目录，不依赖 profile 的其他插件。

### 1.3 Agent 预设协议

预设行类型为 `@deepseek-ai/dsh-agent-preset`：

```yaml
config:
  id: engine-mode
  name: 工程模式
  description: ...
  order: 12
  plugins:
    - id: engine-native-core
      name: dsh-engine-mode
    - id: persona
      name: '@deepseek-ai/dsh-persona'
      config: { prefix: '...' }
    - id: skill-filesystem
      name: '@deepseek-ai/dsh-skill-filesystem'
      config: { customSkillDirs: [...] }
```

预设组合 DSH 核心工具：文件、搜索、shell、技能、计划、压缩、子代理、待办、Web、文档、目标。技能目录来自：

1. 本包 `skills/`
2. 本包 `runtime/research/presets/research-writing/skills/`
3. 本包 `runtime/modules/sw-cad/skills/`
4. `@deepseek-ai/dsh-agent-preset/skills/`

### 1.4 原生 Host 插件协议

`index.js`：

```js
export const name = 'dsh-engine-mode-core'
export const inject = ['tools', 'systemPrompt', 'workingDirectory']
export function apply(ctx) { applyNative(ctx, defineTool) }
```

- `inject` 确保注册工具、注入意图规则和解析当前 agent 工作目录所需的 DSH 服务已就绪。
- `apply` 内所有注册均为插件作用域；插件卸载时由 DSH 清理。
- `ctx.systemPrompt.section({ name, order, text })` 注入原生意图规则。
- `ctx.tools.register(defineTool({...}))` 注册模型工具。
- `ctx.workingDirectory.ensure(agent, signal)` 返回当前会话工作区绝对路径。

## 2. 原生工具协议

所有原生工具返回规范 JSON，`output.render` 生成人类可读 JSON 文本。输入采用 DSH `defineTool.parameters` 的属性映射，`required: true` 表示必填。

### 2.1 小队工具

#### `engine_team_create`

```json
{ "teamId": "team-01", "title": "Bearing design", "members": ["cad", "reviewer"] }
```

创建 `.dsh-engine-mode/teams/<teamId>.json`。成员 ID 为 1–64 个 Unicode 字母/数字/`_`/`.`/`-`。重复 teamId 返回错误。

#### `engine_team_send`

```json
{ "teamId": "team-01", "from": "cad", "to": "reviewer", "subject": "Model ready", "body": "Review model.step" }
```

`to:"*"` 为广播；`from`/`to` 必须是成员或 `captain`。消息追加，不覆盖旧消息。并发写通过进程内 per-file 串行化。

#### `engine_team_inbox`

```json
{ "teamId": "team-01", "member": "reviewer" }
```

返回定向消息与广播；不修改读取状态。

#### `engine_team_artifact`

```json
{ "teamId": "team-01", "action": "register", "from": "cad", "name": "model", "path": "model.step" }
```

`path` 相对路径按工作区解析，绝对路径原样使用。登记 `path`、`from`、`name`、SHA-256、时间。同名 artifact 以新记录替换。`action:"list"` 只读列出。

#### `engine_team_status`

```json
{ "teamId": "team-01" }
```

返回成员、状态、消息数、artifact 和时间。

### 2.2 记忆工具

#### `engine_memory_write`

```json
{ "memoryId": "project-units", "title": "Project units", "content": "mm / N / MPa", "tags": ["units"] }
```

同一 `memoryId` 更新同一记录并保留 `createdAt`。返回不含完整正文的元数据与字节数。

#### `engine_memory_search`

```json
{ "query": "units", "limit": 10 }
```

按标题、正文、标签做大小写不敏感子串匹配；空查询按更新时间返回最近记录。正文摘要最多 1200 字符，`limit` 上限 50。

#### `engine_memory_read`

```json
{ "memoryId": "project-units" }
```

返回完整记录。

### 2.3 Git 工具

`engine_git` 输入：

```json
{ "action": "status" }
{ "action": "diff" }
{ "action": "log" }
{ "action": "init", "approve": true }
{ "action": "checkpoint", "approve": true, "message": "...", "files": ["relative/path"] }
```

- `init`/`checkpoint` 必须 `approve:true`。
- `files` 不能为空，拒绝绝对路径、盘符路径和 `..` 段。
- `checkpoint` 等价于 `git add -- <files>` 后 `git commit -m <message>`。
- 不提供 push/reset/rebase/clean；需要时通过 DSH 核心 shell 并单独获得授权。

## 3. 工作区数据协议

根目录：当前 agent 工作区的 `.dsh-engine-mode/`。

### 3.1 小队状态 `teams/<teamId>.json`

```json
{
  "schemaVersion": 1,
  "id": "team-01",
  "title": "Bearing design",
  "status": "active",
  "members": ["cad", "reviewer"],
  "messages": [
    { "id": "uuid", "from": "cad", "to": "reviewer", "subject": "...", "body": "...", "at": "ISO-8601" }
  ],
  "artifacts": [
    { "name": "model", "path": "abs/path", "from": "cad", "sha256": "64-hex", "at": "ISO-8601" }
  ],
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601"
}
```

写入采用同目录临时文件 + rename 原子替换。

### 3.2 记忆 `memory/<memoryId>.json`

```json
{
  "schemaVersion": 1,
  "id": "project-units",
  "title": "Project units",
  "content": "mm / N / MPa",
  "tags": ["units"],
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601"
}
```

### 3.3 审核 `review/<taskId>.json`

由 `skills/engineering-review/scripts/review_gate.py` 管理：

- `enabled`、`status`：`pending|in_review|needs_revision|approved|disabled`
- `spec`：任务书 `path`、`sha256`
- `roles`：审查身份
- `rounds`：提交轮次
- `candidate`：当前候选的 artifact 路径、大小、SHA-256
- `approved`：批准的候选快照
- `events`：启用、提交、审查、禁用记录

`check` 仅在任务开启、状态为 `approved`、任务书未变化、交付物路径集合一致且每个 SHA-256 匹配时退出 0。

## 4. 内置外部接口

### 4.1 SolidWorks / AutoCAD MCP

- `autocad`：stdio MCP，`serverName=autocad`，入口 `search_tools` / `call_tool`，搜索式发现。
- `solidworks`：stdio MCP，`serverName=solidworks`，入口 `sw_search_tools` / `sw_describe_tool` / `sw_call_tool`。
- 首次缺上游服务器时由 `runtime/modules/sw-cad/bootstrap.ps1` 按其钉死版本安装。

### 4.2 CATIA MCP

- `serverName=catia`，stdio，命令为 `~/.dsh/catia-v5-mcp-server/.venv/Scripts/python.exe -m catia_mcp`。
- 模型工具命名空间：`mcp__catia__*`，另暴露 `catia_connect` / `catia_diagnose` 等入口。
- CATIA 未安装或未连接是可诊断状态，不导致 DSH 启动失败。

### 4.3 Abaqus/CAE

- 原生工具 `abaqus_*` 直连本机 TCP socket bridge，默认 `127.0.0.1:48152`。
- 档位：
  - 只读：`abaqus_ping`、`abaqus_get_model_info`、`abaqus_list_jobs`、`abaqus_monitor_job`、`abaqus_inspect_odb`、`abaqus_capture_viewport`。
  - 受控写：几何、材料、截面、分析步、载荷、边界、场、接触、网格、作业、结果导出。
  - 兜底：`abaqus_run_python`（需确认）。
- 桥接脚本：`runtime/modules/cae/bridge/cae_bridge_plugin.py`。

### 4.4 Zotero

- Host 工具通过本地 Zotero API 与集成 MCP 桥工作。
- 默认只读，`writeEnabled=false`；写路径受本地配置和审批控制。
- 工具包括检索/研究/证据/知识/笔记/注释/写入状态等业务入口，不直接重复暴露底层 MCP 全目录。

### 4.5 Office

- Host 工具注册 `office_open`、`office_status`、`office_read`、`office_edit`、`office_render`、`office_save`、`office_close`、`office_help`。
- 通过 `runtime/modules/office/helper/OfficeHelper.cs` 编译的本地 helper 与 Office/WPS COM 交互。
- 每次编辑是 JSON 命令；不依赖 Node 第三方包，首次编译约 1 秒并缓存。

## 5. 技能与脚本协议

每个技能为 `skills/<name>/SKILL.md`，前置元数据：

```yaml
---
name: engineering-mode
description: ...
---
```

脚本 CLI：

- `document-format-studio/scripts/docx_profile.py learn|update|audit`
- `writing-style-studio/scripts/style_profile.py learn|audit`
- `engineering-review/scripts/review_gate.py enable|status|disable|submit|result|check`

共同约定：标准库实现、UTF-8、JSON 到 stdout；错误 JSON 到 stdout；退出码 `0` 成功，`1` 业务不通过（审核 check / 格式 audit 差异），`2` 输入或运行错误。

## 6. 兼容与迁移

- 基准 DSH：`>=0.2.2-rc.2`，Node `>=22.19.0`。
- 从 v1.x 升级到 v2.0.0：
  - 移除对其他 DSH 插件的运行时依赖。
  - 原 `@local/dsh-preset-research-writing`、`dsh-sw-cad`、Hindsight 依赖改为 `runtime/` 内嵌资源。
  - Agent Teams 的 `dag_*` 与 Hindsight tools 被原生 `engine_team_*` / `engine_memory_*` 取代。
  - 原有五个外部 CAD/CAE/Office/Zotero 插件行会被禁用；功能由内置模块提供。
- 已有工作区 `.dsh-engine-mode/review`、格式和风格 JSON 无需迁移。

## 7. 错误与证据约定

- 工具错误使用抛出异常/失败返回，不把未执行检查报告为成功。
- 工程结果必须包含至少一项独立回读证据。
- 审核状态中 `NOT_RUN`、`BLOCKED`、`fail` 不能转换为 `pass`。
- 所有 artifact 记录 SHA-256；候选变化会使旧审核结论失效。
