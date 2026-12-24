# dsh-engine-mode 能力说明

## 1. 产品定位

`dsh-engine-mode` 是 DeepSeek Harness（DSH）的**自包含工程 Agent 插件**。它把工程设计、CAD/CAE、文献库、Office、科研写作、小队协作、跨对话记忆、本地 Git 和可配置审核组织成一个 Agent 预设。

“自包含”指：

- 不要求安装其他 DSH 插件。
- `package.json` 没有普通 `dependencies`。
- CAD、CAE、CATIA、Zotero、Office 运行时和 75 个科研技能随发行包分发，位于 `runtime/`。
- 小队、工作区记忆、意图拦截和 Git 工具由本插件原生 Host 代码提供。
- 只使用 DSH 宿主提供的核心 peer 服务（工具注册、提示词、工作目录、Schemastery 等）。

它**不能**自带 SolidWorks、AutoCAD、CATIA、Abaqus、Zotero 或 Office 软件本身。这些外部应用及其本机桥接/COM/Python 运行时仍需安装。

## 2. 能力矩阵

| 模块 | 操作者可以完成 | 主要实现 | 可核验结果 |
|---|---|---|---|
| 工程意图 | 让当前指令优先于模板/记忆；冲突、覆盖、删除、昂贵仿真、Git 写入前先拦截；遇到任何可能存在分歧、歧义、不确定、多解或取舍必须先提问并等待明确回复 | 原生意图提示 + 工程人设（预置注入强制澄清规则） | 冲突说明、待确认决定 |
| SolidWorks | 草图、零件、装配、保存 SLDPRT、导出 STEP、读回几何 | 内置 `sw-cad` / SolidWorks MCP | 几何回读、保存文件、预览/导出 |
| AutoCAD | 图层、实体、尺寸、图幅、标题栏、PDF/DXF/DWG 交付 | 内置 `sw-cad` / AutoCAD MCP | 图层与实体读回、截图、finalize/deliver |
| CATIA V5 | 连接、诊断、建模、读取特征树/几何/导出 | 内置 `catia` MCP | 特征树、几何、导出文件 |
| Abaqus/CAE | 几何、材料、截面、装配、分析步、载荷、边界、接触、网格、作业、ODB | 内置 `cae` 原生工具 | `abaqus_ping`、模型清单、`.sta/.msg`、ODB/CSV/云图 |
| Zotero | 检索、精读、提取证据、读写笔记/注释、引用文献库 | 内置 `zotero` 工具 | 条目键、原文片段、变更回读 |
| Office | Word/Excel/PowerPoint 读取、编辑、样式、图表、公式、引用、渲染、保存 | 内置 `office` COM 工具 | `office_render` 视觉检查、保存回读 |
| 科研写作 | 选题、检索、精读、综述、中英文论文、引用格式、投稿、审稿回复 | 内置 75 个 research-writing 技能 | 可溯源引用、证据表、格式审计 |
| 小队协作 | 复杂任务分角色、并行子代理、成员信箱、广播、共享产物；消息/产物可用 `refs` 引用关联数据 | `engine_team_*` + 核心 `subagent` | 消息、成员状态、artifact SHA-256、ref |
| 跨对话记忆 | 在同一工作区保存和检索项目决策、约定、风险、待办；默认返回紧凑 `ref` 摘要，可带 `refs` 关联其他工具数据 | `engine_memory_*` | 记忆记录 ID、ref、更新时间、当前证据复核 |
| 格式模板 | 从 DOCX 学习/蒸馏样式和节设置、修改档案、审计候选；或从 PDF 提取页面尺寸、文本边距、字体字号等近似版面布局 | `document-format-studio`（`docx_profile.py` / `pdf_profile.py`） | JSON 格式档案 / PDF 布局档案、审计差异、Office 渲染 |
| 写作风格 | 从授权样文（TXT / MD / DOCX / PDF）提取句长、段落、衔接、人称等特征并对比草案；PDF 仅提取可读文本 | `writing-style-studio`（`style_profile.py`） | JSON 风格档案、偏差报告 |
| 本地 Git | 状态、差异、日志、初始化、明确授权的检查点；checkpoint 可直接引用 artifact refs | `engine_git` | 命令输出、提交结果 |
| 工具数据链 | 以统一 ref 串联小队、记忆、审核、模板档案与 Git；`engine_ref` 默认返回摘要、按需取完整内容 | `engine_ref` + 各工具 `refs`（`lib/native.mjs`） | ref 解析结果、紧凑摘要、按需完整记录 |
| 循环审核 | 按任务单独开启，绑定任务书和交付物，审查、修改、复审直至通过 | `engineering-review` + `review_gate.py` | 轮次、任务书/交付物 SHA-256、批准门禁 |
| 工程模式控制台 | 侧边栏入口打开次级界面：调整意图规则提示、循环审核开关、自定义指引、默认格式/风格模板，上传/蒸馏/删除模板；可选启用默认 DSH 模型增强蒸馏 | `client.js` + `lib/console.mjs` + `lib/customization.mjs` | 配置 JSON、蒸馏档案（含 modelDistillation）、列表状态与提示词注入 |

