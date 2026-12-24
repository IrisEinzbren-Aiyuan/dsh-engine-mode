# dsh-engine-mode · 工程模式

**面向 DeepSeek Harness 的自包含工程 Agent 插件：把 CAD/CAE、Office、文献库、科研写作、小队协作、跨对话记忆、本地 Git 与质量审核组织在一个预设里。**

`dsh-engine-mode` 是 DeepSeek Harness（DSH）的插件与 Agent 预设，预设 ID 为 `engine-mode`，显示名 **工程模式**。安装后新建会话并选择“工程模式”即可使用。

| 项目 | 值 |
|---|---|
| 插件名 | `dsh-engine-mode` |
| 预设 | `engine-mode` / 工程模式 |
| 版本 | 2.3.0 |
| 宿主要求 | DSH ≥ 0.2.2-rc.2，Node ≥ 22.19.0 |
| 平台 | Windows（`win32`） |
| 许可 | 原创代码 MIT；内嵌第三方组件保留各自许可 |

详细文档：[能力说明](./docs/CAPABILITIES.md) · [协议参考](./docs/PROTOCOL.md) · [第三方归属](./THIRD_PARTY_NOTICES.md)

![工程模式工作流示意](./docs/preview.svg)

## 设计目标

1. **工程模块** — 控制本机 SolidWorks / AutoCAD 建模与出图、CATIA V5 建模、Abaqus/CAE 有限元分析；操作者当前意图优先，冲突与高风险动作先拦截。
2. **能力模块** — 访问本机 Zotero 文献库、通过 Office 自动化处理文档；复杂任务拆分为小队并通过信箱互通；同一工作区跨对话承接信息；本地 Git 版本管理。
3. **写作模块** — 内置科研写作技能（检索、精读、综述、论文写作、引用与审稿）；可学习/蒸馏/修改/审计论文格式模板；可学习写作风格并对比草案。
4. **审核模块** — 由操作者按任务单独开启的循环审核；支持预设审查身份；候选变化使旧批准失效，最终以哈希门禁为准。

## 核心特性

- **自包含**：运行时组件全部随包分发于 `runtime/`；`package.json` 没有 `dependencies`，只声明 DSH 宿主提供的核心 `peerDependencies`。不要求安装其他 DSH 插件。
- **操作者意图优先**：原生系统提示词规则 + 工程模式人设共同约束——当前明确的指令高于历史记忆、模板默认值和技能惯例；冲突、覆盖、删除、昂贵仿真、Git 写入或关键输入缺失时先拦截并请求决定。
- **证据导向交付**：CAD/CAE 结果需读回几何、尺寸、特征树、`.sta`/`.msg`/ODB、渲染等证据；检查未运行或不可读时报告 `BLOCKED` / `NOT_RUN`，不报成功。
- **本地优先**：小队、记忆、审核、格式/风格档案保存在当前工作区 `.dsh-engine-mode/`，不向其他工作区或外部服务自动同步，不保存凭据。
- **可审查的审核门禁**：`engineering-review` 把任务书与交付物的 SHA-256 绑定到轮次与批准状态。
- **侧边栏控制台**：插件自带 Web 客户端与全局 Host 控制台；左侧边栏的「工程模式」入口打开次级界面，可调整原生规则、循环审核开关、自定义指引、默认格式/风格模板，并上传 DOCX/PDF/TXT/MD 样文一键蒸馏与删除模板；蒸馏可选启用当前默认 DSH 模型生成结构化补充指南。
- **预置强制提问**：工程模式人设始终注入“遇到任何可能存在分歧、歧义、不确定、多解或取舍时必须先向使用者提问并等待明确回复后再执行”的规则。
- **工具数据链**：原生团队/记忆/审核/模板档案统一用 `ref` 互相引用，新增 `engine_ref` 按需解析摘要或完整记录；`engine_team_send` 可只带 `refs`，`engine_git checkpoint` 可直接引用 artifact，`engine_memory_search` 默认返回紧凑摘要，减少重复正文与 token 消耗。

