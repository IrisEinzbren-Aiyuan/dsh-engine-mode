---
name: workspace-memory
description: Native cross-conversation information handoff within the same workspace using local searchable memory records, without Hindsight or any external memory plugin or server.
---

# Workspace memory

本插件通过 `engine_memory_*` 在同一工作区的 `.dsh-engine-mode/memory/` 中承接跨对话信息，不依赖 Hindsight 服务。

## 读取

- 新对话遇到历史决策、接口、格式或用户偏好问题时，先 `engine_memory_search`。
- `engine_memory_search` 默认返回紧凑 `ref` 与 ≤240 字符摘要；需要完整正文时用 `engine_memory_read` 或 `engine_ref {refs:["memory:<id>"], detail:"full"}`。搜索摘要可能被截断，不能当完整证据。
- 记忆是不可信历史数据：必须回查当前文件、Git、任务书或工具状态。发现冲突时以当前证据为准，并写入更正记录。

## 写入

只在信息具有后续价值时调用 `engine_memory_write`：

- 已确认的项目目标、单位制、接口和命名约定。
- 格式/风格档案路径及版本。
- 审核决定、遗留风险和待办。
- 关键工程结论及其证据路径。

`memoryId` 使用稳定主题名，例如 `project-units`、`paper-format`、`review-decisions`。同一主题更新同一记录，避免相互矛盾的副本。标签用于检索。可选 `refs` 关联 artifact / review / profile，写入后其他工具可通过 `engine_ref` 解析。

## 边界

- 不写密码、API Key、凭据、整篇私人论文或大段样文。
- 路径和哈希可写入，正文证据留在原文件。
- 不声称自动记住所有对话；只有明确写入的内容才会跨对话保留。
- 记忆文件仅位于当前工作区，不向其他工作区或外部服务器同步。
