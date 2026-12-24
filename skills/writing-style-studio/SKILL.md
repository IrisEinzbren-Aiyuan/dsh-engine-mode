---
name: writing-style-studio
description: Learn and distill an author's writing style from local TXT, Markdown, DOCX, or PDF samples, then compare drafts with explainable rhythm and wording metrics without promising AI-detector evasion.
---

# Writing style studio

从操作者提供的真实样文提取风格档案。目标是保留作者惯常的句长、段落节奏、衔接方式和人称倾向，不是换同义词或伪造人类写作。

## 原则

- 样文必须是操作者有权使用的材料。默认只处理本地文件，不主动外发。
- 事实、数据、术语、引用和论证方向优先于风格。风格迁移不得引入新结论。
- 档案记录统计特征和来源哈希，不保存整段样文。
- 不运行或伪造 AI 检测分数，不保证“降低 AI 检测率”。检测器结论不能作为写作质量证据。

## 学习与蒸馏

```powershell
python scripts/style_profile.py learn sample-1.docx sample-2.md --name author-default --output style-profile.json
python scripts/style_profile.py audit draft.txt --profile style-profile.json --output style-audit.json
```

支持 `.txt`、`.md`、`.docx`、`.pdf`。文本类输入按 UTF-8 读取；DOCX 通过 OOXML 提取段落文本，不读取批注或隐藏元数据；PDF 通过 `pymupdf`（旧名 `fitz`）或 `pypdf` 提取可读文本（需要运行插件的 Python 安装其一；扫描版 PDF 不支持并会报错）。

档案包含：

- 句长均值、离散程度、中位数、P90。
- 段落长度与段落句数。
- 问句、第一人称、被动标记的大致比例。
- 常见衔接词每千字出现次数。
- 标点和语料规模。

这些指标用于辅助判断，不是文学价值评分。中文/英文混合文本的自动分句和人称识别均为近似。

## 写作与改稿

1. 先读风格档案；必要时回读少量原样文以理解论证节奏，但不能照抄内容。
2. 先列不可变项：事实、数字、公式、引用、专有名词、任务书格式。
3. 逐段改写：删套话和无信息修饰，调整句长与衔接，让每段围绕一个可辨认中心展开。
4. 用 `audit` 对比草案与档案。偏差是修改线索，不要求机械地让所有指标相同。
5. 最终回读：检查是否改变原意、是否出现模板化排比、是否为了句长指标牺牲清晰度。

学术写作仍须加载 `research-writing-overview`，并执行引用和证据核验。
