# dsh-engine-mode 能力说明

## 1. 产品定位

`dsh-engine-mode` 是 DeepSeek Harness（DSH）的**自包含工程 Agent 插件**。它把原生小队协作（共享成员池）、小队可视化、跨对话记忆、本地 Git、可配置审核、控制台与 GitHub 自动更新组织成一个 Agent 预设。

“自包含”指：

- 不要求安装其他 DSH 插件。
- `package.json` 没有普通 `dependencies`。
- 不随包分发任何第三方运行时（v3.0.0 起已移除 `runtime/` 的 CAD/CAE/Office/Zotero 运行时与 75 个科研技能）。
- 小队、成员池、可视化、工作区记忆、意图拦截、Git 与更新由本插件原生代码提供。
- 只使用 DSH 宿主提供的核心 peer 服务（工具注册、提示词、工作目录、Schemastery 等）。

它**不使用** SolidWorks、AutoCAD、CATIA、Abaqus、Zotero 或 Office 等外部软件（相关运行时已移除）。

## 2. 能力矩阵

| 模块 | 操作者可以完成 | 主要实现 | 可核验结果 |
|---|---|---|---|
| 工程意图 | 让当前指令优先于模板/记忆；冲突、覆盖、删除、昂贵仿真、Git 写入前先拦截；遇到任何可能存在分歧、歧义、不确定、多解或取舍必须先提问并等待明确回复 | 原生意图提示 + 工程人设（预置注入强制澄清规则） | 冲突说明、待确认决定 |
| 小队协作 | 复杂任务分角色、并行子代理、成员信箱、广播、共享产物；消息/产物可用 `refs` 引用关联数据 | `engine_team_*` + 核心 `subagent` | 消息、成员状态、artifact SHA-256、ref |
| 小队可视化 | 会话右侧边栏面板，展示成员分工、各自产物与成员间通讯（定向/广播）；建立小队时自动打开 | `client.js` + `/teams`、`/team` 接口（`lib/teams.mjs`） | 实时轮询工作区 `.dsh-engine-mode/teams/` 的分工与消息 |
| 小队成员池 | 工作区共享成员池（活跃/待命，跨任务复用）；已有可用成员则禁止新建、无可用才新建；主对话只分发与汇报 | 原生 `engine_member_list/propose/apply/status` + 预设人设规则 | 成员状态、复用/待命、最终成果汇报 |
| 跨对话记忆 | 在同一工作区保存和检索项目决策、约定、风险、待办；默认返回紧凑 `ref` 摘要，可带 `refs` 关联其他工具数据 | `engine_memory_*` | 记忆记录 ID、ref、更新时间、当前证据复核 |
| 论文模板套用 | 从操作者指定的模板文件夹中匹配最合适的模板，复制副本作为基础稿（不修改原模板）；存在多个候选无法确定时先询问 | 控制台「自定义与模板」+ 文件工具 | 匹配的模板、复制的副本 |
| 本地 Git | 状态、差异、日志、初始化、明确授权的检查点；checkpoint 可直接引用 artifact refs | `engine_git` | 命令输出、提交结果 |
| 工具数据链 | 以统一 ref 串联小队、记忆、审核、模板档案与 Git；`engine_ref` 默认返回摘要、按需取完整内容 | `engine_ref` + 各工具 `refs`（`lib/native.mjs`） | ref 解析结果、紧凑摘要、按需完整记录 |
| 循环审核 | 按任务单独开启，绑定任务书和交付物，审查、修改、复审直至通过 | `engineering-review` + `review_gate.js` | 轮次、任务书/交付物 SHA-256、批准门禁 |
| 工程模式控制台 | 侧边栏入口打开次级界面：调整意图规则提示、循环审核开关、自定义指引，指定论文模板文件夹并只读扫描模板 | `client.js` + `lib/console.mjs` + `lib/customization.mjs` | 配置 JSON、模板清单、提示词注入 |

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
| `engine_ref` | 解析 `memory:/artifact:/team:/review:` refs（默认摘要，`detail:"full"` 按需完整） |

参数、返回结构和存储格式见 [PROTOCOL.md](PROTOCOL.md)。

### 3.1 控制台与客制化（v2.4.0）

插件包自带 Web 客户端：左侧边栏「工程模式」入口打开主内容区的控制台次级界面，为**单页分组**布局（行为开关 / 自定义与模板 / 版本与更新），底部统一「保存配置」。

- 配置保存在本机 `<DSH_HOME>/engine-mode/config.json`（默认 `~/.dsh/engine-mode/config.json`），不随工作区变化；卸载插件不会自动删除该文件。
- Host 路由位于 `/engine-mode-console/api/*`：`GET /state`、`POST /config`，沿用 DSH Web 的默认认证并校验同源 POST。
- 模板文件夹：在控制台填写论文模板文件夹的**绝对路径**并保存；保存时校验目录存在，并只读扫描 `.docx / .dotx / .doc / .dotm / .pdf` 模板文件，`GET /state` 返回 `templates` 清单。写作/排版时会话从该文件夹自动匹配最合适的模板、复制副本后套用，**不修改模板文件夹中的原文件**；控制台本身不复制或改写模板文件。
- 配置字段：`intentGuard`（操作者意图优先规则）开关、`reviewLoop`（循环审核）开关、`customInstructions`（≤8000 字符）、`templateFolder`（模板文件夹绝对路径，空串表示不使用）；预设挂载时 `lib/native.mjs` 读取并注入工程模式系统提示词（含模板文件夹路径与当前模板清单），对新建或重启后的会话生效。`reviewLoop` 开启时提示词要求在交付前执行 `engineering-review` 循环并以 `review_gate.js check` 返回 0 为通过证据。
- 预置强制澄清：工程模式人设在 `cordis.patch.yml` 中注入“任何可能存在分歧、歧义、不确定、多解或取舍必须先向使用者提问（优先 `ask_user_question`）并等待明确回复后再继续，不得擅自假设或先行执行受影响操作”的规则。

