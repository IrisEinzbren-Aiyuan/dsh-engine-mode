# dsh-engine-mode 协议参考

本文描述本插件与 DSH、模型工具、工作区存储以及外部应用的接口。实现以仓库代码为准。

## 1. DSH 集成协议

### 1.1 发行清单

```json
{
  "name": "dsh-engine-mode",
  "version": "2.3.0",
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

`to:"*"` 为广播；`from`/`to` 必须是成员或 `captain`。`body` 可省略但必须提供非空 `body` 或 `refs`（例如 `refs:["artifact:team-01/model","memory:project-units"]`），消息保存 `refs` 数组以引用共享数据而不重复正文。消息追加，不覆盖旧消息；并发写通过进程内 per-file 串行化。

#### `engine_team_inbox`

```json
{ "teamId": "team-01", "member": "reviewer" }
```

返回定向消息与广播；不修改读取状态。

#### `engine_team_artifact`

```json
{ "teamId": "team-01", "action": "register", "from": "cad", "name": "model", "path": "model.step" }
```

`path` 相对路径按工作区解析，绝对路径原样使用。登记 `path`、`from`、`name`、SHA-256、时间，可选 `refs`（链接记忆/评卷/模板档案等）；同名 artifact 以新记录替换。返回 `ref: "artifact:<teamId>/<name>"`；`action:"list"` 只读列出并带 `ref`。teamSummary 中的 artifact 同样带 `ref`。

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

同一 `memoryId` 更新同一记录并保留 `createdAt`。可选 `refs` 关联其他数据；返回不含完整正文的元数据、`ref: "memory:<id>"`、`refs` 与字节数。

#### `engine_memory_search`

```json
{ "query": "units", "limit": 10 }
```

按标题、正文、标签做大小写不敏感子串匹配；空查询按更新时间返回最近记录，`limit` 上限 50。默认 `detail:"summary"` 只返回 `id/ref/title/tags/createdAt/updatedAt/bytes/snippet(≤240 字符)/refs`；需要正文时传 `detail:"full"`（返回 1200 字符切片）。

#### `engine_memory_read`

```json
{ "memoryId": "project-units" }
```

返回完整记录并附带 `ref: "memory:<id>"`。

### 2.3 Git 工具

`engine_git` 输入：

```json
{ "action": "status" }
{ "action": "diff" }
{ "action": "log" }
{ "action": "init", "approve": true }
{ "action": "checkpoint", "approve": true, "message": "...", "files": ["relative/path"], "refs": ["artifact:team-01/model"] }
```

- `init`/`checkpoint` 必须 `approve:true`。
- `files` 可选；非空 `files` 拒绝绝对路径、盘符路径和 `..` 段。
- `checkpoint` 也接受 `refs`，仅解析其中 `artifact:<teamId>/<name>` 为工作区内路径并合并去重；`files` 与 `refs` 至少提供一种非空来源。
- `checkpoint` 等价于 `git add -- <resolved files>` 后 `git commit -m <message>`。
- 不提供 push/reset/rebase/clean；需要时通过 DSH 核心 shell 并单独获得授权。

### 2.4 数据链与 `engine_ref`（v2.3.0）

插件工具以统一引用（ref）传递数据，下游工具只接收引用而非重复正文，按需用 `engine_ref` 解析摘要或完整内容：

| ref 形式 | 来源 | summary 返回 |
|---|---|---|
| `memory:<memoryId>` | `engine_memory_write` 写入的记忆 | `id/title/tags/bytes/snippet/refs` 等紧凑元数据 |
| `artifact:<teamId>/<name>` | `engine_team_artifact` 登记的产物 | `from/path/sha256/at/refs`，可在 `engine_git` checkpoint 中直接引用 |
| `team:<teamId>` | 原生小队 | `teamSummary`（成员、消息数、artifact refs 等） |
| `review:<taskId>` | `.dsh-engine-mode/review/<taskId>.json`（`review_gate.js` 生成） | `enabled/status/spec/candidate/approved/roles/rounds` 数组长度 |

`engine_ref` 输入 `{ "refs": ["..."], "detail": "summary" }`；`detail:"full"` 返回完整记录/档案内容，默认 `summary` 以节省 token。单个 ref 解析失败时该项返回 `{ "ref": "...", "error": "..." }`，不中断其余 refs。`engine_team_send`、`engine_team_artifact`、`engine_memory_write` 接受可选 `refs` 数组并持久化；`engine_git` checkpoint 直接解析 artifact refs；`engine_memory_search` 默认返回紧凑 refs/snippets。


### 2.5 成员池工具（v2.7.0）

工作区共享小队成员池，跨任务/小队复用。成员状态：`active`（活跃/在用）、`standby`（待命/可用）、`released`（已退出，不可用）。

| 工具 | 用途 |
|---|---|
| `engine_member_list` | 列出成员池（可按 `status` 过滤）；返回 `hasUsable`（是否已有活跃/待命成员）、`usable` 计数与成员摘要 |
| `engine_member_propose` | 校验据任务内容生成的候选成员；当已有可用成员时**拒绝**（禁止新建） |
| `engine_member_apply` | 把操作者确认的候选加入成员池（默认 `active`，可 `status:"standby"`）；已有可用成员时**拒绝** |
| `engine_member_status` | 设置成员状态：`active` / `standby` / `released`；暂不需要的置 `standby` 待命、不删除 |

`engine_team_create` 在成员池存在时会校验：成员必须来自「活跃/待命」的可用成员，禁止绕过成员池新建。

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

由 `skills/engineering-review/scripts/review_gate.js` 管理：

- `enabled`、`status`：`pending|in_review|needs_revision|approved|disabled`
- `spec`：任务书 `path`、`sha256`
- `roles`：审查身份
- `rounds`：提交轮次
- `candidate`：当前候选的 artifact 路径、大小、SHA-256
- `approved`：批准的候选快照
- `events`：启用、提交、审查、禁用记录

`check` 仅在任务开启、状态为 `approved`、任务书未变化、交付物路径集合一致且每个 SHA-256 匹配时退出 0。

### 3.4 成员池 `members.json`（v2.7.0）

```json
{
  "schemaVersion": 1,
  "members": [
    { "name": "cad", "role": "SolidWorks 建模", "description": "...", "status": "active", "createdAt": "ISO-8601", "updatedAt": "ISO-8601", "lastTaskId": "task-01" }
  ],
  "updatedAt": "ISO-8601"
}
```

写入采用同目录临时文件 + rename 原子替换。`status` 为 `active` / `standby` / `released`。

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

- `engineering-review/scripts/review_gate.js enable|status|disable|submit|result|check`

共同约定：Node.js（ESM）实现、UTF-8、JSON 到 stdout；错误 JSON 到 stdout；退出码 `0` 成功，`1` 业务不通过（审核 check 不通过），`2` 输入或运行错误。

## 6. 兼容与迁移

- 基准 DSH：`>=0.2.2-rc.2`，Node `>=22.19.0`。
- 从 v1.x 升级到 v2.0.0：
  - 移除对其他 DSH 插件的运行时依赖。
  - 原 `@local/dsh-preset-research-writing`、`dsh-sw-cad`、Hindsight 依赖改为 `runtime/` 内嵌资源。
  - Agent Teams 的 `dag_*` 与 Hindsight tools 被原生 `engine_team_*` / `engine_memory_*` 取代。
  - 原有五个外部 CAD/CAE/Office/Zotero 插件行会被禁用；功能由内置模块提供。
- 已有工作区 `.dsh-engine-mode/review`、格式和风格 JSON 无需迁移。
- 从 v2.0.x 升级到 v2.1.0：新增边栏控制台（`client.js`）与 Host API（`lib/console.mjs`）；客制化数据位于 `<DSH_HOME>/engine-mode/`，不迁移旧工作区审核、格式与风格 JSON。
- 从 v2.1.x 升级到 v2.2.0：模板上传支持 `.pdf`；配置新增 `reviewLoop`（循环审核开关，缺省 `false`），旧 `config.json` 缺少该字段时按 `false` 处理。
- 从 v2.2.x 升级到 v2.3.0：模板蒸馏可选使用默认 DSH 模型（`useModel:true`，结果写入档案 `modelDistillation`）；新增 `engine_ref` 与各工具 `refs` 数据链；工程模式人设注入“任何潜在分歧/歧义必须先提问并等待回复”规则。
- 从 v2.3.x 升级到 v2.4.0：移除模板蒸馏与文风蒸馏（`/learn/*`、`/delete`、`modelDistillation`、`formats/`、`styles/`、`profile:` ref、`docx_profile.py` / `pdf_profile.py` / `style_profile.py`）；新增 `templateFolder` 配置与模板文件夹扫描，`GET /state` 返回 `templates`。旧 `engine-mode/formats|styles` 数据不再使用，可自行清理。

## 7. 错误与证据约定

- 工具错误使用抛出异常/失败返回，不把未执行检查报告为成功。
- 工程结果必须包含至少一项独立回读证据。
- 审核状态中 `NOT_RUN`、`BLOCKED`、`fail` 不能转换为 `pass`。
- 所有 artifact 记录 SHA-256；候选变化会使旧审核结论失效。

## 8. 控制台与客制化接口（v2.4.0）

### 8.1 发行清单与客户端

`package.json` 在 v2.1.0 增加以下 Web 客户端声明（v2.2.0 / v2.3.0 保持）：

- `exports["./client"] = "./client.js"`：Web 客户端 bundle。
- `dsh.client = { platform: "web", immediately: true, inject: ["@deepseek-ai/dsh-client-ui-conversation", "@deepseek-ai/dsh-client-ui-layout", "@deepseek-ai/dsh-client-ui-sidebar"] }`。
- `files` 包含 `client.js`。

`client.js` 以 `window.__ModuleLoader__.load({ id: "dsh-engine-mode", factory(require) { ... } })` 注册，返回 `{ inject: ["slots", "layout"], apply(ctx) }`。`apply` 在 `sidebar.panellist` 注册 id 为 `dsh-engine-mode`、标签为「工程模式」的入口，并在 `main` 以相同 key 注册控制台页面；插件卸载时释放两个注册，且仅当当前选中面板的 id 为 `dsh-engine-mode` 时调用 `ctx.layout.selectPanel(null)` 返回会话。

### 8.2 组合补丁与 Host 行

`cordis.patch.yml` 新增 Host 行 `engine-mode-console` → `./lib/console.mjs`；该模块通过 `ctx.inject(["webServer"], ...)` 在提供 `webServer` 的 profile（Desktop / Web）中注册路由，无 `webServer` 的 profile 中静默不激活路由。

### 8.3 客制化数据目录

根目录为 `<DSH_HOME>/engine-mode/`（`DSH_HOME` 未设置时为 `~/.dsh`）：

| 路径 | 内容 |
|---|---|
| `config.json` | 插件客制化配置（见 8.4；含 `templateFolder` 论文模板文件夹绝对路径） |

### 8.4 配置对象

```json
{
  "version": 1,
  "intentGuard": true,
  "reviewLoop": false,
  "customInstructions": "",
  "templateFolder": "",
  "autoUpdate": false
}
```

- `intentGuard`：是否注入 `dsh-engine-mode.native-intent` 原生系统提示词段。
- `reviewLoop`：循环审核总开关，默认 `false`；为 `true` 时 `lib/native.mjs` 把循环审核要求注入 `dsh-engine-mode.customization` 系统提示词段，要求新建/重启后的工程模式会话在交付前执行 `engineering-review` 循环并以 `review_gate.js check` 返回 0 为通过证据。具体门禁仍保存在工作区 `.dsh-engine-mode/review/<taskId>.json`。
- `customInstructions`：最多 8000 字符；追加到工程模式系统提示词。
- `templateFolder`：论文模板文件夹**绝对路径**，空串表示不使用；非空时必须是已存在的目录（`POST /config` 校验）。`lib/native.mjs` 会把该路径与当前扫描到的模板清单注入系统提示词，指导会话自动匹配并复制副本套用，不修改模板原文件。
- `autoUpdate`：是否自动从 GitHub 仓库获取更新，默认 `false`。为 `true` 时，`engine-mode-console` 插件启动与控制台打开时会检查 `IrisEinzbren-Aiyuan/dsh-engine-mode` 的 latest release，发现新版本即**下载并安装**（覆盖插件目录）并清理安装包与旧包；需重启/重载 DSH 后生效（详见 §10）。
- 预设挂载时 `lib/native.mjs` 读取该配置与模板文件夹清单；在 `templateFolder` 非空或有自定义指引/审核开关时注册 `dsh-engine-mode.customization` 系统提示词段（order -49）。配置变更对之后创建的会话生效。

### 8.5 Host API（`/engine-mode-console/api/*`）

所有路由均为 `webServer` exact 路由，沿用 DSH Web 的默认 `required` 认证；POST 携带 `Origin` 时必须与 `Host` 同源。响应均为 JSON：成功 `{ "ok": true, ... }`，失败 `{ "ok": false, "error": "..." }`。

| 方法与路径 | 请求体 | 响应/说明 |
|---|---|---|
| `GET /state` | — | `{ ok, version, config, templates }`；`version` 为当前插件版本；`config` 见 8.4；`templates` 为模板文件夹内文档模板清单（`name, path, ext, size, modifiedAt`） |
| `POST /config` | 任意配置字段子集（`intentGuard` / `reviewLoop` / `customInstructions` / `templateFolder` / `autoUpdate`） | 校验并原子写入 `config.json`；`templateFolder` 非空时必须是绝对且存在的目录；`autoUpdate` 必须是布尔值；返回 `{ ok, config }` |
| `GET /engine-mode-console/api/update` | — | 检查 GitHub latest release 并与当前版本比较：`{ ok, current, latest, tag, updateAvailable, changeType, htmlUrl, notes, autoUpdate, checkedAt, error }`；缓存 10 分钟，`?force=1` 强制刷新（见 §10） |
| `POST /engine-mode-console/api/update/apply` | — | 下载并**安装** latest release（覆盖插件目录），随后删除安装包与旧包；返回 `{ ok, applied, current, latest, changeType, files, removed, message }`（`/update/download` 为同义别名） |

### 8.6 模板文件夹扫描

`GET /state` 的 `templates` 由 `lib/customization.mjs` 的 `scanTemplateFolder(folder)` 生成：扫描 `templateFolder` 顶层、扩展名为 `.docx / .dotx / .doc / .dotm / .pdf` 的文件（最多 500 个，按文件名排序），返回 `name/path/ext/size/modifiedAt`。该扫描**只读**，不复制、不修改模板文件夹中的任何文件；论文套用由会话中的 agent 按系统提示词复制模板副本后用 Office 工具完成。插件不再包含模板/文风蒸馏脚本与相关接口。

## 9. 小队可视化面板（v2.6.0）

工程模式在会话**右侧边栏**提供一个「小队可视化」面板，展示小队分工（成员与各自产物）和成员间通讯（定向消息与广播）。当会话工作区中出现**新的小队**（原生 `engine_team_create` 落盘）时，会话头探针会自动在右侧边栏打开该小队标签。

### 9.1 客户端注册

`client.js` 在同一 Web bundle 内（保留左侧栏「工程模式」入口与控制台页）额外注册右侧边栏，依赖客户端服务 `sidebarRight` / `sidebarRightTabs`（`package.json` 的 `dsh.client.inject` 含 `@deepseek-ai/dsh-client-ui-sidebar-right`）：

- Tab 类型：`{ id: 'dsh-engine-mode/teams', kind: 'engine-teams', patterns: ['dsh-resource://engine-teams/**'], priority: 'builtin', canOpen, title }`。
- 面板体：`slots.register({ name: 'sidebar.right.pane.tab', key: 'dsh-engine-mode/teams' }, TeamPanel)`。
- 会话头入口：`slots.register({ name: 'conversation.session.header.actions', id: 'engine-teams-entry', order: 56, inject: () => ({ openTeams }) }, TeamsEntry)`；`openTeams` 调用 `sidebarRight.openResource('dsh-resource://engine-teams/__current__', { kind: 'engine-teams' })` 打开稳定的「当前小队」单标签。
- 入口常驻 + 自动打开：`TeamsEntry` **始终渲染「小队可视化」按钮**（不再依赖是否已有小队）；同时轮询 `GET /teams?sessionId=`，首帧记录已存在小队（不弹旧队），其后发现新 `teamId` 即自动打开。

### 9.2 小队数据接口（只读，沿用 DSH 同源鉴权）

由 `lib/console.mjs` 注册（`lib/teams.mjs` 实现），从 `sessionId` 解析当前会话工作区（`ctx.sessions` → `ctx.workingDirectory` → `sessionPersistence` 头信息 → 客户端 `cwd` 兜底），只读 `<workspace>/.dsh-engine-mode/teams/`：

| 方法与路径 | 请求 | 响应 |
|---|---|---|
| `GET /engine-mode-console/api/teams` | `?sessionId=<id>` | `{ ok, sessionId, workspace, teams: [{ id, title, status, members, messageCount, artifactCount, createdAt, updatedAt }], members: [{ name, role, status, lastTaskId, createdAt, updatedAt }] }`（teams 按 `updatedAt` 倒序；members 为工作区成员池） |
| `GET /engine-mode-console/api/team` | `?sessionId=<id>&teamId=<id>` | `{ ok, sessionId, team: { id, title, status, members, createdAt, updatedAt, messages: [{ id, from, to, broadcast, subject, body, at, refs }], artifacts: [{ name, from, path, sha256, at, refs }], roster: [{ id, role, status, sent, received, artifactCount, lastActiveAt }], edges: [{ from, to, count, broadcast }] } }` |

- 缺参或无法解析工作区返回 400；未知小队返回 404；`teamId` 非法（含路径分隔/`..`）返回 400。
- 只读、不修改小队文件；返回体对消息/产物数量与正文字节做上限截断，避免超大响应。数据格式与原生 `engine_team_*` 写入的 `teams/<teamId>.json` 一致，无需迁移。

### 9.3 成员状态与关系图（`lib/teams.mjs`）

`roster` 与 `edges` 由 `lib/teams.mjs` 的 `buildRoster` / `buildEdges` 在每次 `/team` 请求时按当前时间派生：

- `roster[].status` 取值：`active`（活跃：90 秒内有活动）、`waiting`（待处理：最近一次是发给他的、尚未回应的定向消息，10 分钟内）、`idle`（空闲：有历史活动但超 90 秒无新动作）、`silent`（未发言：从未收发消息/产物）、`done`（已完成：团队 `status` 为 done/closed 等）。`role` 为 `member` 或 `captain`（`captain` 若出现在消息中会在聚合时补充并置顶）。
- 活动信号来自消息与产物时间戳；`sent`/`received`/`artifactCount`/`lastActiveAt` 一并返回，供前端显示“几分钟前”。
- `edges` 为有向通讯聚合：`from → to` 计数；广播（`to:"*"`）收敛为指向 `__broadcast__` 的边并标记 `broadcast:true`。
- 前端 `client.js` 以圆形布局渲染 SVG 节点连线图，并**合并工作区成员池**：captain 居中、其余成环、广播虚拟节点入环；团队成员按活跃度着色、**待命成员按成员池状态（灰=待命）入图**；另设「成员池（小队）」列表（活跃/待命/已退出 + 本队标记）与「成员活跃度」列表，使自动创建的小队成员与可视化直接对应；成员新增或建队时自动打开。

## 10. 自动从 GitHub 获取更新（v2.7.1）

工程模式控制台「版本与更新」区块：显示当前/最新版本、是否可更新，提供「自动获取更新」开关、「检查更新」「安装更新」按钮。基于公开仓库 `IrisEinzbren-Aiyuan/dsh-engine-mode` 的 **latest release**（`https://api.github.com/repos/IrisEinzbren-Aiyuan/dsh-engine-mode/releases/latest`，未鉴权，不保存凭据）。**「安装」会真正覆盖插件目录并清理安装包与旧包**，重启/重载 DSH 后生效。

### 10.1 版本号规则（VerX.Y.Z）

- 大更新：`X+1`（如 1.x → 2.0.0）；中更新：`Y+1`（如 2.7 → 2.8.0）；小更新：`Z+1`（如 2.7.0 → 2.7.1）。
- `lib/update.mjs` 的 `classifyVersionChange(current, latest)` 按此规则返回 `major`/`minor`/`patch`，随 `/update` 响应以 `changeType` 返回并在控制台标注“大/中/小更新”。

### 10.2 行为

- **检查**：`checkForUpdate` 用语义版本比较安装版本（`package.json.version`）与最新 `tag_name`，返回 `updateAvailable` 与 `changeType`。
- **安装（真正更新）**：`installUpdate` 执行「下载发布包 → `tar` 解压到临时目录 → 覆盖安装到插件根目录（`pluginRoot()`）→ 删除安装包与旧包（清空 `<DSH_HOME>/engine-mode/updates/`）」；完成后需重启/重载 DSH 加载新代码。
- **自动**：`autoUpdate=true` 时，插件启动（mount）与控制台打开时自动检查，有新版本时**直接安装**并清理。
- **手动**：`GET /engine-mode-console/api/update?force=1`（检查）；`POST /engine-mode-console/api/update/apply`（安装，`/update/download` 为同义别名）。
- **安全**：下载仅允许 `https` 且主机在 GitHub 白名单（`github.com` / `*.githubusercontent.com` / `codeload.github.com` / `release-assets.githubusercontent.com`）；检查结果缓存 10 分钟；解压/覆盖只针对插件根目录，不回写工作区数据。

### 10.3 生效方式与清理

覆盖安装后重启/重载 DSH 生效。安装成功后自动删除下载的安装包与 `<DSH_HOME>/engine-mode/updates/` 下所有旧包。

## 11. 成员池与主对话协调（v2.7.0）

- 主对话（队长）只负责：①据任务内容生成/复用小队成员；②把具体工作分发给成员（核心 `subagent` + `engine_team_*`）；③汇总并汇报最终成果。不亲自执行建模/绘图/检索/写作等实质工作（除非操作者明确要求）。
- 每个任务：先 `engine_member_list`。
  - 若已有可用成员（`active`/`standby`）→ 禁止新建；按需用 `engine_member_status` 把本次需要的置 `active`、其余置 `standby`，用池内成员 `engine_team_create` 组队分发。
  - 若无可用成员 → 据任务内容推理生成成员候选（名称/角色/职责），逐个 `ask_user_question` 询问（可先 `engine_member_propose` 校验）；操作者同意的用 `engine_member_apply` 加入（`active`），再组队。
  - 任务结束把不再需要的成员 `engine_member_status` 置 `standby`，保留待命、不删除。
- 强制点：`engine_member_propose` / `engine_member_apply` 在已有可用成员时拒绝；`engine_team_create` 拒绝池外成员。规则由 `cordis.patch.yml` 人设「成员池与主对话职责」强制注入。
