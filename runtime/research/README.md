# 科研写作模式 · DSH Agent 预设（research-writing）

一个把 **75 个学术技能**（另有 7 个按许可要求由脚本拉取）整合在一起的 DeepSeek Harness
Agent 预设。装上它，会话里的 Agent 就是一名科研写作助手：会检索真实文献、会精读与做结构化
笔记、会写英文期刊论文、会写中文毕业论文、会按目标期刊/学校要求排版与套引用格式，并且被写死
了「不许编造文献」的硬规则。

> **这是 Agent 预设，不是 Skill。**
> `cordis.patch.yml` 定义一个 Agent 的身份（persona）、工具面与技能目录；`presets/research-writing/skills/`
> 下的技能是这个 Agent 按需加载的能力包。

- 预设 id：`research-writing`
- 显示名：**科研写作模式**
- 技能：82 个（仓库直接分发 75 个，`install-extra.ps1` 拉取 7 个）
- 覆盖：选题 → 文献检索 → 精读 → 综述 → 英文期刊论文 / 中文毕业论文 → 引用格式 → 投稿 → 审稿回复

## 它和「普通对话」有什么不一样

| | 普通会话 | 装上这个预设之后 |
|---|---|---|
| 文献 | 模型凭记忆报文献，容易编 | 只允许来自 `scholar-kit` / `paper-search-pro` / `multi-source-paper-search` 的真实检索结果，引用必须带 DOI / PMID / arXiv ID |
| 写作 | 一次生成一大段 | 先确认选题与检索策略 → 证据表 `evidence.csv` → 分节写作 → 自查清单 |
| 格式 | 泛泛地「按 APA 格式」 | GB/T 7714-2015、APA-7、MLA、Chicago、BibTeX、RIS 都有对应技能与导出脚本 |
| 排版 | 每次重新交代字号行距 | 中文期刊版 DOCX 默认 A4、楷体/Times New Roman、小四、1.5 倍行距；目录静态无书签，标题/表格不用 keepNext（无黑方块），表格整表不跨页，参考文献 10.5 pt；交付前跑 `docx_layout_gate.py`，黑方块/三线表/交叉引用不过就不许导 PDF |
| 语种 | 中英混杂 | 英文期刊论文按目标期刊语料适配；中文毕业论文按学校模板与中文行文习惯 |
| 改稿/返工 | 覆盖原稿，或堆 `_v2`、`_v3`；改动说不清 | 默认覆盖同名成品，覆盖前另存 `.bak-<日期>`；改既有 DOCX 先勘查样式与目录，只改约定文本，数字/引用/目录页码逐项机检，静态目录用 `docx_static_toc.py` 回填，交付附修改说明 |

## 技能地图（按科研阶段）

| 阶段 | 代表技能 |
|---|---|
| 入口路由 | `research-writing-overview`（原创总览：把下面这些技能按阶段串起来） |
| 选题 | `academic-researcher`、`paper-bootstrap`、`hypothesis-generation`、`research-paper-writing` |
| 文献检索 | `scholar-kit`（CNKI + OpenAlex + Semantic Scholar + arXiv + NSSD + DBLP + BASE）、`paper-search-pro`、`multi-source-paper-search`、`literature-harvest`、`arxiv-lookup`、`paper-lookup`、`research-lookup` |
| 精读笔记 | `paper-analyzer`、`paper-reading-skill`、`deeppapernote`、`paper-analyzer-nature`、`scientific-critical-thinking` |
| 综述写作 | `literature-review`、`literature-review-zh`、`systematic-review-screener`、`review-article-architecture` |
| 中文毕业论文 | `chinese-thesis-workbench`、`thesis-writer-zh`、`humanities-thesis`、`dissertation-polisher-zh`、`chinese-reference-formatter`、`deai-academic-zh` |
| 英文期刊论文 | `academic-paper`、`academic-pipeline`、`nature-paper-workflow`、`paper-spine`、`write-scientific-manuscript`、`academic-writing`、`journal-adapt-writing`、`scientific-writing` |
| 引用与核对 | `citation-verifier`、`claim-source-verification`、`fetch-bib`、`wenxian`、`citation-management`、`apa-referencing` |
| 图表与投稿 | `figure-planner`、`nature-figure`、`venue-templates`、`submission-audit`、`latex-paper-skills` |
| 审稿与回复 | `paper-review-pipeline`、`manuscript-review-skill`、`AI-research-feedback`、`rebuttal-response`、`peer-review` |
| 去 AI 味 | `humanizer`、`humanize-academic-writing`、`deai-academic-zh`、`anti-defensive-writing` |

