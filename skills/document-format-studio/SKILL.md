---
name: document-format-studio
description: Learn, distill, edit, and audit DOCX paper-format templates, and extract approximate layout profiles from PDF templates. Use for school or journal templates, page margins, Word styles, fonts, spacing, indentation, and format compliance.
---

# Document format studio

把参考 DOCX 转成可审查、可修改、可复用的 JSON 格式档案。DOCX 脚本只使用 Python 标准库，直接解析 OOXML；PDF 参考文件由 `scripts/pdf_profile.py` 提取近似的页面与字体布局（需要 Python 安装 `pymupdf` 或 `pypdf`）。真实 Word 排版修改优先通过 Office 插件完成。

## 工作流

1. **明确权威来源**：操作者指定模板 > 学校/期刊文件 > 已确认的历史档案 > 通用默认。不要让通用默认覆盖模板。
2. **学习/蒸馏**：对参考文件执行 `learn`，保存到工作区，例如 `.dsh-engine-mode/profiles/journal-format.json`。
3. **修改档案**：操作者要调整模板时，用一次或多次 `update --set` 修改明确字段；JSON 值可写数字、对象或带引号字符串。
4. **应用**：目标 DOCX 已打开或需要可靠 Word 排版时，用 `office_read` / `office_help` / `office_edit` 的 `style_format`、`page_setup` 等操作落实档案。修改前备份，只改授权范围。
5. **审计与视觉复核**：对保存后的 DOCX 执行 `audit`。脚本审计 OOXML 样式和节设置；再用 `office_render` 检查分页、表格、图题、目录和实际视觉效果。两者不可互相替代。

在本技能目录下运行（也可使用脚本绝对路径）：

```powershell
python scripts/docx_profile.py learn reference.docx --output format-profile.json
python scripts/docx_profile.py update format-profile.json --set 'sections.0.margins.left=1440' --set 'styles.Normal.rPr.sz=24'
python scripts/docx_profile.py audit candidate.docx --profile format-profile.json --output format-audit.json
```

`audit` 退出码：0 表示所覆盖字段一致，1 表示存在差异，2 表示输入或解析错误。通过仅代表脚本覆盖的 OOXML 字段通过，不代表内容、分页或学校全部要求合格。

## PDF 参考模板

当操作者只提供 `.pdf` 模板时，用 `scripts/pdf_profile.py learn` 生成 `kind: "pdf-layout"` 的近似布局档案：

```powershell
python scripts/pdf_profile.py learn reference.pdf --name school-template --output format-profile.pdf.json
```

- PDF 没有 OOXML 样式 ID：档案只记录逐页页面尺寸、文本块最小外接边距、字体/字号/粗斜体聚合与文本行数，用于大致对齐版式，不能替代 `docx_profile.py audit` 的逐字段审计。
- `docx_profile.py update/audit` 面向 DOCX OOXML 档案；不要把 PDF 布局档案当作 OOXML 档案去审计 DOCX 候选。
- 扫描版 PDF 没有可提取文本时会报错；请改用可复制文本的 PDF 或原始 DOCX。

## 档案内容

- `docDefaults`：文档默认段落与字符属性。
- `styles`：样式 ID、类型、名称、继承关系、对齐、间距、缩进、字体、字号、粗斜体和颜色。
- `sections`：页面宽高、方向和页边距，单位为 OOXML twips。
- `styleUsage`：参考文档中的样式使用计数，仅用于分析，不作为审计硬约束。

常见字号换算：`w:sz` 是半磅，24 = 12 pt，21 = 10.5 pt。页面与页边距单位是 twips，1440 = 1 英寸。

## 限制

- 不处理 `.doc`、`.docm` 或加密 DOCX；先让操作者转换为普通 `.docx`。
- 不虚构无法从 OOXML 读取的排版规则。学校要求还包含封面、页眉、目录、图表、参考文献等时，逐项建立验收清单。
- 档案只存来源路径、哈希和格式数据，不复制正文。
