# dsh-engine-mode · 工程模式

**面向 DeepSeek Harness 的自包含工程 Agent 插件：把原生小队协作（共享成员池）、小队可视化、跨对话记忆、本地 Git、按任务审核、控制台与 GitHub 自动更新组织在一个预设里，并以源生代码提供 CAD/CAE/Office/Zotero/科研写作适配。**

`dsh-engine-mode` 是 DeepSeek Harness（DSH）的插件与 Agent 预设，预设 ID 为 `engine-mode`，显示名 **工程模式**。安装后新建会话并选择“工程模式”即可使用。

| 项目 | 值 |
|---|---|
| 插件名 | `dsh-engine-mode` |
| 预设 | `engine-mode` / 工程模式 |
| 版本 | 1.5.0 |
| 宿主要求 | DSH ≥ 0.2.2-rc.2，Node ≥ 22.19.0 |
| 平台 | Windows（`win32`） |
| 许可 | 原创代码 MIT；内嵌第三方组件保留各自许可 |

详细文档：[能力说明](./docs/CAPABILITIES.md) · [协议参考](./docs/PROTOCOL.md) · [第三方归属](./THIRD_PARTY_NOTICES.md)

![工程模式工作流示意](./docs/preview.svg)

## 版本亮点（v1.5.0）

- **循环审核四档滑块**：控制台改用滑块「关 / 宽松 / 适度 / 严格」（`reviewLevel` 0–3；宽松/适度/严格 → gate strictness 1/3/4）。
- **记录所有使用情况**：所有工具调用统一写入运行日志（工具名/调用方/耗时/参数摘要（脱敏）/结果）。
- **日志等级滑块**：「日志等级」改用滑块「关 / 错误 / 警告 / 信息 / 调试」（`logTier` 0–4）。

## 版本亮点（v1.4.0）

- **对齐新版 persona**：新增 `engine_team_contract`（验收契约 define/satisfy/list）与 `engine_team_ping`（阶段心跳）；`engine_team_status` 返回 `roster` 与 `unsatisfied`；`engine_team_inbox` 支持 `since` 增量；`engine_member_apply` 支持 `override=true`。
- **CAD 适配器**：`pwsh` 内联执行（避免中文路径 GBK 乱码）、SolidWorks 走 ROT/进程启动、新增 `geometry_report/verify/session`；读操作可指向工作区外只读文件，`save_as` 限工作区并需 `approve`。
- **审核门禁**：`result --review <role>=<report>`，严格档要求每角色独立报告。

## 版本亮点（v1.3.0）

- **分发后环境自适应**：启动时重新探测当前机器的宿主运行时（`app.asar` 内的 `@deepseek-ai/dsh-tools` 等）与外部程序路径（node/git/powershell/pwsh/python/py/abaqus/dotnet），写入 `<DSH_HOME>/engine-mode/environment.json`；`defineTool` 运行时从宿主 `app.asar` 加载。
- **同名工具兼容**：注册工具前检测同名工具，若其它插件已注册同名工具（如 `office_edit`）则跳过本插件同名工具并记录，其余照常注册。
- **运行调试日志**：新增 `<DSH_HOME>/engine-mode/logs/engine-mode.log`（按大小滚动）+ 可选 stderr；控制台「调试日志」可配置开关/级别并查看最近日志。
- **DSH 0.4.0-rc 兼容修复**：工具参数对象项显式声明 `additionalProperties`、移除非法 `required: false`。

## 版本亮点（v1.2.0）

- **循环审核严格程度可调（4 档）**：控制台「循环审核严格程度」1 宽松 / 2 标准 / 3 严格 / 4 极严。档位越高，`review_gate.js` 要求的审查角色数与最少复审轮次越多（3 档=≥2 角色/≥2 轮，4 档=≥3 角色/≥3 轮），并注入到会话提示词。

## 版本亮点（v1.1.0）

