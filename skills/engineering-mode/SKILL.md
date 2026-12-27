---
name: engineering-mode
description: Main router for self-contained engineering tasks using native teams (shared squad member pool), workspace memory, Git, evidence-based delivery, and per-task review.
---

# Engineering mode router

所有 DSH 能力均随 `dsh-engine-mode` 内置，不调用其他插件的 `dag_*`、Hindsight 或 Purge 工具。

## 1. 通用入口

- **强制澄清**：遇到任何可能存在分歧、歧义、不确定、多解或需要取舍的地方，必须先向使用者提问（`ask_user_question` 优先），得到明确回复后再继续任务；不得擅自假设或替使用者做决定。

1. 明确操作者目标、任务书、输入、输出路径、允许修改范围和验收标准。
2. 多步骤任务建立 todo；复杂任务加载 `engineering-teams`（成员来自工作区共享成员池）。
3. 检查所需外部软件/工具是否可用；不可用就报告缺失项，不模拟成功。
4. 按需加载 `engineering-review`、`git-delivery`、`workspace-memory`。
5. 每个阶段保存可回读证据；最终只报告真实执行过的检查。

## 2. 内置工具映射

| 任务 | 内置实现 | 完成证据 |
|---|---|---|
| 小队分工 | 原生 `engine_team_*` + 核心 `subagent`（成员池 `engine_member_*`） | 信箱、artifact 哈希、独立复核 |
| 跨对话承接 | 原生 `engine_memory_*` | 记忆 ID + 当前文件/Git 复核 |
| 本地版本 | 原生 `engine_git` | 差异、验证、提交输出；checkpoint 可用 artifact `refs` |
| 工具数据链 | 原生 `engine_ref` | 紧凑摘要或按需完整记录 |

## 3. 交付安全与回读

- 对现有文件先备份；不覆盖未授权文档。
- 删除、批量覆盖、安装等高风险操作先拦截并获确认。
- “创建成功”不等于“结果正确”，关键任务要求多种独立证据。
- 检查未运行写 `NOT_RUN`，环境不可用写 `BLOCKED`，不得换算成 `PASS`。

## 4. 团队信息互通

- 上游决策用 `engine_team_send` 定向或广播；下游开始先 `engine_team_inbox`。
- 大文件通过 `engine_team_artifact` 登记路径和 SHA-256，返回 `artifact:<teamId>/<name>`；消息可用 `refs` 携带引用而不重复正文，接收方用 `engine_ref` 解析摘要（`detail:"full"` 按需取完整记录）。
- 审查、修复、复验分开；候选变化后重新验证受影响项。
- 队长必须回读成员产物，不能把互不知情的并行输出直接拼接成交付。

## 5. 审核

操作者开启审核后，按 `engineering-review` 绑定任务 ID、任务书与交付物，最终交付必须通过其哈希门禁。

## 6. 成员池与主对话协调（每任务强制）

- 主对话（队长）只负责：①据任务内容生成或复用小队成员；②把具体工作分发给成员（核心 `subagent` + `engine_team_*`）；③汇总并汇报最终成果。不亲自执行实质工作（除非操作者明确要求）。
- 每个任务先 `engine_member_list`：有活跃/待命成员→禁止新建，按需 `engine_member_status` 置 active、其余 standby，用池内成员 `engine_team_create` 组队分发；无可用成员→据任务生成候选、逐个 `ask_user_question` 询问（可先 `engine_member_propose` 校验），同意后 `engine_member_apply` 再组队。
- 任务结束把不需要的成员置 `standby` 待命、不删除。`engine_team_create` 会拒绝池外成员。
