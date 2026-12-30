---
name: engineering-teams
description: Native complex-task team division using DSH subagents and dsh-engine-mode's own team mailbox and artifact tools, without dsh-agent-teams or any external collaboration plugin.
---

# Native engineering teams

本技能使用本插件原生 `engine_team_*` 工具与 DSH 核心 `subagent`，不调用 `dag_*`，不依赖 `dsh-agent-teams`。

## 组队

> 成员来自工作区共享成员池：先 `engine_member_list`。已有活跃/待命成员**禁止新建**，按需 `engine_member_status` 置 active/standby 复用；无可用成员时据任务生成候选、逐个 `ask_user_question` 询问后 `engine_member_apply` 加入。`engine_team_create` 拒绝池外成员。主对话只做协调分发与汇报。

1. 把复杂目标拆成有明确输入、输出和验收标准的角色任务，例如设计、建模、写作、独立审查。
2. 调用 `engine_team_create`，给出稳定 `teamId`、任务标题和成员 ID。成员名使用简短字母/数字/中文标识。
3. 对每个可并行任务调用核心 `subagent`，在任务说明中写入：
   - `teamId` 与该成员自己的 member ID。
   - 任务范围、不得修改的范围、验收标准。
   - 开始时用 `engine_team_inbox` 读取消息。
   - 结论、问题与阻塞用 `engine_team_send` 发给队长或相关成员。
   - 产物用 `engine_team_artifact register` 登记路径和 SHA-256（可选 `refs` 关联记忆/审核/模板档案），返回 artifact ref。
4. 队长用 `engine_team_inbox`、`engine_team_status` 和 `engine_team_artifact list` 汇总。需要返工时发送具体消息并安排新子代理轮次。

## 信息互通

- 定向问题：`engine_team_send {to:"member-id"}`。
- 全员决策：`to:"*"`，主题写“决策 / 单位 / 接口 / 变更”等可检索词。
- 大文件不塞进消息：落盘后登记 artifact（返回 `artifact:<teamId>/<name>`）；消息可用 `refs:["artifact:<teamId>/<name>","memory:<id>"]` 代替重复正文，接收方用 `engine_ref` 按需解析摘要或完整记录。
- 上游变化影响下游时，明确发送变更并重验受影响产物，不把旧结果直接拼接。
- 成员报告是线索，队长仍需用当前文件、CAD/CAE 回读或测试证据复核。

## 审核汇合

操作者开启审核时，独立审查成员用 `engineering-review` 身份清单审查当前候选。审查报告登记为 artifact；修复成员读取后修改，队长重新 `submit` 并复审。成员自述“通过”不能替代门禁。
