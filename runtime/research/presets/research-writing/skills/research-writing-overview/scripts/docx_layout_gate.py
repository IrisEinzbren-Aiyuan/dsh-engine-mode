#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""DOCX 版面门禁（交付前必跑）。

为什么需要它：`w:keepNext`（与下段同页）、`w:keepLines`（段中不分页）、
`w:pageBreakBefore`（段前分页）在 Word / WPS 打开"显示编辑标记"时，会在段落
左侧画一个黑色小方块。用户看到的就是"标题前面有个黑方块"，退货。

根因几乎总在构建脚本里：为了让标题不孤悬页脚，顺手写了
`paragraph.paragraph_format.keep_with_next = True`；或者表格用 keepNext 硬锁。
本脚本把这三类属性当成**硬门**：

  1. `--fix` 先把三类属性从 `word/document.xml` 里全部剥掉（幂等，可重复跑）；
  2. 再检查：三类属性计数必须为 0；
  3. 三线表：内容表顶/底为 single 且 sz>=8、其余边框 none、`none` 边不得带
     `w:sz`、不得有 `w:tblLook`、行级不得有 `w:tblPrEx`；
  4. 内容表必须嵌在 1×1 无边框外层表里，且外层行有 `w:cantSplit`（整表不跨页）；
  5. 交叉引用：每个 `SEQ _refnum` 都要有同名 `_Ref<n>` 书签，每个 `REF _Ref<n>`
     都要指向存在的书签；`_Toc*` 书签应为 0（静态目录）。
  6. 加 `--pdf a.pdf --md draft.md` 时，额外做**孤行标题审计**：如果某页最后一个
     正文块就是标题，说明它掉到页底了，需要在它前面插手动分页符。

用法：
  python scripts/docx_layout_gate.py out.docx
  python scripts/docx_layout_gate.py --fix out.docx
  python scripts/docx_layout_gate.py --pdf out.pdf --md draft/review.md out.docx