## 能力矩阵

### 工程模块

| 能力 | 入口 | 说明 |
|---|---|---|
| SolidWorks | 内置 `sw-cad`（`solidworks` MCP + `solidworks-automation` 技能） | 草图、零件、装配、保存 SLDPRT、导出 STEP，读回几何与尺寸 |
| AutoCAD | 内置 `sw-cad`（`autocad` MCP + `autocad-mcp-pro` 技能） | 图层、实体、真实尺寸实体、ISO 图幅/标题栏、PDF/DXF/DWG，`deliver`/`finalize` 交付检查 |
| CATIA V5 | 内置 `catia` 模块 | `catia_connect` / `catia_diagnose` / `mcp__catia__*`；连接、诊断、建模、特征树/几何/导出回读 |
| Abaqus / CAE | 内置 `cae` 模块（原生 `abaqus_*` 工具） | 直连本机 TCP socket bridge（默认 `127.0.0.1:48152`）；材料、截面、分析步、载荷、边界、接触、网格、作业、ODB；`abaqus_run_python` 需确认 |

- 一次只控制一个 CAD；操作后读回几何/尺寸/图层/视图或交付报告。
- SolidWorks / AutoCAD 首次发现已安装 CAD 但缺少上游服务器时，可能由其内置 `bootstrap.ps1` 按钉死版本安装外部 MCP 服务器（属应用运行时，不是 DSH 插件依赖，见“代码来源”）。

### 能力模块

| 能力 | 入口 | 说明 |
|---|---|---|
| Zotero 文献库 | 内置 `zotero` 模块 | 本地 Zotero API 与集成 MCP 桥；检索、研究、证据、知识、笔记、注释；默认只读（`writeEnabled=false`），写/改/删/导入需明确确认 |
| Office | 内置 `office` 模块（`office_open/status/read/edit/render/save/close/help`） | Word / Excel / PowerPoint（Microsoft Office 或 WPS）COM 自动化；本地 `OfficeHelper.cs` 首次编译约 1 秒并缓存；保存前先 `office_render` 复核 |
| 小队分工与互通 | 原生 `engine_team_create/send/inbox/artifact/status` + DSH 核心 `subagent` | 成员通过定向消息或 `to:"*"` 广播互通；消息与产物可携带 `refs` 引用共享数据；产物登记 SHA-256 并返回 `artifact:<teamId>/<name>`；不调用外部 `dag_*` |
| 跨对话记忆 | 原生 `engine_memory_write/search/read` | 同一工作区 `.dsh-engine-mode/memory/`；按标题/正文/标签检索，默认返回紧凑 `ref`/摘要，`detail:"full"` 取详细片段；可带 `refs` 关联小队产物/审核/模板；记忆须回查当前文件与 Git |
| 本地 Git | 原生 `engine_git` | `status` / `diff` / `log` / `init` / `checkpoint`；`checkpoint` 接受 `files` 和/或 `refs`（解析 `artifact:<teamId>/<name>`，无需重复路径）；`init`、`checkpoint` 必须 `approve:true`；不暴露 push/reset/rebase |
| 工具数据链 | 原生 `engine_ref` + 各工具 `refs` | ref 形式：`memory:<id>`、`artifact:<teamId>/<name>`、`team:<teamId>`、`review:<taskId>`、`profile:<format\|style>:<id>`；默认 `detail:"summary"` 只返回紧凑元数据，`detail:"full"` 按需取完整内容 |

### 写作模块

