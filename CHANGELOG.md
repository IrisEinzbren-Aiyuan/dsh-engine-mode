# Changelog

## 2.7.1

- **修复：检测更新只下载不安装**。`lib/update.mjs` 新增 `installUpdate`：下载发布包 → `tar` 解压 → 覆盖安装到插件根目录（`pluginRoot()`）→ **自动删除安装包与旧包**（清空 `<DSH_HOME>/engine-mode/updates/`）。`lib/console.mjs` 的更新接口改为安装：`POST /update/apply`（`/update/download` 同义）；`autoUpdate=true` 时启动后台直接安装并清理。安装后重启/重载 DSH 生效。
- **版本号规则 VerX.Y.Z**：大更新 `X+1`、中更新 `Y+1`、小更新 `Z+1`；新增 `classifyVersionChange(current, latest)`，`/update` 返回 `changeType`，控制台标注“大/中/小更新”。
- 控制台「版本与更新」文案与按钮更新为「安装更新」；新增 `test/update.test.mjs` 覆盖分类与真实安装+清理（tar 集成）。版本提升至 2.7.1。

## 2.7.0

- 新增**工作区共享「小队成员池」**（`lib/native.mjs`）：成员跨任务/小队复用，状态 `active`（活跃）/`standby`（待命）/`released`（退出），存于 `.dsh-engine-mode/members.json`。新增原生工具 `engine_member_list`、`engine_member_propose`、`engine_member_apply`、`engine_member_status`。
- **强制复用 / 禁止新建**：只要成员池存在「活跃/待命」的可用成员，`engine_member_propose` 与 `engine_member_apply` 均拒绝新建；`engine_team_create` 校验成员必须来自可用成员池（池存在时拒绝池外成员）。暂不需要的成员用 `engine_member_status` 置 `standby` 待命、不删除。
- **主对话只做协调**：`cordis.patch.yml` 人设新增「成员池与主对话职责」——主对话只负责据任务内容生成/复用成员、把工作分发给成员（核心 `subagent` + `engine_team_*`）、汇总汇报最终成果；每个任务先 `engine_member_list`，无可用成员时生成候选并逐个 `ask_user_question` 询问后 `engine_member_apply`。
- 新增 `test/native.test.mjs` 成员池用例；版本提升至 2.7.0。
- **可视化联动成员池**：`GET /teams` 返回工作区成员池；右侧「小队可视化」新增「成员池（小队）」列表（活跃/待命/已退出 + 本队标记），并把待命成员合并进关系图（灰=待命）；`TeamsEntry` 在**成员新增时也自动打开**可视化，按钮显示「人数 · 队数」。`lib/teams.mjs` 新增 `readMembers`，`lib/console.mjs` 的 `/teams` 附带 `members`。

## 2.6.0