### 3.2 小队可视化面板（v2.6.0）

- Web 客户端在会话**右侧边栏**注册「小队可视化」标签类型（`engine-teams`）与面板体（`sidebar.right.pane.tab`），以**关系图（SVG 节点连线）**展示小队成员分工与通讯：captain 居中、成员成环、广播为虚线边，边粗细表示通讯次数，悬停高亮相邻关系。
- **成员当前状态**：`lib/teams.mjs` 的 `buildRoster` 依据消息/产物时间戳派生每位成员状态（活跃 / 待处理 / 空闲 / 未发言 / 已完成）与 `sent`/`received`/`artifactCount`/`lastActiveAt`；节点按状态着色，下方「成员状态」列表显示状态点、收发计数与相对时间。
- 自动打开：会话头探针挂载即轮询 `GET /teams`，首帧记录已存在小队（不弹旧队），之后发现新 `teamId`（`engine_team_create` 落盘）时自动在右侧边栏打开该小队标签；会话头同时提供「小队(N)」按钮手动打开。
- 数据接口（只读，沿用 DSH 同源鉴权）：`GET /engine-mode-console/api/teams?sessionId=`、`GET /engine-mode-console/api/team?sessionId=&teamId=`（后者额外返回派生 `roster`、`edges`）；`lib/teams.mjs` 从 `sessionId` 解析当前会话工作区并只读 `.dsh-engine-mode/teams/<teamId>.json`，对数量/长度做上限截断、`teamId` 做校验。数据格式与原生 `engine_team_*` 一致，无需迁移。详见 [PROTOCOL.md §9](PROTOCOL.md)。

### 3.3 自动从 GitHub 获取更新（v2.6.0）

- 控制台「版本与更新」显示当前/最新版本，提供「检查更新」「安装更新」与「自动获取更新」（`autoUpdate`）开关。
- `autoUpdate=true` 时，`engine-mode-console` 插件在启动/打开控制台时检查 `IrisEinzbren-Aiyuan/dsh-engine-mode` 的 latest release，并**下载并安装**（覆盖插件目录）到本机插件根目录，随后**自动删除安装包与旧包**；不覆盖工作区数据，重启/重载 DSH 后生效。
- **版本号规则 VerX.Y.Z**：大更新 `X+1`、中更新 `Y+1`、小更新 `Z+1`；`classifyVersionChange` 标注大/中/小更新。下载仅允许 https 且 GitHub 主机白名单；未鉴权、不保存凭据；检查结果缓存 10 分钟。详见 [PROTOCOL.md §10](PROTOCOL.md)。

### 3.4 小队成员池与主对话协调（v2.7.0）

- 工作区共享「小队成员池」（`.dsh-engine-mode/members.json`），成员状态 `active`（活跃）/`standby`（待命）/`released`（退出），跨任务/小队复用。
- 每个任务先 `engine_member_list`：**已有活跃/待命成员则禁止新建**，按需置 active、其余 standby 复用；**无可用成员**时才据任务内容生成候选、逐个 `ask_user_question` 询问后 `engine_member_apply` 加入。
- 主对话（队长）只负责「生成/复用成员 → 分发任务给成员（核心 `subagent` + `engine_team_*`）→ 汇总汇报最终成果」，不亲自执行实质工作（除非操作者明确要求）。
- 强制点：`engine_member_propose`/`engine_member_apply` 在已有可用成员时拒绝；`engine_team_create` 拒绝池外成员。详见 [PROTOCOL.md §11](PROTOCOL.md)。
- **可视化联动**：右侧「小队可视化」含「成员池（小队）」列表（活跃/待命/已退出 + 本队标记），待命成员并入关系图（灰），成员新增时自动打开，使成员创建与可视化直接对应。

## 4. 典型场景

### 4.1 机械设计到图纸

已移除（v3.0.0 起不再提供 CAD/CAE/Office/Zotero/科研写作能力；见 §1）。

### 4.2 CAE 分析

已移除（同上）。

### 4.3 文献到论文

已移除（同上）。

### 4.4 复杂小队任务

1. `engine_team_create` 建立角色。
2. 核心 `subagent` 并行执行各自任务。
3. `engine_team_send` 定向交流，`to:"*"` 广播决策。
4. `engine_team_artifact` 登记共享产物和哈希。
5. 队长回读产物、组织独立审查并汇合。

## 5. 外部前置条件

| 外部组件 | 用途 | 检测/失败表现 |
|---|---|---|
| Git（可选） | 原生版本管理 | `engine_git status` 报命令不存在 |

v3.0.0 起不再需要任何 CAD/CAE/Office/Zotero/科研运行时或外部桌面软件。

## 6. 安全与边界

- 意图规则不能绕过 DSH 权限、审批、沙箱或工具安全机制。
- 所有删除/覆盖/更新/Git 提交/初始化操作需要明确确认。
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
控制台客制化配置 `<DSH_HOME>/engine-mode/config.json` 同样不会自动删除，可在确认不需要后手动清理。

## 8. 许可证

本包原创代码 MIT。v3.0.0 起不再随包分发第三方运行时；见 `THIRD_PARTY_NOTICES.md`。