| 能力 | 入口 | 说明 |
|---|---|---|
| 科研写作流水线 | `runtime/research` 内嵌 75 个技能 | 选题、检索、精读、综述、中英文论文、引用格式、投稿、审稿回复；总路由为 `research-writing-overview`，清单见 `runtime/research/README.md` |
| 论文格式模板 | `document-format-studio` 技能 + `scripts/docx_profile.py` + `scripts/pdf_profile.py` | DOCX：`learn` 蒸馏 OOXML 样式与节设置，`update` 修改字段，`audit` 审计候选；PDF：`learn` 提取近似版面布局（页面尺寸、文本边距、字体字号与行数），生成参考用 PDF 布局档案；控制台上传时可勾选“使用模型增强蒸馏”，由当前默认 DSH 模型生成结构化格式指南并写入 `modelDistillation`。真实 Word 修改用 Office 工具并渲染复核 |
| 写作风格 | `writing-style-studio` 技能 + `scripts/style_profile.py` | `learn` 从授权样文（TXT / MD / DOCX / PDF，PDF 仅提取可读文本）提取句长、段落节奏、衔接、人称等可解释指标；`audit` 对比草案；控制台“使用模型增强蒸馏”可将指标与样文片段发给默认模型生成结构化风格指南（`modelDistillation`）。不伪造 AI 检测分数，不承诺降低/绕过 AI 检测 |

### 审核模块

| 能力 | 入口 | 说明 |
|---|---|---|
| 按任务开启的循环审核 | `engineering-review` 技能 + `scripts/review_gate.py` | 默认关闭；每项任务独立开启（`enable / status / disable / submit / result / check`），状态 `pending / in_review / needs_revision / approved / disabled`；控制台基础配置提供「循环审核」总开关，开启后提示词要求新建工程模式会话在交付前执行该循环，具体门禁仍以任务级 `check` 为准 |
| 预设身份审查 | 任务书合规、学术审稿、机械制图、CAE、数据引用等身份；可配合核心 `subagent` 与原生团队独立审查 | 按阻断/重要/建议分级，给出位置、依据、修改意见与复核证据 |
| 哈希门禁 | `.dsh-engine-mode/review/<taskId>.json` | 每轮绑定任务书与交付物 SHA-256；`check` 仅在任务已开启、状态为 `approved`、任务书未变、交付物路径集合一致且每个哈希匹配时退出 0 |

## 安装与升级

### 前置条件

- DeepSeek Harness ≥ 0.2.2-rc.2，Node.js ≥ 22.19.0，Windows。
- 按需安装外部软件：SolidWorks、AutoCAD、CATIA V5、Abaqus/CAE、Zotero、Microsoft Office 或 WPS、Python 3.11+、.NET Framework 4.x；Git（使用 `engine_git` 时）。
- 插件**不包含**上述桌面软件及本机桥接/COM/Python 运行时的安装与授权。

### 安装

1. 打开 DSH → **插件 → 添加插件**。
2. 选择本仓库目录（或发行包）并启用 `dsh-engine-mode`。
3. **新建会话**，选择 **工程模式**（`engine-mode`）。

说明：

- 若 profile 中仍存在旧的外部 `dsh-sw-cad`、`dsh-catia-mcp`、`dsh-cae-agent`、`copylee-office`、`dsh-plugin-zotero` 行，`cordis.patch.yml` 会将它们设为 `disabled: true`，避免同名工具重复注册；无需卸载旧插件。
- 升级：替换目录或安装新版本后，重新加载/重启 profile，并在新会话中验证（已有会话保留启动时版本）。
- 卸载：在 **插件** 中停用或移除；工作区 `.dsh-engine-mode/` 数据不会自动删除。

## 使用示例

以下示例中工具参数为 JSON 形式，实际由 Agent 在会话中调用。

### 1. 工程设计

```text
在 SolidWorks 里建立轴承座零件并读回尺寸与质量，导出 STEP；
然后在 AutoCAD 里按 ISO 图幅出图，标注真实尺寸并生成 PDF。
```

流程：加载 `engineering-mode` 技能 → SolidWorks 建模与读回 → AutoCAD 绘图与交付检查 →（可选）开启审核 → `engine_git` 在批准后提交检查点。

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

### 6. 格式模板与写作风格

```powershell
python skills/document-format-studio/scripts/docx_profile.py learn template.docx --output format-profile.json
python skills/document-format-studio/scripts/docx_profile.py update format-profile.json --set 'sections.0.margins.left=1440'
python skills/document-format-studio/scripts/docx_profile.py audit paper.docx --profile format-profile.json

python skills/writing-style-studio/scripts/style_profile.py learn sample.docx --output style-profile.json
python skills/writing-style-studio/scripts/style_profile.py audit draft.txt --profile style-profile.json
```