完整清单（82 个，含上游仓库与许可证）见 [`presets/research-writing/SOURCES.md`](presets/research-writing/SOURCES.md)。

中文期刊版 DOCX 的完整排版规范（页面、字体字号、表格、参考文献、静态目录、构建流程、验收清单）见
[`journal-docx-format.md`](presets/research-writing/skills/research-writing-overview/references/journal-docx-format.md)；
人设的「论文类型默认规范」已带硬约束，日常不必重新交代字号与行距。
英文版 DOCX 的默认字体（Times New Roman）、首行缩进 0.5 英寸与同样的静态目录流程，见同一份 reference 的第 10 节。

全部写作要求（三条铁律、工作流程、语言文风、各文种默认规范、引用核验、**既有 DOCX 改写与静态目录回填**、质量门与安全）合成一张可检查的清单，见
[`writing-requirements.md`](presets/research-writing/skills/research-writing-overview/references/writing-requirements.md)。
它和 `cordis.patch.yml` 的人设是同一套要求的两种粒度：persona 是每轮都在上下文里的硬约束，这份表是展开说明与验收表。

## 安装

前置：一份能正常启动的 DeepSeek Harness（DSH 0.2.x）。本预设不引入新的第三方 npm 包，用的都是
DSH 自带插件（人设、文件读写、命令行、技能、计划模式、子代理、压缩等），只是按科研写作场景重新组合，
另加一套人设与技能库。

### 方式一：clone 到本地，用 link 安装（推荐，可改可更新）

```powershell
# 1. 克隆到任意目录（这里放 D:\dsh-bundles，你也可以放别处）
git clone https://github.com/lxwang98/research-writing-preset.git D:\dsh-bundles\research-writing-preset

# 2. 补齐 7 个因许可原因未入库的技能（需要 git + 能访问 github.com）
powershell -ExecutionPolicy Bypass -File D:\dsh-bundles\research-writing-preset\install-extra.ps1
```

然后在 DSH 会话里让 Agent 执行：

```
plugin_manager install_bundle target="link:D:\dsh-bundles\research-writing-preset"
```

或者直接用 CLI（路径换成你的克隆位置）：

```powershell
dsh plugin install "link:D:\dsh-bundles\research-writing-preset" --profile desktop
```

重启 DSH，新建会话时在预设选择器里选 **科研写作模式**。

### 方式二：直接从 GitHub 装（不含那 7 个技能）

如果你的 DSH 支持 `github:` 协议的 bundle：

```
plugin_manager install_bundle target="github:lxwang98/research-writing-preset"
```

装完只有 75 个技能。要补那 7 个，需要把 `install-extra.ps1` 指向已安装的包目录
（在 `%USERPROFILE%\.dsh\profiles\<profile>\node_modules\@local\dsh-preset-research-writing`），
且**每次重装都会被覆盖**，所以长期使用建议走方式一。

### 方式三：没有 git

仓库页面 → 绿色 **Code** → **Download ZIP** → 解压 → 把文件夹放到任意位置 →
把 `install-extra.ps1` 跑一遍（或跳过）→ 用上面的 `plugin_manager install_bundle` 指向该目录。

### 装完怎么用

1. 新建会话时选 **科研写作模式**（`research-writing`）。列表里没有就重启一次 DSH。
2. 开场先说清四件事：**论文类型**（英文期刊 / 中文毕业论文）、**学科**、**目标期刊或学校**、**已有材料**（数据、实验记录、初稿）。
3. 让 Agent 先加载 `research-writing-overview`（人设已把这一步写进工作方法），它是「阶段 → 技能」路由表。
4. 检索链默认 `scholar-kit`，交叉校验用 `paper-search-pro` / `multi-source-paper-search`；引用落地前用
   `citation-verifier` / `fetch-bib` / `wenxian` 核对 DOI、PMID、arXiv ID。