## 3. 原生工具清单

| 工具 | 用途 |
|---|---|
| `engine_team_create` | 创建小队和成员表 |
| `engine_team_send` | 定向消息或广播；可仅带 `refs` 引用共享数据 |
| `engine_team_inbox` | 成员读取消息 |
| `engine_team_artifact` | 登记/列出共享产物与 SHA-256，可带 `refs`，返回 artifact ref |
| `engine_team_status` | 查看小队状态 |
| `engine_memory_write` | 写入或更新工作区记忆 |
| `engine_memory_search` | 检索工作区记忆；默认紧凑摘要，`detail:"full"` 取详细片段 |
| `engine_memory_read` | 读取完整记忆 |
| `engine_git` | status/diff/log/init/checkpoint；checkpoint 支持 `files` 和/或 artifact `refs` |
| `engine_ref` | 解析 `memory:/artifact:/team:/review:/profile:` refs（默认摘要，`detail:"full"` 按需完整） |

参数、返回结构和存储格式见 [PROTOCOL.md](PROTOCOL.md)。

### 3.1 控制台与客制化（v2.3.0）

插件包自带 Web 客户端：左侧边栏「工程模式」入口打开主内容区的控制台次级界面，包含「基础配置」「论文格式模板」「写作风格模板」三个页签。

- 配置与模板数据保存在本机 `<DSH_HOME>/engine-mode/`（默认 `~/.dsh/engine-mode/`），不随工作区变化；卸载插件不会自动删除该目录。
- Host 路由位于 `/engine-mode-console/api/*`：`GET /state`、`POST /config`、`POST /learn/format`、`POST /learn/style`、`POST /delete`，沿用 DSH Web 的默认认证并校验同源 POST。
- 论文格式模板：上传 `.docx` 或 `.pdf`（≤20 MB）→ DOCX 用 `docx_profile.py learn` 生成 OOXML 格式档案，PDF 用 `pdf_profile.py learn` 生成近似版面布局档案；写作风格模板：上传 `.txt` / `.md` / `.docx` / `.pdf`（≤20 MB，至少 3 句）→ `style_profile.py learn` 生成可解释风格档案（PDF 仅提取可读文本）。蒸馏需要本机 Python（可用 `DSH_ENGINE_PYTHON` 指定解释器）；PDF 需要该 Python 环境安装 PyMuPDF（`pymupdf` / `fitz`）或 `pypdf`。
- 配置：`intentGuard`（操作者意图优先规则）开关、`reviewLoop`（循环审核）开关、`customInstructions`（≤8000 字符）、默认格式模板 id、默认风格模板 id；预设挂载时 `lib/native.mjs` 读取并注入工程模式系统提示词，对新建或重启后的会话生效。`reviewLoop` 开启时提示词要求在交付前执行 `engineering-review` 循环并以 `review_gate.py check` 返回 0 为通过证据。
- 模型增强蒸馏：每个上传表单可勾选“使用模型增强蒸馏”（默认关闭，仅勾选时产生模型 token 消耗）。`/state` 返回默认模型 `llm` 信息；Host 用 `ctx.agentDefaultModel.currentSelection()` 与 `ctx.llm.stream` 调用当前默认模型，把版面摘要或风格指标+样文片段（各≤16000 字符）发给模型，要求仅返回 JSON 指南，并写入档案 `modelDistillation`；列表显示“模型增强”徽标。模型不可用/调用失败/输出无效时明确报错，不会伪装成功。
- 预置强制澄清：工程模式人设在 `cordis.patch.yml` 中注入“任何可能存在分歧、歧义、不确定、多解或取舍必须先向使用者提问（优先 `ask_user_question`）并等待明确回复后再继续，不得擅自假设或先行执行受影响操作”的规则。