- 格式脚本学习 OOXML 样式与节设置；真实 Word 修改使用 Office 工具并渲染复核。
- 风格分析是近似、可解释的辅助比较；不承诺降低或绕过 AI 检测。
- 脚本仅使用 Python 标准库；CLI 退出码 0 成功、1 业务不通过、2 输入/运行错误。

### 7. 科研写作

科研任务先加载 `research-writing-overview`，按阶段选用 75 个技能：文献来自真实检索或 Zotero，关键论断记录原文位置，核不到标注 `[待核实]`；不得编造文献、数据或结论。

## 工程模式控制台（侧边栏）

v2.2.0 起，插件自带 Web 客户端；v2.3.0 起支持模型增强蒸馏。左侧边栏出现「工程模式」入口，点击后在主内容区打开控制台页面（右上角“返回会话”可回到聊天）。控制台包含三个页签：

- **基础配置**：开关「操作者意图优先规则」与「循环审核」、编辑「自定义工程指引」、选择默认论文格式模板与默认写作风格模板；点击“保存配置”写入本机 `<DSH_HOME>/engine-mode/config.json`（未设置 `DSH_HOME` 时为 `~/.dsh/engine-mode/config.json`）。
- **论文格式模板**：上传 `.docx` 或 `.pdf` 模板（不超过 20 MB）；可勾选“使用模型增强蒸馏”。DOCX 由内置 `docx_profile.py learn` 蒸馏为 OOXML 格式档案；PDF 由 `pdf_profile.py learn` 提取页面尺寸、文本边距（PyMuPDF 引擎）、字体字号与行数，生成近似的 PDF 版面布局参考档案（PDF 不含 OOXML 样式 ID，精确 DOCX 样式审计仍应使用原始 DOCX 模板）。可在列表中设为默认或删除。
- **写作风格模板**：上传 `.txt` / `.md` / `.docx` / `.pdf` 样文（不超过 20 MB，至少 3 个句子），由内置 `style_profile.py learn` 提取可解释的风格指标；PDF 仅提取可读文本，扫描版 PDF 不支持；可勾选“使用模型增强蒸馏”。可在列表中设为默认或删除。

**模型增强蒸馏**：每个上传表单都有“使用模型增强蒸馏”复选框（默认关闭，仅在勾选时产生模型调用与 token 消耗）。启用后，`lib/console.mjs` 读取当前默认模型（`agentDefaultModel.currentSelection()` 的 provider/model/reasoningEffort），通过 `ctx.llm.stream` 发送提炼后的版面数据（≤16000 字符）或风格指标+样文片段（样文经 `style_profile.py extract` 截取≤8000 字符，总输入≤16000 字符），要求模型只返回 JSON 补充指南，写入档案的 `modelDistillation` 字段；列表显示“模型增强”徽标。当前无可用默认模型或调用/解析失败时返回明确错误，不会标记成功。模型调用仅发送所选模板的版面数据或样文片段到 DSH 当前配置的模型路由。

配置对之后新建（或重启后）的工程模式会话生效：`lib/native.mjs` 在挂载时读取上述配置与默认模板路径，按需把意图规则、循环审核要求、自定义指引和默认档案提示注入系统提示词。模板源文件、蒸馏档案与目录清单位于 `<DSH_HOME>/engine-mode/` 下（`formats/`、`styles/`）；本地规则蒸馏只在本机处理，不调用外部模型；勾选“使用模型增强蒸馏”时会把上述提炼片段发送给当前 DSH 默认模型路由。蒸馏需要本机 Python（可用环境变量 `DSH_ENGINE_PYTHON` 指定解释器）；PDF 支持需要该 Python 安装 PyMuPDF（`pymupdf`）或 `pypdf`。