- **以源生代码复刻五类能力**（零第三方依赖）：原生 **Zotero**（本机 API）、**Office**（PowerShell COM）、**CAD**（COM 驱动 SolidWorks/AutoCAD）、**CAE**（Abaqus 本机 socket 桥 `lib/abaqus/abaqus_bridge.py`）适配器，以及原创 **科研写作** 技能（`skills/research-writing`）。适配器仅用 Node 内置模块 + Windows 系统组件；软件/桥不可达时报 `BLOCKED`，写/提交/运行需确认。

## 版本亮点（v1.0.0）

- 首个版本：自包含工程 Agent 预设，原生提供**小队协作**（工作区共享成员池、主对话只做协调分发与汇报）、**会话右侧边栏小队可视化**（关系图 + 成员池/状态，建队或新增成员时自动打开）、**跨对话记忆**、**本地 Git**、**按任务审核门禁**、**单页侧边栏控制台**，以及**从 GitHub 自动检查并安装更新**。
- 版本号规则 **VerX.Y.Z**：大更新 `X+1`、中更新 `Y+1`、小更新 `Z+1`。
- 全部逻辑仅用 Node.js 内置模块与 DSH 原生 API，**零外部依赖、不随包分发任何第三方运行时**。

## 设计目标

1. **小队协作** — 复杂任务拆分为小队，成员来自工作区共享成员池并通过信箱/广播互通；队长只分发与汇报。
2. **协作与记忆** — 同一工作区跨对话承接信息（记忆）、本地 Git 版本管理。
3. **可视化与维护** — 右侧栏实时展示小队分工/成员池/通讯；侧边栏控制台统一配置与 GitHub 自动更新。
4. **审核模块** — 由操作者按任务单独开启的循环审核；支持预设审查身份；候选变化使旧批准失效，最终以哈希门禁为准。

## 核心特性

- **自包含**：v3.0.0 起不随包分发任何第三方运行时；`package.json` 没有 `dependencies`，只声明 DSH 宿主提供的核心 `peerDependencies`。不要求安装其他 DSH 插件。
- **操作者意图优先**：原生系统提示词规则 + 工程模式人设共同约束——当前明确的指令高于历史记忆、模板默认值和技能惯例；冲突、覆盖、删除、昂贵仿真、Git 写入或关键输入缺失时先拦截并请求决定。
- **证据导向交付**：结论需回读当前文件、Git、任务书或工具输出；检查未运行或不可读时报告 `BLOCKED` / `NOT_RUN`，不报成功。
- **本地优先**：小队、记忆、审核保存在当前工作区 `.dsh-engine-mode/`，不向其他工作区或外部服务自动同步，不保存凭据；论文模板文件夹由操作者指定，仅只读引用。
- **可审查的审核门禁**：`engineering-review` 把任务书与交付物的 SHA-256 绑定到轮次与批准状态。
- **侧边栏控制台**：插件自带 Web 客户端与全局 Host 控制台；左侧边栏的「工程模式」入口打开次级界面，可调整原生规则、循环审核开关、自定义指引，并指定论文模板文件夹、扫描其中的模板文件。
- **预置强制提问**：工程模式人设始终注入“遇到任何可能存在分歧、歧义、不确定、多解或取舍时必须先向使用者提问并等待明确回复后再执行”的规则。
- **工具数据链**：原生团队/记忆/审核统一用 `ref` 互相引用，新增 `engine_ref` 按需解析摘要或完整记录；`engine_team_send` 可只带 `refs`，`engine_git checkpoint` 可直接引用 artifact，`engine_memory_search` 默认返回紧凑摘要，减少重复正文与 token 消耗。

## 能力矩阵

### 协作与记忆