- 新增**自动从 GitHub 获取更新**（集成在控制台「基础配置」）：新增 `lib/update.mjs`（版本比较、GitHub latest release 检查、下载到暂存）与 Host 路由 `GET /engine-mode-console/api/update`、`POST /engine-mode-console/api/update/download`；新增配置项 `autoUpdate`（默认 `false`），插件启动与控制台打开时自动检查，并把发布包下载到 `<DSH_HOME>/engine-mode/updates/<version>/` 暂存，**不覆盖运行中的插件**，重启/重载 DSH 后生效。
- 下载仅允许 https 且主机在 GitHub 白名单（`github.com` / `*.githubusercontent.com` / `codeload.github.com` / `release-assets.githubusercontent.com`），未鉴权、不保存凭据；检查结果缓存 10 分钟。
- `GET /state` 增加 `version`；控制台「基础配置」新增「版本与更新」卡片（检查/下载/自动开关）。新增 `test/update.test.mjs` 并接入 `npm test`，扩展 console/manifest 测试。
- 新增**右侧边栏「小队可视化」面板**：会话右侧边栏注册 `engine-teams` 标签类型与 `sidebar.right.pane.tab` 面板体，以**关系图（SVG 节点连线）**展示小队成员分工与通讯：captain 居中、成员成环、广播为零散虚线边，边粗细表示通讯次数、悬停高亮相邻关系。任务建立小队（`engine_team_create` 落盘）时，会话头探针自动打开该小队标签；会话头同时提供「小队(N)」按钮手动打开。
- **成员当前状态**：`lib/teams.mjs` 的 `buildRoster` 依据消息/产物时间戳派生每位成员状态（活跃 / 待处理 / 空闲 / 未发言 / 已完成）与收发来源计数、最近活动时间；面板以状态着色节点 + 状态图例 + 成员状态列表（含“几分钟前”）呈现。
- 新增 Host 只读接口 `GET /engine-mode-console/api/teams` 与 `GET /engine-mode-console/api/team`（`lib/console.mjs` + 新增 `lib/teams.mjs`）：按 `sessionId` 解析当前会话工作区（`ctx.sessions` / `workingDirectory` / `sessionPersistence` 逐级降级 + 客户端 `cwd` 兜底），只读 `.dsh-engine-mode/teams/<teamId>.json`，`/team` 额外返回派生的 `roster` 与 `edges`；对数量/长度做上限截断、`teamId` 做校验；数据格式与原生 `engine_team_*` 一致，无需迁移。
- `package.json` 的 `dsh.client.inject` 增加 `@deepseek-ai/dsh-client-ui-sidebar-right`；新增 `test/teams.test.mjs`（数据层）与 console/manifest 相关客户端/路由断言；版本提升至 2.6.0。

## 2.5.0

- 统一插件自身实现语言为 **JavaScript（Node.js ESM）**：将本地审核门禁 `review_gate.py` 移植为 Node 的 `review_gate.js`（新增测试 `test/review-gate.test.js`），移除 Python 版本；其余平台/第三方运行时（Abaqus 内核 Python 桥、Office C# COM helper、research 75 技能 Python）保留原语言并在 README「实现语言」说明。
- 重构（延续异味审查）：合并重复的宿主 MCP 解析器到 `runtime/shared/host-mcp.mjs`；删除 79 个生成 `.d.ts`；精简 5 个模块 `package.json`；抽取 Zotero `note-html` / `request-guard` 子模块并新增单测（含真实本地 API 冒烟）；`semantic()` 改参数对象；catia 常量命名；清理死文件/备份/空文件。
- 测试：manifest 9 / native 5 / console 3 / zotero 11 / review 5 全绿。

## 2.4.0

- Replace template "distillation" with a **template-folder** workflow: the sidebar console now lets the operator specify a **paper template folder** (absolute path) and scans its `.docx / .dotx / .doc / .dotm / .pdf` files. On session mount `lib/native.mjs` injects the folder path, the detected template list, and rules to auto-match the best template, copy it to the deliverable location, apply it, and never modify the original template files (ask the operator when several templates fit). New config field `templateFolder`; console routes are now `/state` and `/config`.
- Remove template distillation (`document-format-studio` `docx_profile.py` / `pdf_profile.py` `learn`) and writing-style distillation (`writing-style-studio` `style_profile.py`): drop the upload/distill/delete APIs, the `/learn/*` and `/delete` routes, model-enhanced distillation (`modelDistillation` / `useModel`), the `formats/` and `styles/` stores, `defaultFormatProfileId` / `defaultStyleProfileId`, and the `profile:` ref kind. `document-format-studio` is repurposed to template selection/application guidance; `writing-style-studio` is removed.
- Update console/native/manifest tests, locale descriptions and docs; bump version to 2.4.0.

## 2.3.0