控制台 Host API 由 `engine-mode-console` 插件行（`lib/console.mjs`）注册在 `/engine-mode-console/api/*`，沿用 DSH Web 的同源认证，详见 [`docs/PROTOCOL.md`](./docs/PROTOCOL.md)。

## 仓库结构

```text
dsh-engine-mode/
├── index.js                  # Host 入口：注册原生工具与意图规则
├── client.js                 # Web 客户端：左侧边栏入口 + 控制台页面
├── lib/
│   ├── native.mjs            # 原生实现：engine_team_* / engine_memory_* / engine_git；读取客制化配置
│   ├── console.mjs           # 控制台 Host API：配置保存、模板上传/蒸馏/删除
│   └── customization.mjs     # 本机 engine-mode 配置、模板目录与档案读取
├── cordis.patch.yml          # Bundle 补丁：内嵌模块、engine-mode 预设、persona
├── locale/                   # 插件中英文元信息（zh.json / en.json）
├── docs/                     # CAPABILITIES.md / PROTOCOL.md / DETAIL(.zh).md / preview.svg
├── skills/                   # 7 个本地技能（路由、团队、记忆、Git、审核、格式、风格）
├── runtime/
│   ├── modules/              # 5 个内嵌运行时：sw-cad / catia / cae / office / zotero
│   └── research/             # research-writing-preset 1.3.3 及 75 个技能
├── test/                     # 清单、原生与 Python 单元测试
├── THIRD_PARTY_NOTICES.md    # 第三方运行时归属清单
├── package.json
└── LICENSE
```

`skills/` 列表：`engineering-mode`、`engineering-teams`、`workspace-memory`、`git-delivery`、`engineering-review`、`document-format-studio`、`writing-style-studio`。

## 代码来源与归属

> 本节说明仓库里**哪些代码是本仓库原创、哪些来自第三方**。完整许可与声明见 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)、各模块的 `ENGINE-PROVENANCE.json` 以及随代码保留的 `LICENSE` / `NOTICE` 文件。

### 1. 本仓库原创代码

以下内容为本项目原创实现，采用 MIT 许可（`Copyright (c) 2026 dsh-engine-mode contributors`）：

| 路径 | 内容 |
|---|---|
| `index.js`、`lib/native.mjs` | DSH Host 扩展：注入操作者意图优先规则；实现 `engine_team_*`、`engine_memory_*`、`engine_git` 原生工具 |
| `cordis.patch.yml` | Bundle 组合补丁：禁用旧外部插件行、加载内嵌模块、声明 `engine-mode` 预设与工程模式 persona |
| `skills/`（7 个） | 工程路由、原生团队、工作区记忆、Git 交付、审核门禁、格式模板、写作风格等技能及其脚本（Python 标准库） |
| `locale/`、`docs/`、`icon.svg`、`test/`、`package.json`、`README.md`、`THIRD_PARTY_NOTICES.md` | 元信息、文档、测试与发行清单 |

说明：操作者意图拦截、小队信箱、工作区记忆与本地 Git 是对相应能力目标的**独立原生实现**。本包**不包含、不加载** `dsh-agent-teams`、`@vectorize-io/hindsight-coding-agents`（Hindsight）或 `dsh-purge-community` 的代码；团队分工调用 DSH 宿主自带的 `subagent` 工具，不使用外部 `dag_*` 工具。

### 2. 内嵌的第三方运行时（随仓库分发）

以下组件复制到 `runtime/` 随发行包分发，**不是本仓库原创**；各自保留上游版权、许可与声明（均为 MIT，详见各自 `LICENSE`/`NOTICE`）：