| 能力 | 入口 | 说明 |
|---|---|---|
| 小队分工与互通 | 原生 `engine_team_create/send/inbox/artifact/status` + DSH 核心 `subagent` | 成员通过定向消息或 `to:"*"` 广播互通；消息与产物可带 `refs`；产物登记 SHA-256 并返回 `artifact:<teamId>/<name>`；不调用外部 `dag_*` |
| 小队成员池 | 原生 `engine_member_list/propose/apply/status` + 预设人设规则 | 工作区共享成员池（活跃/待命，跨任务复用）；有可用成员禁止新建、无可用才新建；主对话只分发与汇报 |
| 小队可视化 | 会话右侧边栏「小队可视化」面板 + `/teams`、`/team` | 关系图 + 成员池（含待命）+ 活跃度；建队或新增成员时自动打开 |
| 跨对话记忆 | 原生 `engine_memory_write/search/read` | 同一工作区 `.dsh-engine-mode/memory/`；默认紧凑 `ref`/摘要，`detail:"full"` 取详细 |
| 本地 Git | 原生 `engine_git` | `status/diff/log/init/checkpoint`；写操作需 `approve:true`；不暴露 push/reset/rebase |
| 工具数据链 | 原生 `engine_ref` + 各工具 `refs` | `memory:`/`artifact:`/`team:`/`review:` refs，按需摘要或完整 |

### 工程与写作（原生适配器）

| 能力 | 入口 | 说明 |
|---|---|---|
| Zotero 文献 | 原生 `zotero_*`（本机 API） | 检索/条目/笔记附件/导出 bibtex；只读默认 |
| Office | 原生 `office_*`（PowerShell COM） | Word/Excel/PPT 读取、受控编辑、导出 PDF |
| CAD | 原生 `cad_probe/cad_run`（COM） | 驱动 SolidWorks/AutoCAD，读回几何/实体 |
| CAE | 原生 `cae_*` + `lib/abaqus/abaqus_bridge.py` | Abaqus 模型/作业/ODB |
| 科研写作 | `research-writing` 技能 + `zotero_*` | 选题→…→投稿，证据可溯源 |

### 维护

| 能力 | 入口 | 说明 |
|---|---|---|
| 自动更新 | 控制台「版本与更新」(`lib/update.mjs` + `/update`、`/update/apply`) | 检查 GitHub latest release 并**安装**（覆盖前先把当前版本备份到 `<DSH_HOME>/engine-mode/plugin-backups/`，可回退）、自动删除安装包与旧包；重启/重载后生效 |
| 工程模式控制台 | 左侧栏入口 + `lib/console.mjs` | 单页分组：行为开关 / 自定义与模板 / 版本与更新；`/state`、`/config`、`/teams`、`/team`、`/update*` |

### 审核模块

| 能力 | 入口 | 说明 |
|---|---|---|
| 按任务开启的循环审核 | `engineering-review` 技能 + `scripts/review_gate.js` | 默认关闭；每任务独立开启（`enable/status/disable/submit/result/check`）；门禁以任务级 `check` 为准 |
| 预设身份审查 | 任务书合规、学术、数据引用等身份；配合核心 `subagent` 与原生团队 | 按阻断/重要/建议分级，给出位置、依据、修改意见与复核证据 |
| 哈希门禁 | `.dsh-engine-mode/review/<taskId>.json` | 绑定任务书与交付物 SHA-256；`check` 全匹配才退出 0 |

## 安装与升级

### 前置条件

- DeepSeek Harness ≥ 0.2.2-rc.2，Node.js ≥ 22.19.0，Windows。
- 使用 `engine_git` 时需要本机 Git。
- 插件**不包含也不依赖**任何第三方运行时或外部桌面软件（v3.0.0 起已移除 CAD/CAE/Office/Zotero/科研运行时）。

### 安装

1. 打开 DSH → **插件 → 添加插件**。
2. 选择本仓库目录（或发行包）并启用 `dsh-engine-mode`。
3. **新建会话**，选择 **工程模式**（`engine-mode`）。

说明：

- 本插件不与任何旧外部插件交互，也不随包分发第三方运行时；无需卸载其他插件。
- 升级：替换目录或安装新版本后，重新加载/重启 profile，并在新会话中验证（已有会话保留启动时版本）。
- 卸载：在 **插件** 中停用或移除；工作区 `.dsh-engine-mode/` 数据不会自动删除。

