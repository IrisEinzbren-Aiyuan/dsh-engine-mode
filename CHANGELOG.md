# Changelog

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