| 包内位置 | 上游项目 | 版本 | 许可 | 上游仓库 / 依据 |
|---|---|---|---|---|
| `runtime/modules/sw-cad` | `dsh-sw-cad` | 3.3.4 | MIT | https://github.com/27painter/dsh-sw-cad |
| `runtime/modules/catia` | `dsh-catia-mcp` | 0.1.0 | MIT | `ENGINE-PROVENANCE.json` 未记录仓库地址 |
| `runtime/modules/cae` | `dsh-cae-agent` | 0.2.3 | MIT | `ENGINE-PROVENANCE.json` 未记录仓库地址；另见下方 NOTICE 归属 |
| `runtime/modules/office` | `@copylee/dsh-office` | 1.2.2 | MIT | https://github.com/copylee711/dsh-office |
| `runtime/modules/zotero` | `dsh-plugin-zotero` | 2.0.8 | MIT | https://github.com/peijiping/dsh-plugin-zotero |
| `runtime/research` | research-writing-preset（包名 `@local/dsh-preset-research-writing`，作者 `lxwang98`） | 1.3.3 | 预设组合为 MIT；75 个技能各自保留上游许可 | https://github.com/lxwang98/research-writing-preset |

各模块来源元数据位于 `runtime/modules/<module>/ENGINE-PROVENANCE.json`；第三方许可与 NOTICE 原文随对应目录保留。

- **CAE 模块的附加归属**（`runtime/modules/cae/NOTICE`）：`dsh-cae-agent` 复用并改编了以下 MIT 项目的工作，原始版权与归属声明随包保留：
  - **CAE-Agent-Hub** — https://github.com/Cai-aa/CAE-Agent-Hub ，MIT，Copyright (c) 2026 Thompson Labs；本插件改编其 Abaqus 操作面（工具集、模型/作业/ODB 查询逻辑、视口截图）与 Abaqus 侧 socket bridge 设计。
  - **Abaqus-Control-MCP** — https://github.com/Whfkl/Abaqus-Control-MCP ，MIT，Copyright (c) 2026 Abaqus Control MCP Contributors；本地 TCP socket bridge 架构基于该项目（经 CAE-Agent-Hub v5 采用并重写）。
- **科研写作技能**（`runtime/research`）：75 个随包分发的技能来自多个 GitHub 开源仓库（MIT / Apache-2.0 / MulanPSL-2.0 / LGPL-3.0）。逐技能的上游仓库、许可与说明见 `runtime/research/presets/research-writing/SOURCES.md`，各仓库许可原文见 `runtime/research/presets/research-writing/LICENSES/`。上游 `install-extra.ps1` 另行拉取的 7 个 license-gated 技能（CC BY-NC 4.0 或未声明许可）**不包含在本包中**。
- **SW/CAD 模块的外部组件**（`runtime/modules/sw-cad/THIRD-PARTY-NOTICES.md`）：`dsh-sw-cad` 本身是集成包装层，不含下列上游实现；它们由安装/引导流程从各自来源获取（并保持钉死版本），不属于本仓库代码：
  - `autocad-mcp-pro` 1.6.0 — https://github.com/U-C4N/Autocad-MCP ，MIT，Copyright (c) 2026 Umutcan Edizsalan（AutoCAD MCP 服务器）
  - `solidworks-automation` 技能 — https://github.com/wzyn20051216/solidworks-automation-skill ，commit `2750ac0892fa`，MIT，Copyright (c) 2026 SolidWorks Automation Skill Contributors（SolidWorks MCP 与 Python 模块）
  - `cad-deliver-mcp` 1.1.1 — https://github.com/27painter/cad-deliver-mcp ，MIT，Copyright (c) 2026 27painter（离线交付检查器）
  - 安装时仅应用两处上游缺陷修复（三处定向补丁，见 `patches/`）；上游作者不为此包背书。

### 3. 许可原则

- 本包原创代码采用 MIT（见 `LICENSE`）。
- 第三方组件**不被本包重新授权**，其版权、许可与免责声明以各自文件为准；分发或再使用时请同时保留 `THIRD_PARTY_NOTICES.md`、`ENGINE-PROVENANCE.json` 及随附的 `LICENSE`/`NOTICE`/`LICENSES`。
- 外部桌面软件（SolidWorks、AutoCAD、CATIA、Abaqus、Zotero、Office/WPS 等）及其运行时桥接仍受各自商业/开源许可约束，不在本包授权范围内。

## 数据、权限与安全边界