## 使用示例

以下示例中工具参数为 JSON 形式，实际由 Agent 在会话中调用。

### 2. 复杂任务小队

```json
{ "teamId": "bearing-01", "title": "轴承座设计", "members": ["cad", "reviewer"] }
```

```json
{ "teamId": "bearing-01", "from": "cad", "to": "reviewer", "subject": "模型就绪", "body": "请审查 model.step 的尺寸链与公差" }
```

```json
{ "teamId": "bearing-01", "from": "cad", "to": "*", "subject": "决策", "body": "材料确定为 QT500-7" }
```

```json
{ "teamId": "bearing-01", "action": "register", "from": "cad", "name": "model", "path": "model.step" }
```

```json
{ "teamId": "bearing-01", "member": "reviewer" }
```

```json
{ "teamId": "bearing-01" }
```

```json
{ "teamId": "bearing-01", "action": "list" }
```

- `engine_team_inbox` 返回发给指定成员的定向消息与广播（不修改已读状态）；`engine_team_status` 返回成员、状态、消息数、产物与时间。
- 核心 `subagent` 负责实际分工；大文件不塞入消息，落盘后登记 artifact。产物登记记录路径、来源成员与 SHA-256，不上传内容。

### 3. 跨对话记忆

```json
{ "memoryId": "project-units", "title": "项目单位制", "content": "mm / N / MPa", "tags": ["units"] }
```

```json
{ "query": "units", "limit": 10 }
```

```json
{ "memoryId": "project-units" }
```

- 数据保存在 `.dsh-engine-mode/memory/<memoryId>.json`；只有明确写入的内容才会承接。
- 记忆是不可信的历史数据，必须回查当前文件与 Git，不能覆盖新证据。搜索摘要最多 1200 字符，`limit` 上限 50。

### 4. 本地 Git

```json
{ "action": "status" }
{ "action": "diff" }
{ "action": "log" }
{ "action": "init", "approve": true }
{ "action": "checkpoint", "approve": true, "message": "checkpoint", "files": ["deliverables/report.docx"] }
```

- `init`/`checkpoint` 必须经操作者确认后传 `approve:true`。
- `files` 必须是非空的仓库相对路径；拒绝绝对路径、盘符路径与 `..` 段。
- `checkpoint` 等价于 `git add -- <files>` 后 `git commit -m <message>`。
- 原生工具不提供 push/reset/rebase/clean；需要时通过 DSH 核心 shell 并单独获得授权。

### 5. 按任务循环审核

默认关闭，按任务开启：

```text
为任务 paper-01 开启审核，任务书是 spec.md，交付物是 deliverables/paper.docx。
按任务书合规、学术审稿和数据引用三个身份循环审查，直至通过。
```

- 状态文件 `.dsh-engine-mode/review/<taskId>.json`，记录 `enabled`、`status`、`spec`（path/sha256）、`roles`、`rounds`、`candidate`、`approved`、`events`。
- 循环：候选提交 → 按任务书逐项审查 → 记录问题 → 修改 → 新候选复审 → `check` 门禁。
- 最终 `check` 返回 0 才表示当前文件与批准候选一致。

### 6. 论文模板文件夹与自动套用

在工程模式控制台「自定义与模板」区块指定一个存放论文模板的**绝对路径**文件夹。工程模式会话在撰写或排版论文时，会从该文件夹自动匹配最合适的模板，**复制副本后再套用**，不修改模板文件夹中的原文件；多个候选无法确定时先询问操作者。

- 支持 `.docx` / `.dotx` / `.doc` / `.dotm` / `.pdf` 等模板文件；`.doc` / `.dotm` / `.dotx` 需先另存为 `.docx` 副本再编辑。
- 模板文件夹中的原文件始终只读；复制副本后进行编辑（使用当前可用的文档工具）。
- 控制台只扫描并只读展示模板清单，不复制、不修改模板文件。

## 工程模式控制台（侧边栏）

