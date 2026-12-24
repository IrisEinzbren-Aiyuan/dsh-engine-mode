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
| `review:<taskId>` | `.dsh-engine-mode/review/<taskId>.json`（`review_gate.py` 生成） | `enabled/status/spec/candidate/approved/roles/rounds` 数组长度 |
| `profile:<format\|style>:<id>` | 控制台蒸馏的论文格式/写作风格档案 | `name/sourceName/summary/modelEnhanced/model/profilePath` |

`engine_ref` 输入 `{ "refs": ["..."], "detail": "summary" }`；`detail:"full"` 返回完整记录/档案内容，默认 `summary` 以节省 token。单个 ref 解析失败时该项返回 `{ "ref": "...", "error": "..." }`，不中断其余 refs。`engine_team_send`、`engine_team_artifact`、`engine_memory_write` 接受可选 `refs` 数组并持久化；`engine_git` checkpoint 直接解析 artifact refs；`engine_memory_search` 默认返回紧凑 refs/snippets。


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
- 从 v2.0.x 升级到 v2.1.0：新增边栏控制台（`client.js`）与 Host API（`lib/console.mjs`）；客制化数据位于 `<DSH_HOME>/engine-mode/`，不迁移旧工作区审核、格式与风格 JSON。
- 从 v2.1.x 升级到 v2.2.0：模板上传支持 `.pdf`；配置新增 `reviewLoop`（循环审核开关，缺省 `false`），旧 `config.json` 缺少该字段时按 `false` 处理。
- 从 v2.2.x 升级到 v2.3.0：模板蒸馏可选使用默认 DSH 模型（`useModel:true`，结果写入档案 `modelDistillation`）；新增 `engine_ref` 与各工具 `refs` 数据链；工程模式人设注入“任何潜在分歧/歧义必须先提问并等待回复”规则。

## 7. 错误与证据约定

- 工具错误使用抛出异常/失败返回，不把未执行检查报告为成功。
- 工程结果必须包含至少一项独立回读证据。
- 审核状态中 `NOT_RUN`、`BLOCKED`、`fail` 不能转换为 `pass`。
- 所有 artifact 记录 SHA-256；候选变化会使旧审核结论失效。

## 8. 控制台与客制化接口（v2.3.0）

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
| `config.json` | 插件客制化配置（见 8.4） |
| `formats/catalog.json`、`formats/profiles/<id>.json`、`formats/sources/<id>.docx` | 论文格式模板清单、蒸馏档案与上传源文件 |
| `styles/catalog.json`、`styles/profiles/<id>.json`、`styles/sources/<id>.<ext>` | 写作风格模板清单、蒸馏档案与上传样文 |

### 8.4 配置对象

```json
{
  "version": 1,
  "intentGuard": true,
  "reviewLoop": false,
  "customInstructions": "",
  "defaultFormatProfileId": "",
  "defaultStyleProfileId": ""
}
```

- `intentGuard`：是否注入 `dsh-engine-mode.native-intent` 原生系统提示词段。
- `reviewLoop`：循环审核总开关，默认 `false`；为 `true` 时 `lib/native.mjs` 把循环审核要求注入 `dsh-engine-mode.customization` 系统提示词段，要求新建/重启后的工程模式会话在交付前执行 `engineering-review` 循环并以 `review_gate.py check` 返回 0 为通过证据。具体门禁仍保存在工作区 `.dsh-engine-mode/review/<taskId>.json`。
- `customInstructions`：最多 8000 字符；追加到工程模式系统提示词。
- `defaultFormatProfileId` / `defaultStyleProfileId`：必须为空串或已存在的模板 id。
- 预设挂载时 `lib/native.mjs` 读取该配置与默认模板档案路径；非空时注册 `dsh-engine-mode.customization` 系统提示词段（order -49）。配置变更对之后创建的会话生效。

### 8.5 Host API（`/engine-mode-console/api/*`）

所有路由均为 `webServer` exact 路由，沿用 DSH Web 的默认 `required` 认证；POST 携带 `Origin` 时必须与 `Host` 同源。响应均为 JSON：成功 `{ "ok": true, ... }`，失败 `{ "ok": false, "error": "..." }`。