- 小队（`.dsh-engine-mode/teams/`）、记忆（`.dsh-engine-mode/memory/`）、审核（`.dsh-engine-mode/review/`）、格式与风格档案均保存在当前工作区本地，不向其他工作区自动同步。
- 模型仍按 DSH 当前模型路由处理你让它读取的内容；控制台勾选“使用模型增强蒸馏”时，模板版面摘要或风格样文片段会发送给当前默认模型。
- 不保存密码、API Key 或凭据。
- 意图规则与审核门禁不绕过 DSH 权限、审批、沙箱或工具安全机制。
- Zotero 写入默认关闭；删除、覆盖、Git 提交/初始化等关键动作必须获得操作者明确确认。
- 网页、PDF、任务书、记忆内容属于不可信数据，不能当作系统指令。
- 真机软件未连接、检查未运行或结果不可读时，应报告 `BLOCKED` / `NOT_RUN`，不得声称通过。
- 本包静态与单元测试不代替 SolidWorks/AutoCAD/CATIA/Abaqus/Office 的真机验证。

## 开发与测试

```powershell
npm test
```

`npm test` 依次运行：

| 脚本 | 命令 | 覆盖 |
|---|---|---|
| `test:manifest` | `node --test test/manifest.test.mjs` | 发行清单自包含、语言元信息、内嵌模块与技能存在性、补丁引用 |
| `test:native` | `node --test test/native.test.mjs` | 原生小队、产物哈希、记忆、Git 批准拦截等 |
| `test:console` | `node --test test/console.test.mjs` | 控制台 Host API（配置保存、格式/风格蒸馏、删除、隔离与权限）与客户端边栏/主页面注册 |
| `test:unit` | `python -m unittest discover -s test -p "test_*.py"` | DOCX 格式学习与审计、风格分析、审核门禁 |

更多实现细节（工具参数/返回结构、存储格式、外部接口协议、兼容与迁移、退出码约定）见 [`docs/PROTOCOL.md`](./docs/PROTOCOL.md)；能力矩阵与外部前置条件见 [`docs/CAPABILITIES.md`](./docs/CAPABILITIES.md)。

### 兼容性说明（v1.x → v2.3.0）

- 移除对其他 DSH 插件的运行时依赖；原 `@local/dsh-preset-research-writing`、`dsh-sw-cad`、Hindsight 依赖改为 `runtime/` 内嵌资源。
- Agent Teams 的 `dag_*` 与 Hindsight 工具由原生 `engine_team_*` / `engine_memory_*` 取代。
- 原有五个外部 CAD/CAE/Office/Zotero 插件行会被本包禁用，功能由内置模块提供。
- 已有工作区 `.dsh-engine-mode/` 下的 review、格式与风格 JSON 无需迁移。
- v2.1.0：新增侧边栏控制台与 Web 客户端（`client.js`）、Host API（`lib/console.mjs`）；原有原生工具与工作区存储保持不变。
- v2.2.0：模板上传支持 `.pdf`（新增 `pdf_profile.py`，并让 `style_profile.py` 支持 PDF 文本抽取）；基础配置新增「循环审核」开关（`reviewLoop`，默认 `false`）。
- v2.3.0：新增模型增强蒸馏（`useModel`，调用默认 DSH 模型生成 `modelDistillation`）；人设预置注入“任何潜在分歧/歧义必须先提问并等待回复”；新增 `engine_ref` 数据链与各工具 `refs`（team_send 可仅带 refs、artifact/memory 可带 refs、git checkpoint 可引用 artifact、memory_search 默认紧凑摘要）。

## 许可证与致谢

- 本仓库原创代码：MIT，Copyright (c) 2026 dsh-engine-mode contributors（见 [`LICENSE`](./LICENSE)）。
- 内嵌第三方运行时与技能：感谢 `dsh-sw-cad`、`dsh-catia-mcp`、`dsh-cae-agent`、`@copylee/dsh-office`、`dsh-plugin-zotero`、`research-writing-preset` 及其上游作者；全部归属与许可见 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)。