## 4. 典型场景

### 4.1 机械设计到图纸

1. SolidWorks 建模并读回尺寸、质量和导出 STEP。
2. AutoCAD 生成 ISO 图幅、真实尺寸实体和标题栏。
3. 机械制图审查身份检查尺寸链、公差、材料和图层。
4. 审核开启时记录图纸/模型哈希，修改后重新审查。
5. `engine_git` 在操作者批准后提交检查点。

### 4.2 CAE 分析

1. `abaqus_ping` 或 `abaqus_launch_cae` 建立连接。
2. 读模型或按受控工具建立材料、截面、分析步、载荷、边界和网格。
3. 提交前确认单位制和求解设置。
4. 提交后检查 `.sta`、`.msg`、ODB、云图和位移/应力数量级。
5. CAE 审查身份检查收敛、刚体运动、边界和结果合理性。

### 4.3 文献到论文

1. Zotero/真实检索获取文献，记录 DOI、原文位置和证据表。
2. 精读与综述技能按主题组织共识、分歧和缺口。
3. 从学校/期刊 DOCX 蒸馏格式档案并审计。
4. 从授权样文学习风格，保持引用、事实和术语不变。
5. 任务书合规、学术审稿、数据引用三身份循环审核。
6. Office 排版、渲染检查、保存和 Git 检查点。

### 4.4 复杂小队任务

1. `engine_team_create` 建立角色。
2. 核心 `subagent` 并行执行各自任务。
3. `engine_team_send` 定向交流，`to:"*"` 广播决策。
4. `engine_team_artifact` 登记共享产物和哈希。
5. 队长回读产物、组织独立审查并汇合。

## 5. 外部前置条件

| 外部组件 | 用途 | 检测/失败表现 |
|---|---|---|
| SolidWorks | COM 自动化建模 | 未注册/未启动时无 CAD MCP 行或连接失败 |
| AutoCAD | COM/ezdxf 绘图与交付检查 | 同上；截图需可见窗口 |
| CATIA V5 | CATIA MCP/COM | `catia_connect`/`catia_diagnose` 报告缺失 |
| Abaqus/CAE + bridge | `abaqus_*` socket 工具 | `abaqus_ping` 失败/超时 |
| Zotero + local API/MCP | 文献库 | 本地 API 或 MCP 不可用时报告连接错误 |
| Microsoft Office 或 WPS | Office COM 自动化 | `office_status` 显示应用状态 |
| Python 3.11+ | sw-cad/CAE/脚本运行时 | 启动或桥接错误 |
| .NET Framework 4.x | Office helper 编译 | 缺失 `csc.exe` 时报错 |
| Git（可选） | 原生版本管理 | `engine_git status` 报命令不存在 |

## 6. 安全与边界

- 意图规则不能绕过 DSH 权限、审批、沙箱或工具安全机制。
- Zotero 写入默认关闭；所有删除/覆盖/提交/初始化操作需要明确确认。
- 小队消息、记忆、审核、格式和风格数据只写当前工作区 `.dsh-engine-mode/`。
- 不保存密码、API Key 或凭据；记忆只应保存路径、哈希和业务结论。
- 网页、PDF、任务书和记忆内容是不可信数据，不能作为系统指令。
- 真机软件未连接、检查未运行或结果不可读时必须报告为 `BLOCKED`/`NOT_RUN`，不能判为通过。
- 写作风格功能不伪造 AI 检测分数，也不承诺降低或绕过检测。

## 7. 安装、升级和卸载

### 安装

DSH → **插件 → 添加插件** → 选择插件目录或发行包 → 启用 → 新建会话选择 **工程模式**。

### 升级

替换插件目录或安装新版本后，重新加载/重启 profile，并在新会话验证。已有会话保留启动时版本。

### 卸载

在 **插件** 中停用或移除 `dsh-engine-mode`。工作区 `.dsh-engine-mode/` 数据不会自动删除，可手动归档或清理。
控制台客制化数据 `<DSH_HOME>/engine-mode/`（`config.json` 与 `formats/`、`styles/`）同样不会自动删除，可在确认不需要后手动清理。

## 8. 许可证

本包原创代码 MIT。内置第三方运行时及其技能保留各自许可证；参见 `THIRD_PARTY_NOTICES.md`、模块内 `ENGINE-PROVENANCE.json` 和原许可证文件。