5. 中文毕业论文：`chinese-thesis-workbench` → `thesis-writer-zh` / `humanities-thesis` →
   `chinese-reference-formatter`（GB/T 7714-2015）→ `deai-academic-zh`。
6. 英文期刊：`academic-pipeline` → `academic-paper` / `nature-paper-workflow` → `venue-templates` →
   `submission-audit` → `rebuttal-response`。

## 仓库内容与许可边界

本仓库**只直接分发可以再分发的内容**：

| 内容 | 是否入库 | 说明 |
|---|---|---|
| `cordis.patch.yml`、`package.json`、`lib/`、`tools/`、`install-extra.ps1`、`README.md` | ✅ | 本项目的组合、脚本与文档，作者原创（MIT） |
| `presets/research-writing/skills/research-writing-overview/` | ✅ | 原创入口技能（阶段路由 + 反编造规则） |
| 74 个上游采用宽松许可的技能 | ✅ | MIT 70 / Apache-2.0 2 / MulanPSL-2.0 1 / LGPL-3.0 1，各带上游许可原文 |
| 7 个非宽松/无许可技能 | 由 `install-extra.ps1` 拉取 | CC BY-NC 4.0 ×5（Imbad0202 的论文流水线）、上游未声明许可证 ×2 |

入库技能的上游许可统计（以 `presets/research-writing/LICENSES/` 原文为准）：

| 许可 | 数量 | 代表 |
|---|---|---|
| MIT | 70 | `scholar-kit`、`nature-paper-*`、`paper-spine`、`chinese-thesis-*` |
| Apache-2.0 | 2 | `paper-search-pro`、`paper-reader` |
| MulanPSL-2.0 | 1 | `thesis-writer-zh` |
| LGPL-3.0 | 1 | `wenxian` |
| 原创 | 1 | `research-writing-overview` |

未入库、由 `install-extra.ps1` 拉取的 7 个：`academic-paper`、`academic-pipeline`、`deep-research`、
`paper-review-pipeline`、`systematic-review-screener`（CC BY-NC 4.0，仅限非商业用途）、
`apa-referencing`、`paper-polish-sentence-bank`（上游未声明许可证，仅供个人研读）。

## 目录结构

```
research-writing-preset/
├─ package.json                  # 包名 @local/dsh-preset-research-writing；dsh.bundle.patch 指向 patch
├─ cordis.patch.yml              # 预设声明：persona + 工具面 + 技能目录
├─ lib/index.js                  # 空 ESM 入口（保持模块解析路径正常）
├─ install-extra.ps1             # 拉取 7 个未入库技能
├─ tools/
│  ├─ build-from-sources.py       # 从上游 clone 重建 skills/ 的脚本（映射表在文件顶部）
│  ├─ skill-overview.md           # 原创入口技能的正文
│  └─ overview-files/             # 原创入口技能的 references 与 scripts 源件（build 时复制到 presets/）
├─ LICENSE                        # MIT（只覆盖作者原创部分）
└─ presets/research-writing/
   ├─ skills/<kebab-name>/SKILL.md    # 一层目录一个技能
   ├─ skills/research-writing-overview/references/
   │  ├─ writing-requirements.md      # 写作要求总表（铁律、文风、各文种、返工、质量门）
   │  ├─ journal-docx-format.md       # 中文期刊版 DOCX 排版规范
   │  ├─ thesis-midterm-docx.md       # 学位论文/中期考核表：表单版式、背景章配图密度、文献图授权
   │  └─ citation-crossref-docx.md    # 正文 [n] 与文献表的交叉引用做法
   ├─ skills/research-writing-overview/scripts/
   │  ├─ numeral_lint.py              # 纪年/数字体检：〇、○、全角数字、纪年混用
   │  ├─ docx_three_line_table.py     # 表格改三线表：顶/底同粗、栏目线更细
   │  ├─ docx_cite_xref.py            # 正文 [n] 与参考文献建立交叉引用（编号自动重排）
   │  ├─ docx_toc_black.py            # 目录强制黑色：摘掉蓝色 Hyperlink 字符样式
   │  ├─ docx_static_toc.py           # 改稿后回填静态目录页码、检查孤行标题
   │  └─ docx_layout_gate.py          # 黑方块/三线表/外层表门禁
   ├─ SOURCES.md                      # 每个技能的上游仓库、许可证与用途
   └─ LICENSES/<owner>__<repo>.txt    # 上游许可原文
```

