---
name: git-delivery
description: Native local Git version checkpoints, evidence-based delivery, safe diffs, and handoff using engine_git without any external Git or collaboration plugin.
---

# Git delivery

使用本插件原生 `engine_git` 和当前工作区的本地 Git，不依赖其他插件。

## 只读检查

- `engine_git {action:"status"}`：分支和改动。
- `engine_git {action:"diff"}`：差异统计。
- `engine_git {action:"log"}`：最近 20 条提交。

需要更完整差异时可用 DSH 核心 shell 执行只读 `git diff`。保留用户已有改动，不重置、清理或覆盖。

## 初始化与检查点

- 非 Git 工作区：解释初始化会创建 `.git`，操作者同意后调用 `engine_git {action:"init",approve:true}`。
- 操作者要求检查点时，先核对状态、差异、验证结果和审核门禁。
- 调用 `engine_git {action:"checkpoint",approve:true,message:"...",files:["明确相对路径"],refs:["artifact:<teamId>/<name>"]}`；`files` 可省略，直接用已登记 artifact refs 解析为工作区相对路径，避免重复路径与 token。
- 原生工具拒绝绝对路径和 `..`，不暴露 push/reset/rebase。需要这些操作时另行获得操作者明确指令并用核心 shell 执行。

## 交付记录

交付说明至少包含变更文件、实际运行的检查、未运行项、审核状态和剩余风险。若已提交，附提交输出。跨对话信息通过原生 `workspace-memory` 保存，但当前 Git 与文件证据优先。
