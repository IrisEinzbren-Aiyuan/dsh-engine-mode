---
name: engineering-review
description: Operator-controlled per-task review loops against a task specification, reviewer personas, candidate hashes, revision records, and delivery gating for papers, drawings, CAD models, and CAE results.
---

# Engineering review

审核默认关闭。只有操作者对某项任务明确要求时才启用，不在全局自动打开。

## 状态机

`disabled/pending → in_review → needs_revision → in_review → approved`

每次 `submit` 都计算交付物 SHA-256 并增加轮次。任何交付物变化都会使旧批准失效；`check` 只接受当前文件哈希与批准候选完全一致的状态。

## 操作者控制

操作者说：

- “为任务 `task-01` 开启审核，任务书是 `spec.md`，交付物是……”：执行 `enable`。
- “查看 task-01 审核状态”：执行 `status`。
- “暂停/关闭 task-01 审核”：执行 `disable`，历史保留。
- 新任务不继承旧任务开关，必须单独 `enable`。

默认状态目录为当前工作区 `.dsh-engine-mode/review`。脚本路径以本技能实际安装目录为准：

```powershell
python scripts/review_gate.py enable --task task-01 --spec path/to/spec.md --roles task-compliance,academic
python scripts/review_gate.py status --task task-01
python scripts/review_gate.py submit --task task-01 --artifact deliverables/paper.docx
python scripts/review_gate.py result --task task-01 --verdict fail --report reviews/round-1.md
python scripts/review_gate.py result --task task-01 --verdict pass --report reviews/round-2.md
python scripts/review_gate.py check --task task-01 --artifact deliverables/paper.docx
python scripts/review_gate.py disable --task task-01
```

`check` 返回 0 才表示该任务的当前交付物通过门禁；未启用、未批准、哈希不符、任务书变化或输入错误均不能视为通过。脚本管理状态和证据，不替代模型/专家审查。

## 每轮审查

1. 读任务书，把要求转为编号清单：输入约束、工作范围、交付物、格式、数值/标准、验收方法。
2. `submit` 固化当前候选哈希。
3. 按 [审查身份](references/review-roles.md) 选择至少一个适用身份；论文和图纸不要只用通用语言审查。
4. 审查者输出：结论、逐项结果、阻断/重要/建议问题、精确位置、依据、修改意见和可复核证据。
5. 有阻断或重要问题时记录 `fail`，修改后重新 `submit`。不得只改审查报告而不改候选。
6. 全部必需项通过后记录 `pass`，再运行 `check`。交付摘要列出审核轮次、任务书哈希、交付物哈希和未覆盖项。

## 独立性

- 复杂或高风险任务用核心 `subagent` 和原生 `engineering-teams` 小队进行独立审查。
- 审查报告通过 `engine_team_artifact` 登记路径与 SHA-256，通过 `engine_team_send` 通知修复成员；需要澄清时使用同一信箱定向问答。
- 独立审查结论仍需队长对照任务书和当前候选复核。环境缺失或检查未执行记 `NOT_RUN`，不能记通过。

## 循环边界

持续修改复审，直至确认无误或操作者暂停/关闭。若同一问题连续两轮没有可验证进展、需求互相冲突、所需软件/数据不可用，停止盲循环并请求操作者决策；这属于阻塞，不是审核通过。