技能目录**只扫描一层**：`<root>/<name>/SKILL.md` 或 `<root>/<name>.md`。新增技能直接建目录、
写 `SKILL.md`（frontmatter 必须有 kebab-case `name` 与 `description`），重启 DSH 即生效，
不需要改 patch。

## 排版体检脚本

排版规范里有几类错误光靠人设约束拦不住，所以做成了脚本（`presets/research-writing/skills/research-writing-overview/scripts/`）：

- **纪年写成 `一九二O年`**。根因不是模型把「零」打错，而是它选了 U+3007「〇」——楷体下就是一个裸圆环，和拉丁大写 O 无法区分。`numeral_lint.py` 扫 `〇`(U+3007)、`○`(U+25CB)、`◯`(U+25EF)、汉字数字旁的拉丁 O、全角数字，并提示汉字纪年与阿拉伯纪年混用；`--fix` 把 `〇`/`○` 换成「零」，另存 `*_fixed`，不动原件。
- **表格不是三线表**。默认样式（`Table Grid`）会给表格加上满格网格和竖线，期刊与学位论文都要三线表：顶线与底线同粗、栏目线更细、其余边框去掉。`docx_three_line_table.py` 删 `tblStyle`/`tblLook`、逐行删 `tblPrEx`、逐单元格写 `tcBorders`（默认 1.5 pt / 0.75 pt，`--thick`/`--thin` 可改），1×1 排版外层表自动跳过；`--check` 不合规退出码 1。
  这里踩过的坑值得记一笔：Word 会在**更新域或保存时**按默认表样式重刷边框，把三线表变回 0.5 pt 全网格。触发点有三个——`none` 边写了非法的 `w:sz="0"`（整个边框容器被丢弃）、行级 `tblPrEx/tblBorders` 覆盖表级设置、残留 `w:tblLook` 触发条件格式重算。脚本三条都已处理，所以跑过一次脚本的成品，Word 里再按 F9 也不会退回网格。另外**顺序**要对：三线表要在"更新目录"之前跑（改表会改分页，页码是更新目录那一刻的快照），收尾后再 `--check` 复核一次。
- **目录页码整体差一页**。目录的字号行距如果是在 `TOC.Update()` 之后逐段直接设置的，目录会变短、正文上移，而页码不重算。
  修法是把 `TOC 1/2/3` 三个**样式**改好（10.5 pt、单倍行距、段前段后 0、黑色、无下划线）再更新目录；任何会改分页的动作（改表、改图、改行距）都排在最后一次 `TOC.Update()` 之前。