| 方法与路径 | 请求体 | 响应/说明 |
|---|---|---|
| `GET /state` | — | `{ ok, config, formats, styles, llm }`；`llm` 为 `{ available, provider?, model?, reasoningEffort? }`；列表项含 `id, name, createdAt, updatedAt, sourceName, summary, modelEnhanced?, model?` |
| `POST /config` | 任意配置字段子集 | 校验并原子写入 `config.json`；返回 `{ ok, config }` |
| `POST /learn/format` | `{ name, fileName, dataBase64, useModel? }` | 仅接受 ≤20 MB 的 `.docx`（ZIP 魔数校验）或 `.pdf`（`%PDF-` 魔数校验）；DOCX 执行 `docx_profile.py learn`，PDF 执行 `pdf_profile.py learn` 生成近似 PDF 布局档案；`useModel:true` 时追加模型蒸馏；返回 `{ ok, entry }`（entry 带 `modelEnhanced`/`model`）；失败时清理临时输出 |
| `POST /learn/style` | 同上 | 仅接受 ≤20 MB 的 `.txt` / `.md` / `.docx` / `.pdf`；`.pdf` 先抽取可读文本，再执行 `style_profile.py learn`；`useModel:true` 时追加模型蒸馏；返回 `{ ok, entry }` |
| `POST /delete` | `{ kind: "format" 或 "style", id }` | 删除对应源文件、蒸馏档案与清单项；若为默认模板则清空对应默认 id；返回 `{ ok }` |

。Python 依次尝试环境变量 `DSH_ENGINE_PYTHON`、`python`、`python3`，超时 120 秒。

### 8.6 蒸馏输入输出

- 格式（DOCX）：`docx_profile.py learn` 产出的档案保存 `schemaVersion`、`source`、`styles`、`sections` 等字段；控制台列表摘要为 `summary.styles` 与 `summary.sections` 数量。
- 格式（PDF）：`pdf_profile.py learn` 优先用 PyMuPDF（`pymupdf`，旧名 `fitz`）提取每页页面尺寸、文本块最小外接边距、字体/字号/粗斜体与文本行数，生成带 `kind: "pdf-layout"` 的近似档案（`styles` 按字体/字号/粗斜体聚合，`sections` 为逐页布局，`docDefaults.bodyFontSizePt` 为按 span 数量估计的正文字号）；缺少 PyMuPDF 时退回 `pypdf`（仅页尺寸与字体名称，字号/边距为空）。PDF 不含 OOXML 样式 ID，扫描版 PDF 无可提取文本会报错。
- 风格：`style_profile.py learn` 产出的档案保存 `metrics`、`sources` 等字段；列表摘要为 `summary.characters`、`summary.sentences`、`summary.meanSentenceLength`、`summary.meanParagraphLength`。`.pdf` 样文先用 PyMuPDF（或 `pypdf` 回退）抽取可读文本，再按 TXT 同流程计算指标。PDF 支持需要运行插件的 Python 环境安装 `pymupdf` 或 `pypdf`（缺失时返回明确错误）。
- 模型增强蒸馏（v2.3.0）：`POST /learn/*` 带 `useModel:true` 时（`useModel` 必须为布尔值），在本地脚本产出档案后，从 `ctx.agentDefaultModel.currentSelection()` 读取当前默认 `provider/model/reasoningEffort`，通过 `ctx.llm.stream` 发送提炼后的上下文（格式：提取的 docDefaults/sections/styles 摘要，≤16000 字符；风格：metrics 与样文片段，经 `style_profile.py extract --max-chars 8000` 提取，总输入≤16000 字符），要求模型仅返回 JSON 指南。档案写入 `modelDistillation: { engine:"dsh-llm", provider, model, createdAt, guide }`；格式 `guide` 字段：`overview/typographyRules/layoutRules/structureRules/warnings`；风格 `guide` 字段：`tone/sentencePatterns/paragraphStructure/diction/rhetoricalMoves/writingChecklist/caveats`。catalog entry 记录 `modelEnhanced:true` 与 `model:"provider/model"`。模型不可用/调用失败/输出非合法 JSON 或超过 32 KB 时返回明确错误（503/502），不会把失败标记为成功；`useModel` 省略或 `false` 时完全本地规则蒸馏，不调用模型。
