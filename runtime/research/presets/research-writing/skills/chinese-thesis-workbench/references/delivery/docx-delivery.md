# DOCX Delivery

用于将论文源稿转成 `.docx`，或在用户明确选择时填充学校模板副本、局部编辑已有初稿。核心原则是：能复制/编辑就保留原 DOCX 格式，不能复制时再生成结构清晰、素材完整、可复制粘贴的 Word 文档。

## Supported Scope

默认 DOCX 只负责内置格式：

- 题目
- 摘要 / Abstract
- 关键词 / Keywords
- 目录标题或目录占位
- 一级、二级、三级标题
- 正文
- 图题、表题
- 表格
- 公式
- 参考文献
- 致谢
- 附录
- 代码块
- 缺失素材占位

如果学校要求严格模板格式，优先选择 M3 模板副本填充；它复制学校模板文件后只插入或替换文本，仍需用户在 Word 中人工核对目录、封面、图表和页面布局。

## Delivery Modes

- M1 default style generation: creates a new DOCX from Markdown using built-in styles.
- M2 sample style generation: creates a new DOCX from Markdown while applying high-confidence styles from `--sample-analysis`.
- M3 template copy fill: copies a school template DOCX and fills text into the copy. Use this when school formatting fidelity matters most.
- M4 existing draft edit: edits paragraph text in an existing draft with unique anchors.

M3 does not rebuild the table of contents, replace figures/tables, or guarantee every cover-field placeholder will be found. The user should update the TOC in Word and manually verify cover fields, figures, tables, and page layout.

## Default Command

```powershell
python scripts/docx/generate_thesis_docx.py thesis.md output/thesis.docx --image-map image-map.json
```

样文版式贴近生成：

```powershell
python scripts/docx/generate_thesis_docx.py thesis.md output/thesis.docx --sample-analysis paper-context/workflow/sample-docx-analysis.json
```

学校模板副本填充：

```powershell
python scripts/docx/apply_textual_edits.py --from-template school-template.docx --thesis-md paper-output/thesis.md --spec thesis-ai-standard/templates/thesis-ai-spec.yaml --out paper-output/thesis.docx
```

公式默认保留为 LaTeX 文本，便于用户后续手动转 Word 公式：

```powershell
python scripts/docx/generate_thesis_docx.py thesis.md output/thesis.docx --formula-mode latex_text
```

如果用户已经提供渲染好的公式图片，并在 image map 中用公式文本作为 key，可以选择图片模式：

```powershell
python scripts/docx/generate_thesis_docx.py thesis.md output/thesis.docx --image-map image-map.json --formula-mode formula_image
```

生成器不提供学校模板匹配参数。样文版式贴近只是高置信样式值合并，不是模板复刻。学校模板应走 `--from-template` 副本填充路径。

## 三线表

论文里的表一律三线表：顶线与底线同粗、栏目线（表头下那条）更细、其余边框去掉。生成器默认给的是 `Table Grid`（满格网格），所以生成后补一步：

```powershell
python <预设>/research-writing-overview/scripts/docx_three_line_table.py output/thesis.docx
python <预设>/research-writing-overview/scripts/docx_three_line_table.py output/thesis_3line.docx --check
```

默认顶线/底线 1.5 pt、栏目线 0.75 pt；学校模板规定 2.25 pt / 1.5 pt 的，用 `--thick 2.25 --thin 1.5` 覆盖。两行表头用 `--header-rows 2`，栏目线会画在第二行下面。`--check` 应退出码 0（无 `tblStyle`/`tblLook`/`tblPrEx`、insideH/insideV 为 `none`）。1×1 无边框外层排版表脚本会自动跳过，不会把外层框线也变成粗线。

**顺序是"先改表、再算目录"**：改表会改行高与分页，目录页码一旦先算好、表再动，页码就整体错位（实测差 1 页）。所以：`build` → 交叉引用 → **三线表** → Word 里改 `TOC 1/2/3` 样式 → 更新域两次 → 更新目录 → 转静态 → 只删 `_Toc*` → 保存 → 只读打开导出 PDF。脚本已把 Word 重刷边框的三个触发点掐掉（`none` 边不写 `w:sz="0"`、逐行删 `tblPrEx`、删 `tblLook`），所以跑过一次脚本的成品，作者日后在 Word 里按 F9 加文献也不会退回网格；收尾后再跑 `--check` 复核一次即可。

## 引用与参考文献的交叉引用

生成器输出的是纯文本标号 `[12]`。送审版、盲审版以及多数学校的提交要求里，正文标号要能跳到文献表，而且用户往往会在 Word 里继续加文献，所以编号还得跟着变：

```powershell
python <预设>/research-writing-overview/scripts/docx_cite_xref.py output/thesis.docx
python <预设>/research-writing-overview/scripts/docx_cite_xref.py output/thesis_xref.docx --check
```

默认 `--style reffield`：文献表条目写成 `SEQ _refnum` 域（套隐藏书签 `_Ref<n>`），正文 `[n]` 写成 `REF _Ref<n> \h` 域。加完文献在 Word 里 `Ctrl+A` + `F9`（或更新域两次），后面编号与正文引用一起后移。第二条命令应报"未链接 0 / 断链 0"，并给出 REF 域数（= 引用处数字个数）与 SEQ 域数（= 文献条数）。文献表标题不是"参考文献"时加 `--ref-heading`。版式已定稿、不需要自动重编号时用 `--style hyperlink`（静态内部超链接，蓝色下划线）。脚本不改字号、行距、缩进；M1/M3 生成后都能跑。

配合 Word 的收尾顺序：更新目录 → 转静态 → **只删 `_Toc*` 书签**，`_Ref*` 必须保留，否则链接会变成"错误！未定义书签"。

## 目录必须黑色

`Unlink()` 只拆目录域，每条 run 上的字符样式 `Hyperlink`（`0000FF`）还在，而字符样式优先级高于 `TOC 1/2/3` 段落样式 —— 只改段落样式的颜色，目录在 Word 与导出的 PDF 里仍是蓝的。

```powershell
python <预设>/research-writing-overview/scripts/docx_toc_black.py output/thesis.docx -o output/thesis_black.docx
python <预设>/research-writing-overview/scripts/docx_toc_black.py output/thesis_black.docx --check
```

只处理目录段（样式名含 `TOC`/`目录`，或「标题……页码」的引导点行），正文里的超链接不动；`--check` 有残留则退出码 1。跑在「删 `_Toc*` 之后、导出 PDF 之前」；之后再更新目录，蓝色会被重新挂回来。做法、验收命令与已知边界见 `research-writing-overview/references/citation-crossref-docx.md`。

纪年与数字同样在交稿前扫一遍：

```powershell
python <预设>/research-writing-overview/scripts/numeral_lint.py output/thesis.docx
```

`〇`、`○`、`◯`、全角数字的计数都应为 0；纪年写作"一九二零"或"1920"，全篇不要混用。

## Asset Rules

- 截图、图表和公式图片通过 image map 插入。
- Markdown 表格应尽量转成 Word 表格。
- 无法解析为表格时，保留文本或明确占位，不能静默丢失。
- Mermaid / PlantUML / draw.io 源码仍进入附件 DOCX。

## Markdown Cleanup

导出前必须确认正文已经清理掉 Markdown 痕迹，例如：

- `**加粗**`
- `` `code` ``
- `[链接文字](https://example.com)`

这些不能原样进入最终 `.docx`，但 LaTeX 公式源码在 `latex_text` 模式下可以保留。
