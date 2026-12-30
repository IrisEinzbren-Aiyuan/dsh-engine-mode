# Changelog

## 1.5.0

- **循环审核改为四档滑块**：控制台改用滑块「关 / 宽松 / 适度 / 严格」（配置 `reviewLevel` 0–3）。`关`=不审核；`宽松/适度/严格` 映射到 `review_gate` 的 `--strictness` 1/3/4，档位越高要求角色数与复审轮次越多。
- **运行日志记录所有使用情况**：所有工具调用（原生 + CAD/CAE/Office/Zotero）统一经日志包装，记录工具名、调用方、耗时、参数摘要（自动脱敏 token/password 等）与结果（ok / 非 ok / 抛错）。
- **日志级别改为滑块**：控制台「日志等级」改用滑块「关 / 错误 / 警告 / 信息 / 调试」（配置 `logTier` 0–4，驱动 `logEnabled`+`logLevel`）。
- 默认日志器在未被宿主配置前保持静默（避免测试写入真实用户目录）；`index.js` 挂载时按配置启用。

## 1.4.0

- **小队协作增强（与 persona 一致）**：新增 `engine_team_contract`（验收契约 define/satisfy/list，metric/expected/tolerance/source）、`engine_team_ping`（成员阶段心跳）；`engine_team_status` 现在返回 `roster`（成员状态）与 `unsatisfied`（未满足判据）；`engine_team_inbox` 支持 `since` 增量；`engine_member_apply` 支持 `override=true`（角色不匹配时经同意新建）。
- **CAD 适配器（`lib/capabilities/cad.mjs`）**：改为 `pwsh` 内联执行（不再写 `.ps1 -File`，避免中文路径 GBK 乱码）；SolidWorks 连接改走 ROT 复用或进程启动；新增 `geometry_report`/`verify`/`session` 操作；读操作可指向工作区外只读文件，`save_as` 仍限工作区内且需 `approve=true`。
- **审核门禁**：`review_gate.js result` 新增 `--review <role>=<report>`，严格档（3/4）要求每个角色出具独立报告且报告文件互不相同。
- 预设 persona 更新为含「开工门 / 成员池职责 / 交付汇报清单 / 契约判据」的完整版本。

## 1.3.0

- **分发后环境自适应**：插件启动时重新探测当前机器的宿主运行时（`app.asar` 内的 `@deepseek-ai/dsh-tools` 等）与外部程序路径（node/git/powershell/pwsh/python/py/abaqus/dotnet），写入 `<DSH_HOME>/engine-mode/environment.json`（环境探测缓存）。`defineTool` 改为运行时从宿主 `app.asar` 加载，消除 profile 插件对 `@deepseek-ai/*` 的原生 ESM 解析失败。
- **同名工具兼容**：注册工具前检测同名工具；若其它插件已注册同名工具（如 `office_edit`），则跳过本插件同名工具并记录，其余工具照常注册。
- **运行调试日志**：新增 `<DSH_HOME>/engine-mode/logs/engine-mode.log`（按大小滚动，写日志绝不影响插件运行）+ 可选 stderr 输出；控制台新增「调试日志」卡片，可配置开关/级别/控制台并查看最近日志；新增 `/logs` 接口与配置项 `logEnabled`/`logLevel`/`logConsole`。
- **DSH 0.4.0-rc 兼容修复**：工具参数对象项显式声明 `additionalProperties`，移除非法的 `required: false`，使核心工具在严格 `defineTool` 下可正常激活。

## 1.2.0

- **循环审核严格程度可调（4 档）**：新增配置 `reviewStrictness`（1 宽松 / 2 标准 / 3 严格 / 4 极严）。控制台「行为开关」新增下拉；`lib/customization.mjs` 归一化并 clamp；`/config` 校验 1–4 整数；`lib/native.mjs` 按档位注入提示词并让 `review_gate.js enable --strictness` 生效；`review_gate.js` 对高严格档强制最少角色数与最少复审轮次（3=≥2/≥2，4=≥3/≥3）。
- 移除 README「兼容性说明」旧版本说明与「许可证与致谢」第三方运行时说明两行；新增测试覆盖严格档角色/轮次约束与配置归一化。

## 1.1.0

- **以源生代码复刻五类能力**（零第三方依赖、无 `runtime/` 目录）：新增 `lib/capabilities/` 原生适配器——`zotero.mjs`（Zotero 本机 API）、`office.mjs`（PowerShell COM）、`cad.mjs`（COM 驱动 SolidWorks/AutoCAD）、`cae.mjs` + `lib/abaqus/abaqus_bridge.py`（Abaqus 本机 socket 桥）；新增原创 `skills/research-writing` 技能。共 20 个工具：`zotero_*`(6)、`office_*`(5)、`cad_*`(3)、`cae_*`(6)。
- `index.js` 经 `applyCapabilities` 注册；写/提交/运行需 `approve`，软件/桥不可达返回 `BLOCKED`；仅访问 localhost/本机 COM/本机 socket。
- 新增 `test/capabilities.test.mjs`（纯逻辑 + 注入传输，11 项）；persona、README、CAPABILITIES、PROTOCOL、locale 同步。

## 1.0.0

- 首个版本：自包含 DSH 工程 Agent 预设，原生提供小队协作（工作区共享成员池、主对话只做协调分发与汇报）、会话右侧边栏小队可视化（关系图 + 成员池/状态，建队或新增成员时自动打开）、跨对话记忆、本地 Git、按任务审核门禁、单页侧边栏控制台，以及从 GitHub 自动检查并安装更新（版本号规则 VerX.Y.Z：大 X+1 / 中 Y+1 / 小 Z+1）。
- 全部逻辑仅用 Node.js 内置模块与 DSH 原生 API，零外部依赖，**不随包分发任何第三方运行时**（CAD/CAE/Office/Zotero/科研运行时均已不含）。
