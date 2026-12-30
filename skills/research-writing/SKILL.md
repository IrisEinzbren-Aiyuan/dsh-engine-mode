---
name: research-writing
description: First-party research-writing pipeline (topic -> search -> close reading -> synthesis -> drafting -> citation -> submission), grounded in real Zotero/library evidence via the native zotero_* tools. Use for literature reviews and academic papers.
---

# Research writing router

科研写作一律走真实证据：文献必须来自真实检索或本机 Zotero（`zotero_search` / `zotero_item` / `zotero_children` / `zotero_export`），不得编造文献、数据或结论。核不到的内容一律写 `[待核实]`。

## 阶段与产出
1. **选题与范围**：明确研究问题、边界、目标期刊/学位要求；产出研究问题清单与检索关键词。
2. **检索取证**：用 `zotero_search`（可配合 tag / collection）与本机检索取回真实条目；用 `zotero_item` / `zotero_children` 读元数据与笔记；用 `zotero_export` 导出 bibtex。产出「证据表」（见 `references/evidence-table.md`），每条含条目 key、原文位置、所支持的论断。
3. **精读与批判**：逐篇记录方法、样本、结论、局限，区分共识 / 分歧 / 缺口（见 `references/critical-reading.md`）。
4. **综述与结构**：先提纲与证据映射，再分节写作；每个关键论断绑定证据条目。
5. **写作**：分节草稿，术语与引用保持稳定；数据不足留显式占位，不编造实验、统计量、图表或结论。
6. **引用与格式**：按目标格式生成参考文献（GB/T 7714、APA、IEEE 等，见 `references/citation-styles.md`）；引用与正文一一对应。
7. **投稿与回复**：按期刊要求组织稿件、图表、cover letter 与审稿回复；回复逐条对应审稿意见与改动位置。
8. **审核**：需要时加载 `engineering-review`，把任务书与交付物绑定并循环复审。

## 硬规则
- **不编造**：文献、DOI、页码、数据、图表、结论一律不得杜撰；缺失标注 `[待核实]`。
- **可溯源**：每条引用都能回到 Zotero 条目 key 或原文位置。
- **本地优先**：检索与导出走本机 Zotero；无 Zotero 时报告 `BLOCKED`，不伪造文献库。
- **与模板协作**：若操作者配置了论文模板文件夹，先复制模板副本再套用，不修改原模板。