退出码：0 通过；1 有硬性问题（黑方块 / 三线表 / 交叉引用 / 孤行标题）。
"""
from __future__ import annotations

import argparse
import re
import sys
import zipfile
from pathlib import Path

from lxml import etree

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
NS = {"w": W}
TAGS_KEEP = ("w:keepNext", "w:keepLines", "w:pageBreakBefore")


def qn(tag: str) -> str:
    prefix, local = tag.split(":")
    return "{%s}%s" % (W, local)


def read_doc_xml(docx: Path) -> etree._Element:
    with zipfile.ZipFile(docx) as z:
        return etree.fromstring(z.read("word/document.xml"))


def write_doc_xml(docx: Path, root: etree._Element) -> None:
    data = etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)
    tmp = docx.with_suffix(".gate.tmp")
    with zipfile.ZipFile(docx) as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            if item.filename == "word/document.xml":
                zout.writestr(item, data)
            else:
                zout.writestr(item, zin.read(item.filename))
    tmp.replace(docx)


def strip_keep(root: etree._Element) -> int:
    removed = 0
    for ppr in root.iter(qn("w:pPr")):
        for tag in TAGS_KEEP:
            for el in ppr.findall(qn(tag)):
                ppr.remove(el)
                removed += 1
    return removed


def count_keep(root: etree._Element) -> dict[str, int]:
    return {tag: len(root.findall(".//" + qn(tag))) for tag in TAGS_KEEP}


def iter_tables(root: etree._Element):
    for tbl in root.findall(".//" + qn("w:tbl")):
        grid = tbl.find(qn("w:tblGrid"))
        cols = len(grid.findall(qn("w:gridCol"))) if grid is not None else 0
        rows = tbl.findall(qn("w:tr"))
        nested = any(True for _ in tbl.iterancestors(qn("w:tbl")))
        yield tbl, cols, rows, nested


def border_of(tbl: etree._Element, edge: str):
    b = tbl.find("%s/%s/%s" % (qn("w:tblPr"), qn("w:tblBorders"), qn("w:" + edge)))
    if b is None:
        return None
    return b.get(qn("w:val")), b.get(qn("w:sz"))


def check_tables(root: etree._Element) -> list[str]:
    errs: list[str] = []
    for i, (tbl, cols, rows, nested) in enumerate(iter_tables(root), 1):
        tblpr = tbl.find(qn("w:tblPr"))
        if tblpr is not None and tblpr.find(qn("w:tblLook")) is not None:
            errs.append(f"表{i}：残留 w:tblLook（Word 保存会把网格刷回来）")
        for r in rows:
            trpr = r.find(qn("w:trPr"))
            if trpr is not None and trpr.find(qn("w:tblPrEx")) is not None:
                errs.append(f"表{i}：行级残留 w:tblPrEx（0.5 pt 全网格，优先级高于表级）")
                break
        # none 边不得带 w:sz="0"
        borders = tbl.find("%s/%s" % (qn("w:tblPr"), qn("w:tblBorders")))
        if borders is not None:
            for b in borders:
                if b.get(qn("w:val")) == "none" and b.get(qn("w:sz")) is not None:
                    errs.append(f"表{i}：none 边带了 w:sz={b.get(qn('w:sz'))}（Word 会当坏数据丢掉整个 tblBorders）")
        if cols <= 1:
            # 1×1 包装表：边框必须全 none，行要有 cantSplit
            if borders is not None:
                for b in borders:
                    if b.get(qn("w:val")) not in (None, "none"):
                        errs.append(f"表{i}（1×1 包装表）：边框应为 none，实为 {b.get(qn('w:val'))}")
                        break
                if borders.find(qn("w:top")) is None:
                    errs.append(f"表{i}（1×1 包装表）：缺 tblBorders/top，Word 会用默认网格")
            if rows:
                trpr = rows[0].find(qn("w:trPr"))
                if trpr is None or trpr.find(qn("w:cantSplit")) is None:
                    errs.append(f"表{i}（1×1 包装表）：外层行缺 w:cantSplit，整表仍可能跨页")
            continue
        # 内容表：三线
        top, bottom = border_of(tbl, "top"), border_of(tbl, "bottom")
        for name, val in (("top", top), ("bottom", bottom)):
            if not val or val[0] != "single":
                errs.append(f"表{i}：{name} 边框不是 single（实为 {val}）")
            elif val[1] is None or int(val[1]) < 8:
                errs.append(f"表{i}：{name} 边框 sz={val[1]} 偏细（应 >=8，即 1 pt 起）")
        for edge in ("left", "right", "insideH", "insideV"):
            val = border_of(tbl, edge)
            if val and val[0] not in ("none",):
                errs.append(f"表{i}：{edge} 应为 none，实为 {val[0]}（会变成网格）")
        if not nested:
            # 只对"带表题的正文内容表"要求外层包装；封面信息栏、意见栏等版式表不算
            prev = tbl.getprevious()
            cap = ""
            if prev is not None and prev.tag == qn("w:p"):
                cap = _p_text(prev).lstrip()
            if cap.startswith("表") or cap.lower().startswith("table"):
                errs.append(f"表{i}：内容表没有 1×1 无边框外层表包着（整表可能跨页）")
    return errs


def check_fields(root: etree._Element) -> tuple[list[str], dict[str, int]]:
    errs: list[str] = []
    bookmarks = {b.get(qn("w:name")) for b in root.iter(qn("w:bookmarkStart"))}
    seq = ref = 0
    for fs in root.iter(qn("w:fldSimple")):
        instr = (fs.get(qn("w:instr")) or "").strip()
        if instr.startswith("SEQ _refnum"):
            seq += 1
            cache = "".join(fs.itertext()).strip()
            if not cache.isdigit():
                errs.append(f"SEQ 域缓存值不是数字：{cache!r}")
            elif "_Ref" + cache not in bookmarks:
                errs.append(f"文献第 {cache} 条缺 _Ref{cache} 书签（正文引用会指向空）")
        elif instr.startswith("REF "):
            ref += 1
            m = re.search(r"REF\s+(\S+)", instr)
            if not m:
                errs.append(f"REF 域缺目标：{instr!r}")
            elif m.group(1) not in bookmarks:
                errs.append(f"REF 域目标书签不存在：{m.group(1)}（Word 会显示\"错误！未定义书签\"）")
    toc = [n for n in bookmarks if n and n.startswith("_Toc")]
    if toc:
        errs.append(f"仍有 {len(toc)} 个 _Toc* 书签（静态目录要求清零，否则显示黑块）")
    return errs, {"SEQ": seq, "REF": ref, "书签": len(bookmarks)}


def norm(s: str) -> str:
    s = re.sub(r"^[#>\-\*\s]+", "", s)
    s = re.sub(r"[*`_]", "", s)
    return re.sub(r"\s+", "", s)


def headings_from_md(md: Path) -> list[str]:
    out = []
    for line in md.read_text(encoding="utf-8").splitlines():
        if re.match(r"^#{2,4}\s+\S", line):
            t = norm(line)
            if t:
                out.append(t)
    return out


def audit_orphans(pdf: Path, md: Path) -> tuple[list[str], list[str]]:
    try:
        import fitz  # pymupdf
    except ImportError:
        return ["未安装 pymupdf，跳过孤行标题审计（pip install pymupdf）"], []
    heads = headings_from_md(md)
    doc = fitz.open(pdf)
    warn: list[str] = []
    info: list[str] = []
    for pno in range(len(doc)):
        page = doc[pno]
        h = page.rect.height
        blocks = [b for b in page.get_text("blocks") if b[1] < h - 60 and b[4].strip()]
        if not blocks:
            continue
        blocks.sort(key=lambda b: b[1])
        fill = (max(b[3] for b in blocks) - 70) / (h - 140)
        last = norm(blocks[-1][4].strip())
        hit = next((x for x in heads if last.startswith(x) or x.startswith(last[:12])), None)
        if hit:
            warn.append(f"第 {pno + 1} 页末行是标题《{blocks[-1][4].strip()[:28]}》→ 孤行（该页填充率 {fill:.2f}）")
        info.append(f"p{pno + 1}:{fill:.2f}")
    doc.close()
    return warn, info



HEADING_RE = re.compile(r"^(（[一二三四五六七八九十百]+）|\d+(\.\d+)*[\s　])")


def _p_text(p: etree._Element) -> str:
    return "".join(t.text or "" for t in p.findall(".//" + qn("w:t")))


def _has_page_break(p: etree._Element) -> bool:
    for br in p.findall(".//" + qn("w:br")):
        if br.get(qn("w:type")) == "page":
            return True
    return False


def check_breaks(root: etree._Element) -> list[str]:
    """分页符的三条铁律（2026-12 补：段前分页被禁后的正确做法）。

    1. 分页符只能单独成段，段内不得有任何可见文字——否则文字会被留在上一页，
       而它后面的内容却翻到下一页（今天的实际故障就是这个）。
    2. 分页符段必须排在标题段**之前**。排在标题之后时，标题留在上一页页脚，
       下一页从正文开始，看起来像"章标题丢了"。
    3. 分页符段应设成 1 pt 定值行高，否则上一页末尾多出一条空行。
    """
    errs: list[str] = []
    body = root.find(qn("w:body"))
    if body is None:
        return errs
    paras = [p for p in body.iter(qn("w:p"))]
    for i, p in enumerate(paras):
        if not _has_page_break(p):
            continue
        txt = _p_text(p).strip()
        if txt:
            errs.append(f"分页符与文字同段（文字：{txt[:24]}）：分页符必须单独成段，"
                        "否则这段文字会留在上一页，后续内容却翻页")
        # 规则 2：本段若只是分页符，看它前面一段是不是标题
        if not txt and i > 0:
            prev = paras[i - 1]
            if HEADING_RE.match(_p_text(prev).strip()):
                errs.append(f"分页符排在标题之后（{_p_text(prev).strip()[:24]}）："
                            "应改为「分页符段 → 标题段」，否则标题会孤悬在上一页页脚")
        # 规则 3：1 pt 行高
        spacing = p.find(qn("w:pPr") + "/" + qn("w:spacing"))
        ok = (spacing is not None
              and spacing.get(qn("w:lineRule")) == "exact"
              and spacing.get(qn("w:line")) in ("20", "40"))
        if not ok:
            errs.append("分页符段未设 1 pt 定值行高：上一页末尾会多出一条空行"
                        "（python-docx 请用 run.add_break(WD_BREAK.PAGE)，"
                        "并把该段 line_spacing 设为 Pt(1)、space_before/after 设为 0）")
    return errs


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("docx", type=Path)
    ap.add_argument("--fix", action="store_true", help="先剥掉 keepNext/keepLines/pageBreakBefore")
    ap.add_argument("--pdf", type=Path, help="配合 --md 做孤行标题审计")
    ap.add_argument("--md", type=Path, help="构建 DOCX 用的 Markdown 源（取其中的标题集合）")
    args = ap.parse_args()

    if not args.docx.is_file():
        print(f"找不到文件：{args.docx}")
        return 1

    root = read_doc_xml(args.docx)
    if args.fix:
        removed = strip_keep(root)
        if removed:
            write_doc_xml(args.docx, root)
            root = read_doc_xml(args.docx)
            print(f"--fix：已剥掉 {removed} 个 keepNext/keepLines/pageBreakBefore")
        else:
            print("--fix：无需处理（本来就是 0）")

    errs: list[str] = []
    keep = count_keep(root)
    print("黑方块属性：" + "，".join(f"{k}={v}" for k, v in keep.items()))
    if any(keep.values()):
        errs.append("正文 XML 里仍有 keepNext/keepLines/pageBreakBefore（会显示黑色小方块）；"
                    "跑 `--fix`，并把构建脚本里写这三项的地方删掉")

    brk_errs = check_breaks(root)
    print(f"分页符：{brk_errs and len(brk_errs) or 0} 处问题")
    errs += brk_errs

    tbl_errs = check_tables(root)
    field_errs, counts = check_fields(root)
    errs += tbl_errs + field_errs
    print(f"交叉引用：SEQ {counts['SEQ']}，REF {counts['REF']}，书签 {counts['书签']}")

    if args.pdf and args.md:
        warn, info = audit_orphans(args.pdf, args.md)
        print("页填充率：" + " ".join(info))
        for w in warn:
            print("  ! " + w)
        errs += [w for w in warn if not w.startswith("未安装")]

    if errs:
        print("\n未通过：")
        for e in errs:
            print("  - " + e)
        return 1
    print("\n通过：无黑方块属性、三线表合规、交叉引用完整。可以导出 PDF。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