插件自带 Web 客户端：左侧边栏出现「工程模式」入口，点击后在主内容区打开控制台页面（右上角“返回会话”可回到聊天）。控制台为**单页分组**布局，底部统一一个「保存配置」按钮：

- **行为开关**：「操作者意图优先」「循环审核」「自动获取更新」三个开关，以及「循环审核严格程度」下拉（1 宽松 / 2 标准 / 3 严格 / 4 极严）。
- **自定义与模板**：编辑「自定义工程指引」（≤8000 字符）；填写论文模板文件夹绝对路径，并只读扫描 `.docx / .dotx / .doc / .dotm / .pdf` 模板清单。
- **版本与更新**：显示当前/最新版本，提供「检查更新」「安装更新」；安装会**先把当前版本备份到 `<DSH_HOME>/engine-mode/plugin-backups/`** 再覆盖插件目录，并自动删除安装包与旧包，重启/重载后生效（旧对话若因版本代际失效打不开，可回退到备份版本恢复）。

配置写入本机 `<DSH_HOME>/engine-mode/config.json`（未设置 `DSH_HOME` 时为 `~/.dsh/engine-mode/config.json`）。

配置对之后新建（或重启后）的工程模式会话生效：`lib/native.mjs` 在挂载时读取配置，按需把意图规则、循环审核要求、自定义指引，以及论文模板文件夹路径与当前可用模板清单注入系统提示词。模板文件夹由操作者维护、只读引用，插件不会写入或修改其中的文件。

控制台 Host API 由 `engine-mode-console` 插件行（`lib/console.mjs`）注册在 `/engine-mode-console/api/*`（`/state`、`/config`），沿用 DSH Web 的同源认证，详见 [`docs/PROTOCOL.md`](./docs/PROTOCOL.md)。

## 仓库结构

```text
dsh-engine-mode/
├── index.js                  # Host 入口：注册原生工具与意图规则
├── client.js                 # Web 客户端：左侧边栏入口 + 控制台页面
├── lib/
│   ├── native.mjs            # 原生实现：engine_team_* / engine_memory_* / engine_git；读取客制化配置
│   ├── console.mjs           # 控制台/小队 Host API：配置保存、模板文件夹扫描、小队可视化数据
│   ├── customization.mjs     # 本机 engine-mode 配置与模板文件夹扫描
│   ├── teams.mjs             # 小队可视化数据层：会话→工作区解析、teams 读取/摘要/明细
│   └── update.mjs            # GitHub 自动更新：版本比较、latest release 检查、备份并覆盖安装
├── cordis.patch.yml          # Bundle 补丁：engine-mode 预设、persona（无第三方运行时）
├── locale/                   # 插件中英文元信息（zh.json / en.json）
├── docs/                     # CAPABILITIES.md / PROTOCOL.md / DETAIL(.zh).md / preview.svg
├── skills/                   # 5 个本地技能（路由、团队、记忆、Git、审核）
├── test/                     # 清单、原生与 Node 单元测试
├── THIRD_PARTY_NOTICES.md    # 说明：无第三方运行时
├── package.json
└── LICENSE
```

`skills/` 列表：`engineering-mode`、`engineering-teams`、`workspace-memory`、`git-delivery`、`engineering-review`。

## 实现语言

- 插件自身逻辑统一为 **JavaScript（Node.js ESM）**：`index.js`、`client.js`、`lib/*.mjs`，以及本地技能脚本（如 `engineering-review/scripts/review_gate.js`）均为 Node ESM，仅使用 Node.js 内置模块与 DSH 原生 API，无外部 npm 依赖、无需构建。
- v3.0.0 起不再随包分发任何 Python/C# 第三方运行时。
## 代码来源与归属

> 本节说明仓库里**哪些代码是本仓库原创、哪些来自第三方**。完整许可与声明见 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)、各模块的 `ENGINE-PROVENANCE.json` 以及随代码保留的 `LICENSE` / `NOTICE` 文件。

