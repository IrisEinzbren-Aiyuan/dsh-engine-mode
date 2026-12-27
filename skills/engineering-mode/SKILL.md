---
name: engineering-mode
description: Main router for self-contained engineering tasks using embedded SolidWorks, AutoCAD, CATIA, Abaqus, Zotero, Office and research capabilities plus native teams, workspace memory, Git, and evidence-based delivery.
---

# Engineering mode router

所有 DSH 能力均随 `dsh-engine-mode` 内置，不调用其他插件的 `dag_*`、Hindsight 或 Purge 工具。

## 1. 通用入口

- **强制澄清**：遇到任何可能存在分歧、歧义、不确定、多解或需要取舍的地方，必须先向使用者提问（`ask_user_question` 优先），得到明确回复后再继续任务；不得擅自假设或替使用者做决定。

1. 明确操作者目标、任务书、输入、输出路径、允许修改范围和验收标准。
2. 多步骤任务建立 todo；复杂跨专业任务加载 `engineering-teams`。
3. 检查对应外部应用和桥接运行时是否可用。不可用就报告缺少的软件、Python/.NET、MCP 服务或许可，不模拟成功。
4. 按需加载 `research-writing-overview`、`document-format-studio`、`engineering-review`、`git-delivery`、`solidworks-automation`、`autocad-mcp-pro`、`workspace-memory`。
5. 每个阶段保存可回读证据；最终只报告真实执行过的检查。

## 2. 内置工具映射

| 任务 | 内置实现 | 开始前置检查 | 完成证据 |
|---|---|---|---|
| SolidWorks 建模 | `runtime/modules/sw-cad` / SolidWorks MCP | 应用以同一 Windows 用户运行；`sw_search_tools` 发现工具 | 特征/几何读回、保存文件、四视图或 STEP |
| AutoCAD 绘图 | `runtime/modules/sw-cad` / AutoCAD MCP | 应用连接；`search_tools` / `call_tool` | 图层、标注、图幅、截图、`drawing_finalize` / `deliver` |
| CATIA 建模 | `runtime/modules/catia` | `catia_connect` / `catia_diagnose` | 特征树、几何或导出文件读回 |
| Abaqus 仿真 | `runtime/modules/cae` | `abaqus_ping`；必要时 `abaqus_launch_cae` | 模型回读、`.sta`/`.msg`、ODB、云图/CSV |
| Zotero 文献库 | `runtime/modules/zotero` | 本地 Zotero MCP/API；写开关默认关闭 | 条目键、原文证据、变更回读 |
| Office 文档 | `runtime/modules/office` | `office_status/open/read`；已有文件先备份 | `office_render`、`office_save` 回读 |
| 小队分工 | 原生 `engine_team_*` + 核心 `subagent` | 角色、输入、产物与验收标准 | 信箱、artifact 哈希、独立复核 |
| 跨对话承接 | 原生 `engine_memory_*` | 当前工作区 `.dsh-engine-mode/memory` | 记忆 ID + 当前文件/Git 复核 |
| 本地版本 | 原生 `engine_git` | status/diff/log；写操作需批准 | 差异、验证、提交输出；checkpoint 可用 artifact `refs` |
| 工具数据链 | 原生 `engine_ref` | `memory:/artifact:/team:/review:` refs | 紧凑摘要或按需完整记录 |

## 3. 工程安全与回读

- 建模/绘图前固定单位制、坐标系、关键尺寸、材料与输出格式。
- 对现有文件先备份；不覆盖未授权文档，不删除用户特征、注释、文献或 Office 内容。
- `abaqus_run_python`、删除、批量覆盖、作业提交和软件安装按高风险操作处理。
- “创建成功”不等于“结果正确”。关键任务要求多种独立证据。
- 检查未运行写 `NOT_RUN`，环境不可用写 `BLOCKED`，不得换算成 `PASS`。

## 4. 团队信息互通

- 上游决策用 `engine_team_send` 定向或广播；下游开始先 `engine_team_inbox`。
- 大文件通过 `engine_team_artifact` 登记路径和 SHA-256，返回 `artifact:<teamId>/<name>`；消息可用 `refs` 携带引用而不重复正文，接收方用 `engine_ref` 解析摘要（`detail:"full"` 按需取完整记录）。
- 审查、修复、复验分开；候选变化后重新验证受影响项。
- 队长必须回读成员产物，不能把互不知情的并行输出直接拼接成交付。

## 5. 写作与审核汇合

论文或技术报告包含工程结果时，先固定模型/仿真证据，再写作。引用只来自真实检索/Zotero；论文格式套用从操作者指定的“模板文件夹”中匹配模板、复制副本后套用，不修改模板原文件（见 `document-format-studio`）。操作者开启审核后，最终交付必须通过 `engineering-review` 的哈希门禁。

## 6. 成员池与主对话协调（每任务强制）

- 主对话（队长）只负责：①据任务内容生成或复用小队成员；②把具体工作分发给成员（核心 `subagent` + `engine_team_*`）；③汇总并汇报最终成果。不亲自执行建模/绘图/检索/写作等实质工作（除非操作者明确要求）。
- 每个任务先 `engine_member_list`：有活跃/待命成员→禁止新建，按需 `engine_member_status` 置 active、其余 standby，用池内成员 `engine_team_create` 组队分发；无可用成员→据任务生成候选、逐个 `ask_user_question` 询问（可先 `engine_member_propose` 校验），同意后 `engine_member_apply` 再组队。
- 任务结束把不需要的成员置 `standby` 待命、不删除。`engine_team_create` 会拒绝池外成员。