- **目录是蓝色带下划线**。`Unlink()` 把目录域转成静态文本，但每条 run 上还挂着字符样式 `Hyperlink`（`0000FF`）——字符样式优先级高于段落样式，所以改 `TOC 1/2/3` 的颜色压不住它，PDF 里目录整页是蓝的。`docx_toc_black.py` 只对目录段（样式名含 `TOC`/`目录`，或「标题……页码」的引导点行）删掉蓝色字符样式、显式写 `w:color 000000` 与 `w:u none`，正文超链接不动；`--check` 有残留则退出码 1。
- **正文 `[n]` 与文末文献表没有交叉引用**。旧规范第 8 节还要求「`bookmarkStart` 计数为 0」，等于禁止了交叉引用所需的书签。`docx_cite_xref.py` 默认 `--style reffield`：文献条目编号用 `SEQ _refnum` 域 + 隐藏书签 `_Ref<n>`，正文 `[n]`/`[3-5]`/`[6,9]` 用 `REF _Ref<n> \h` 域（版面仍是黑色 `[12]`）。**在 Word 里加一条文献、全选 F9，后面编号和正文引用一起后移**；`--style hyperlink` 是静态备用方案。
- **改稿后静态目录页码对不上，小标题落在页底**。静态目录不是域，改标题文字或句子长短后页码不会自己变；标题落在版心底部、后面正文被推到次页，人翻页时也容易漏看。`docx_static_toc.py` 读取 Word 只读导出的 PDF，逐条比对目录标题与页码，`--check` 有差异退出码 1、`--fix` 写回 docx，并报告页底孤行标题（需要插显式分页符）。它只改页码 run，不把目录插回 TOC 域，格式不会丢；`--no-orphan` 可只看页码。

```powershell
python scripts/numeral_lint.py 稿件.docx
python scripts/docx_three_line_table.py 稿件.docx --check
python scripts/docx_cite_xref.py 稿件.docx --check
python scripts/docx_toc_black.py 稿件.docx --check
python scripts/docx_static_toc.py 稿件.docx --pdf 稿件.pdf --check   # 不等时加 --fix，再只读导出重跑
```

验收口径随之改了：删的是 `_Toc*` 书签，`_Ref*` 必须保留。详见 `presets/research-writing/skills/research-writing-overview/references/citation-crossref-docx.md`。

## 组合要点（给想改 preset 的人）

`cordis.patch.yml` 是 agent-plane 组合：

- `persona`：中文人设，写死三条铁律（文献只能来自真实检索 / 引用必须带 DOI·PMID·arXiv ID / 区分原文与转述）、
  工作方法、语言文风、工具纪律。
- `skill-filesystem` + `tool-skill`：`customSkillDirs` 用 `!!js` IIFE 解析
  `@local/dsh-preset-research-writing/package.json` 再拼 `presets/research-writing/skills`。
  **必须走 `createRequire(baseUrl).resolve(...)`**：`baseUrl` 是注册表的位置（profile 目录），
  不是 patch 文件所在目录。
- `tool-skill` 的 `catalogDescriptionMaxLength: 300`：82 个技能如果按默认 500 字符展示，
  每轮光技能目录就要吃掉一万多 token。
- `tool-pwsh` / `tool-bash` 按平台互斥启用；`tool-web` 开 search + fetch（抓期刊页与 PDF 必需）。
- 计划模式、压缩、委派各用 `cordis:group` + `isolate`，避免和宿主平面抢服务实例。
- 预设内所有行共享同一个作用域：**不要重复注册同名工具**（例如再写一行 `tool-pwsh`），否则整个预设挂载失败。

## 维护

- 更新预设：`git pull`，然后重启 DSH（link 安装，改动直接生效）。
- 重新生成技能：先把上游仓库 clone 回一个源目录（`<SRC>/<owner>__<repo>`，清单见 `SOURCES.md` 与脚本顶部映射表），
  再跑 `python tools\build-from-sources.py`。脚本按 `RESEARCH_SKILLS_SRC` 环境变量 → `..\_sources` →
  `D:\dsh-bundles\_research\src` 的顺序找源目录。
- 卸载：`plugin_manager remove_bundle @local/dsh-preset-research-writing`。
- 检索类技能依赖 Python 包：`httpx beautifulsoup4 selenium openpyxl python-docx pdfplumber pypdf PyMuPDF pyalex semanticscholar biopython arxiv requests Jinja2 PyYAML`
  （各技能目录下的 `requirements.txt` 有分项清单）。知网抓取首次运行会下载 msedgedriver，并需要你自己的知网登录态。

## 常见问题

**Q：为什么有 7 个技能要另外拉取？**
它们的上游许可是 CC BY-NC 4.0（禁止商业使用）或干脆没有许可证。把它们放进公开仓库再分发有法律风险，
所以改成脚本在你的机器上从上游拉——功能一样，只是不经过这个仓库。

