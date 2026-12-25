---
name: document-format-studio
description: Select and apply a paper-format template from the operator's configured template folder. Use for school or journal templates: match the most suitable template file, copy it to the deliverable location, and apply/fill it with Office tools without modifying the original template files.
---

# Document format studio

从操作者指定的**模板文件夹**中选用论文模板并套用。本技能**不做任何“蒸馏/解析成 JSON 档案”的处理**，只负责“匹配 → 复制副本 → 套用/填充 → 渲染复核”。

## 权威来源
- 操作者明确指定的模板 > 学校/期刊文件 > 通用默认。不要让默认值覆盖操作者指定的模板。
- 模板文件夹的位置由工程模式控制台配置，并会出现在会话系统提示词中；需要最新清单时，可用文件工具重新列出该目录。

## 工作流
1. **匹配**：浏览模板文件夹中的文档模板（`.docx` / `.dotx` / `.doc` / `.dotm` / `.pdf` 等），依据学校/期刊、论文类型、题目与格式要求，选出最合适的一个。若存在多个可能合适的模板且无法确定，先询问操作者。
2. **复制副本**：把选中的模板复制到交付目录并重命名（例如 `论文正文.docx`），**只编辑副本**。严禁修改或覆盖模板文件夹中的原文件；`.dotx` / `.doc` / `.dotm` 需要先另存为普通 `.docx` 副本再编辑。
3. **套用与写作**：在副本上用内置 Office 工具（`office_open` / `office_read` / `office_help` / `office_edit`，含 `style_format`、`page_setup` 等操作）套用样式、页边距、页眉页脚、编号与目录，并按模板结构填入正文。修改原稿前如需变更先备份。
4. **渲染复核**：保存后用 `office_render` 检查分页、页边距、表格、图题、目录与实际视觉效果。

## 限制
- 不处理加密文档；`.doc` / `.docm` / `.dotm` / `.dotx` 先转换为普通 `.docx` 副本再编辑。
- 不虚构无法从模板读取的排版规则。学校要求还包含封面、页眉、目录、图表、参考文献等时，逐项建立验收清单。
- 模板文件夹中的原始模板是**只读来源**，本技能绝不写回或修改它们。