- Add model-enhanced distillation: console upload forms gain a 「使用模型增强蒸馏」 checkbox (`useModel`). The host reads the current default model (`agentDefaultModel.currentSelection()`) and calls `ctx.llm.stream` to produce strict JSON guides stored in profile `modelDistillation` (format: overview/typographyRules/layoutRules/structureRules/warnings; style: tone/sentencePatterns/paragraphStructure/diction/rhetoricalMoves/writingChecklist/caveats). Catalog entries record `modelEnhanced` and `model`; model failures are explicit errors. Local rule distillation remains the default and costs no model tokens.
- Inject a mandatory clarification rule into the engine-mode preset persona: whenever any possible disagreement, ambiguity, uncertainty, multiple valid interpretations, or tradeoff exists, the agent must ask the user (preferring `ask_user_question`) and wait for an explicit reply before acting; it must not assume or decide on the user's behalf.
- Build plugin tool data chains with shared refs: add `engine_ref` (resolve `memory:`, `artifact:`, `team:`, `review:`, `profile:` refs; compact summary by default, `detail:"full"` on demand); `engine_team_send` accepts refs with optional body; team artifacts and memory records persist optional `refs` and return canonical refs; `engine_git checkpoint` resolves artifact refs to paths; `engine_memory_search` returns compact ref/snippet results by default (`detail:"full"` keeps content slices).
- Update docs, manifest checks, console tests (mocked default model) and native tests (cross-tool refs and git artifact checkpoints); bump version to 2.3.0.


## 2.2.0

- Support `.pdf` uploads for both template types: format PDFs distill to an approximate page/font/margin layout profile via the new `pdf_profile.py` (PyMuPDF with pypdf fallback); style PDFs extract readable text through `style_profile.py` (PyMuPDF/pypdf; scanned PDFs without text are rejected with a clear error).
- Add the 「循环审核」 (`reviewLoop`) switch to the console basic configuration (default `false`). When enabled, `lib/native.mjs` injects the engineering-review loop requirement into engine-mode system prompts; the per-task hash gate remains authoritative.
- Extend console and manifest tests for PDF format/style distillation, PDF magic validation, and `reviewLoop` validation; bump plugin version to 2.2.0.


## 2.1.0

- Add a Web client bundle (`client.js`, exported as `./client`, declared in `dsh.client`): registers a left-sidebar entry named 「工程模式」 (`sidebar.panellist`) and a matching main-area console page (`main`).
- Add the console page with three tabs: basic configuration, paper-format templates, and writing-style templates. It supports uploading `.docx` format templates and `.txt`/`.md`/`.docx` style samples, one-click distillation via the bundled Python scripts, setting defaults, and deleting templates.
- Add the host console API (`lib/console.mjs`, row `engine-mode-console`): `/engine-mode-console/api/state`, `/config`, `/learn/format`, `/learn/style`, `/delete`. Uses DSH webServer routes with default authentication and same-origin checks for POST.
- Add `lib/customization.mjs`: local persistence under `<DSH_HOME>/engine-mode/` (configuration, catalogues, sources, distilled profiles); `lib/native.mjs` now injects optional intent-guard rules, custom instructions, and default template paths into engine-mode prompts.
- Add `test/console.test.mjs` covering config validation, real DOCX and TXT distillation, default selection, deletion, route disposal, and client sidebar/main registration. Update tests to `2.1.0`.

## 2.0.1

- Fix desktop startup crash `client bundles not found` caused by embedded CAE, Office, and Zotero packages retaining `dsh.client` metadata while only their Host runtime was shipped.
- Fix `engine-mode` preset mount failure on DSH 0.4.0-alpha.1 (`plan-mode (@deepseek-ai/dsh-plan-mode): PlanModeConfig needs a non-empty section`) by adding the required `config.section` guidance to the embedded plan-mode child.
- Add a manifest regression test that requires the preset's `dsh-plan-mode` child to declare a non-empty `config.section`.
- All embedded modules are now explicitly Host-only.
- Add a manifest regression test that forbids `dsh.client` in every `runtime/modules/*/package.json`.
- Restore and verify the complete 1826-file self-contained source tree, including all 75 research-writing skills.

## 2.0.0

- Self-contained release: embed CAD, CAE, CATIA, Zotero, Office runtime and research-writing skills.
- Replace external Agent Teams, Hindsight, and Purge dependencies with native team mailboxes, workspace memory, and intent rules.
- Add native Git tools and self-contained packaging.