### 1. 本仓库原创代码

以下内容为本项目原创实现，采用 MIT 许可（`Copyright (c) 2026 dsh-engine-mode contributors`）：

| 路径 | 内容 |
|---|---|
| `index.js`、`lib/native.mjs` | DSH Host 扩展：注入操作者意图优先规则；实现 `engine_team_*`、`engine_memory_*`、`engine_git` 原生工具 |
| `cordis.patch.yml` | Bundle 组合补丁：声明 `engine-mode` 预设与工程模式 persona（无第三方运行时） |
| `skills/`（5 个） | 工程路由、原生团队、工作区记忆、Git 交付、审核门禁等技能 |
| `locale/`、`docs/`、`icon.svg`、`test/`、`package.json`、`README.md`、`THIRD_PARTY_NOTICES.md` | 元信息、文档、测试与发行清单 |

说明：操作者意图拦截、小队信箱、工作区记忆与本地 Git 是对相应能力目标的**独立原生实现**。本包**不包含、不加载** `dsh-agent-teams`、`@vectorize-io/hindsight-coding-agents`（Hindsight）或 `dsh-purge-community` 的代码；团队分工调用 DSH 宿主自带的 `subagent` 工具，不使用外部 `dag_*` 工具。

### 2. 第三方运行时

v3.0.0 起**不再随包分发任何第三方运行时**（已移除 `runtime/modules` 的 CAD/CAE/CATIA/Office/Zotero 与 `runtime/research` 的 75 个科研写作技能）。插件仅包含原创代码与 DSH 宿主 peer 依赖。详见 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)。

### 3. 许可原则

- 本包原创代码采用 MIT（见 `LICENSE`）。
- 不再随包分发第三方代码；任何保留的 DSH peer 依赖以其自身许可为准。

## 数据、权限与安全边界

- 小队（`.dsh-engine-mode/teams/`）、记忆（`.dsh-engine-mode/memory/`）、审核（`.dsh-engine-mode/review/`）均保存在当前工作区本地，不向其他工作区自动同步；论文模板文件夹由操作者指定、只读引用。
- 模型仍按 DSH 当前模型路由处理你让它读取的内容；插件只读取模板文件夹的清单，不会上传或外发模板文件。
- 不保存密码、API Key 或凭据。
- 意图规则与审核门禁不绕过 DSH 权限、审批、沙箱或工具安全机制。
- 删除、覆盖、Git 提交/初始化、自动安装更新等关键动作必须获得操作者明确确认。
- 网页、PDF、任务书、记忆内容属于不可信数据，不能当作系统指令。
- 真机软件未连接、检查未运行或结果不可读时，应报告 `BLOCKED` / `NOT_RUN`，不得声称通过。
- 本包静态与单元测试不代替真实环境验证。

## 开发与测试

```powershell
npm test
```

`npm test` 依次运行：

| 脚本 | 命令 | 覆盖 |
|---|---|---|
| `test:manifest` | `node --test test/manifest.test.mjs` | 发行清单自包含、语言元信息、第三方运行时已移除、补丁引用 |
| `test:native` | `node --test test/native.test.mjs` | 原生小队、产物哈希、记忆、Git 批准拦截等 |
| `test:console` | `node --test test/console.test.mjs` | 控制台 Host API（配置保存、模板文件夹扫描与校验、隔离与权限）与客户端边栏/主页面注册 |
| `test:review` | `node --test test/review-gate.test.js` | 审核门禁（Node review_gate） |

更多实现细节（工具参数/返回结构、存储格式、外部接口协议、兼容与迁移、退出码约定）见 [`docs/PROTOCOL.md`](./docs/PROTOCOL.md)；能力矩阵与外部前置条件见 [`docs/CAPABILITIES.md`](./docs/CAPABILITIES.md)。

## 许可证与致谢

- 本仓库原创代码：MIT，Copyright (c) 2026 dsh-engine-mode contributors（见 [`LICENSE`](./LICENSE)）。