**Q：Agent 还会编文献吗？**
人设里写了硬规则，检索与引用技能也会校验 DOI/PMID/arXiv ID；但最终判断仍在你自己——任何引用落地前，
让 Agent 用它检索到的条目原文对一遍。技能是减少幻觉，不是消除幻觉。

**Q：能只用中文毕业论文那一套吗？**
可以。装上后直接说「我要写中文毕业论文，学校模板是 XX」，Agent 会走 `chinese-thesis-workbench` 那条链，
不碰英文期刊技能。

**Q：我在 Word 里自己加了一条文献，正文编号会乱吗？**
不会，前提是走 `--style reffield`（默认）。文献表编号是 `SEQ` 域、正文引用是 `REF` 域，加完文献在 Word 里
`Ctrl+A` + `F9`（或更新域两次），后面编号与正文引用一起后移。纯文本 `[n]` 或 `--style hyperlink` 不会跟，
那种情况要重跑脚本。手打的新条目也要重跑一次脚本才会变成域，否则会出现两个相同编号。

**Q：三线表的线宽是固定的吗？**
默认顶线/底线 1.5 pt、栏目线 0.75 pt（常州大学等模板的通行值；GB/T 7713.1—2006 只建议三线表，不规定磅值）。
学校模板另有规定就用 `--thick 2.25 --thin 1.5` 覆盖。

**Q：三线表在 Word 里看着对，保存后又变回网格，是怎么回事？**
Word 更新域（`F9`）或保存时会按默认表样式重刷表格边框。`docx_three_line_table.py` 已把三个触发点掐掉
（`none` 边不写 `w:sz="0"`、逐行删 `tblPrEx`、删 `tblLook`），跑过当前版脚本的文件，Word 保存与 F9 都不会刷回网格。**顺序**上只要记住一条：三线表在"更新目录"之前跑（改表会改分页，页码是更新目录那一刻算的），收尾后 `--check` 复核一次。

**Q：目录页码整体差一页，怎么办？**
目录的字号行距如果是在 `TOC.Update()` 之后逐段直接设置的，目录会变短、正文上移，页码却不会重算。改 `TOC 1/2/3` 三个**样式**（10.5 pt、单倍行距、段前段后 0、黑色、无下划线）再更新目录；改表、改图、改行距这类会动分页的动作，都排在最后一次 `TOC.Update()` 之前。

**Q：改了标题或句子以后，目录页码对不上，怎么办？**
静态目录不是域，页码不会自己变。先让 Word 只读导出 PDF，再跑 `docx_static_toc.py 稿件.docx --pdf 稿件.pdf --check`；`--fix` 把页码写回目录段，重新导出后必须再 `--check` 到 0 条不符。它只改页码 run，不插回 TOC 域，字体字号保持原样。列表里另外报出的「孤行标题」——标题落在版心底部、后面没有内容——用显式分页符把它移到下一页，再回填一次页码。

**Q：用这个预设改一份别人给的 DOCX，会不会把格式洗掉？**
不会整篇重建。改既有稿件走 `writing-requirements.md` 第 6 节：先勘查样式、run 结构与目录条目，只改约定文本（摘要、标题、正文），表格、图注、参考文献、英文摘要不动；多 run 段落只改目标 run，「摘 要：」这类加粗标签保留；改标题同步目录文字。数字、统计量、`[n]`、图/表编号和页码逐项机检，原稿另存 `.bak-<日期>` 再覆盖同名文件。

**Q：技能目录会不会太占上下文？**
不会全量加载：人设要求先读 `research-writing-overview` 路由表，再按阶段只加载需要的 2–3 个技能，
目录描述也截断到 300 字符。

## 许可

本仓库作者原创部分（patch、脚本、文档、`research-writing-overview`）采用 MIT，见 [`LICENSE`](LICENSE)。
第三方技能保留各上游许可，见 [`presets/research-writing/SOURCES.md`](presets/research-writing/SOURCES.md) 与
[`presets/research-writing/LICENSES/`](presets/research-writing/LICENSES/)。
