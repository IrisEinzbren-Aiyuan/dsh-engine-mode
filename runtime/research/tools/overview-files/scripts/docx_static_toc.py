#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""静态目录页码回填与核对（DOCX + 导出的 PDF）。

适用：目录已经转成静态文本（没有 TOC 域）的 DOCX 稿件——例如从 Markdown 重建、
或对既有 DOCX 改标题/改句子之后的返工。内容改完后分页会变，目录里的页码不会自己变，
本脚本逐条比对目录页码与 PDF 里标题首次出现页，并把页码写回文档。

用法：
    python docx_static_toc.py 稿件.docx --pdf 稿件.pdf --check
    python docx_static_toc.py 稿件.docx --pdf 稿件.pdf --fix
    python docx_static_toc.py 稿件.docx --pdf 稿件.pdf --check --no-orphan

约定：
- 目录段：段落样式名含 TOC / 目录 且带数字（Word 的 TOC 1/2/3，或中文「目录 1」）。
  条目文字与页码之间用制表符分隔，页码在最后一个 run；没有制表符时取最后一个 run 末尾数字。
- 标题匹配：把 PDF 每一行去掉空白后，先找与目录标题完全相同的一行；找不到再接受
  “该行是标题前半段”（标题折行）的匹配。正文搜索从目录页之后开始。
- 孤行标题：标题位于页面底部（起始 y > 页高 82%）且其后没有正文/图片/矢量图，
  只有页脚。用 `--no-orphan` 可跳过这项。

退出码：`--check` 有页码不符或孤行标题时为 1，否则 0；`--fix` 只改文件不回填 PDF，
写完后请重新导出 PDF 再 `--check`。依赖：python-docx、PyMuPDF。
"""

from __future__ import annotations

import argparse
import re
import sys
import unicodedata
from pathlib import Path

TOC_STYLE_RE = re.compile(r"(?i)(?:^|[^a-z])(?:toc|目录)\s*\d+")


def norm(text: str) -> str:
    """标题/页面文本归一化：去空白、统一全半角与横线、小写。"""
    text = text.replace("\u3000", " ").replace("\xa0", " ")
    text = unicodedata.normalize("NFKC", text)
    text = text.replace("–", "-").replace("—", "-").replace("－", "-")
    text = re.sub(r"\s+", "", text)
    return text.lower()


def is_toc_paragraph(p) -> bool:
    try:
        name = p.style.name or ""
    except Exception:
        return False
    return bool(TOC_STYLE_RE.search(name))


def split_entry(p):
    """返回 (标题, 页码) 或 None。"""
    text = p.text.strip()
    if not text:
        return None
    if "\t" in text:
        title, tail = text.rsplit("\t", 1)
        m = re.fullmatch(r"\s*(\d+)\s*", tail)
        if m:
            return title.strip(" .\t"), int(m.group(1))
    runs = [r for r in p.runs if r.text != ""]
    if not runs:
        return None
    last = runs[-1].text
    m = re.search(r"(\d+)\s*$", last)
    if m:
        prefix = "".join(r.text for r in runs[:-1])
        title = (prefix + last[: m.start()]).strip(" .\t")
        if title:
            return title, int(m.group(1))
    return None


def set_page(p, new_page: int) -> bool:
    """只改页码所在的 run 尾部，保留标题文字与其他 run 的格式。"""
    runs = [r for r in p.runs if r.text != ""]
    if not runs:
        return False
    last = runs[-1]
    m = re.search(r"(\d+)\s*$", last.text)
    if not m:
        return False
    last.text = last.text[: m.start()] + str(new_page) + last.text[m.end():]
    return True


def pdf_lines(page):
    out = []
    d = page.get_text("dict")
    for block in d.get("blocks", []):
        for line in block.get("lines", []):
            txt = "".join(s.get("text", "") for s in line.get("spans", []))
            nm = norm(txt)
            if nm:
                out.append((nm, line["bbox"]))
    return out


def find_heading(lines, nt: str):
    """返回标题行的 bbox；先精确，再接受折行标题的首行。"""
    for nm, bbox in lines:
        if nm == nt:
            return bbox
    if len(nt) >= 10:
        for nm, bbox in lines:
            if len(nm) >= 6 and len(nm) >= 0.55 * len(nt) and nt.startswith(nm):
                return bbox
    return None


def detect_body_start(pdf, titles) -> int:
    """目录页之后的第一页（0 基）。用引导点行数与标题命中数两种信号。"""
    last = -1
    n = len(pdf)
    for i in range(min(n, 25)):
        t = pdf[i].get_text()
        if len(re.findall(r"(?:\.{4,}|…{3,}|·{6,})\s*\d+", t)) >= 3:
            last = max(last, i)
    for i in range(min(n, 25)):
        tt = norm(pdf[i].get_text())
        cnt = sum(1 for nt in titles if len(nt) >= 6 and nt in tt)
        if cnt >= max(4, len(titles) // 4):
            last = max(last, i)
    return last + 1


def has_content_after(page, heading_bbox) -> bool:
    """标题下方（排除页脚）是否还有正文/图片/矢量图。"""
    h = page.rect.height
    footer_y = h - 55
    y1 = heading_bbox[3]
    for block in page.get_text("blocks"):
        x0, y0, x1, y1b, text, *_ = block
        if y0 > y1 + 2 and y0 < footer_y and text.strip():
            return True
    try:
        images = page.get_images(full=True)
    except Exception:
        images = []
    for img in images:
        try:
            for r in page.get_image_rects(img[0]):
                if r.y0 > y1 and r.y1 < h - 30:
                    return True
        except Exception:
            pass
    try:
        for d in page.get_drawings():
            r = d.get("rect")
            if r is not None and r.y0 > y1 and r.y1 < h - 30:
                return True
    except Exception:
        pass
    return False


def main() -> int:
    ap = argparse.ArgumentParser(description="静态目录页码回填 / 核对")
    ap.add_argument("docx", help="DOCX 文件")
    ap.add_argument("--pdf", help="由该 DOCX 导出的 PDF（默认同目录同名 .pdf）")
    ap.add_argument("--fix", action="store_true", help="把页码写回 DOCX（不重新导出 PDF）")
    ap.add_argument("--check", action="store_true", help="只核对（默认动作）")
    ap.add_argument("--no-orphan", action="store_true", help="跳过孤行标题检查")
    ap.add_argument("--max-report", type=int, default=50, help="最多列出多少条问题（默认 50）")
    args = ap.parse_args()

    try:
        from docx import Document
    except ImportError:
        print("需要 python-docx：pip install python-docx", file=sys.stderr)
        return 2
    try:
        import pymupdf as fitz  # PyMuPDF >= 1.24
    except ImportError:
        try:
            import fitz  # 旧版 PyMuPDF
        except ImportError:
            print("需要 PyMuPDF：pip install PyMuPDF", file=sys.stderr)
            return 2

    docx_path = Path(args.docx)
    pdf_path = Path(args.pdf) if args.pdf else docx_path.with_suffix(".pdf")
    if not docx_path.is_file():
        print(f"找不到 DOCX：{docx_path}", file=sys.stderr)
        return 2
    if not pdf_path.is_file():
        print(f"找不到 PDF：{pdf_path}（先由 Word 只读导出）", file=sys.stderr)
        return 2

    doc = Document(str(docx_path))
    entries = []
    for p in doc.paragraphs:
        if is_toc_paragraph(p):
            ent = split_entry(p)
            if ent and ent[0]:
                entries.append((p, ent[0], ent[1]))
    if not entries:
        print("未找到静态目录段（样式名需含 TOC/目录 与数字）。", file=sys.stderr)
        return 2

    pdf = fitz.open(str(pdf_path))
    titles = [norm(t) for _, t, _ in entries]
    body_start = detect_body_start(pdf, titles)
    if body_start >= len(pdf):
        body_start = 0

    page_cache = {}
    def lines_of(i):
        if i not in page_cache:
            page_cache[i] = pdf_lines(pdf[i])
        return page_cache[i]

    mismatches = []
    orphans = []
    found = 0
    updated = 0
    for p, title, old in entries:
        nt = norm(title)
        page_no = None
        bbox = None
        for i in range(body_start, len(pdf)):
            b = find_heading(lines_of(i), nt)
            if b is not None:
                page_no = i + 1
                bbox = b
                break
        if page_no is None:
            mismatches.append((title, str(old), "未找到"))
            continue
        found += 1
        if page_no != old:
            mismatches.append((title, str(old), str(page_no)))
            if args.fix and set_page(p, page_no):
                updated += 1
        if not args.no_orphan and bbox is not None:
            page = pdf[page_no - 1]
            if bbox[1] > page.rect.height * 0.82 and not has_content_after(page, bbox):
                orphans.append((page_no, title))

    print(f"DOCX: {docx_path}")
    print(f"PDF : {pdf_path}（{len(pdf)} 页；目录段 {len(entries)} 条；正文自第 {body_start + 1} 页起）")
    print(f"匹配到标题 {found} 条；页码不符 {len(mismatches)} 条；孤行标题 {len(orphans)} 条")
    for title, old, new in mismatches[: args.max_report]:
        print(f"  [页码] {title} -> 目录 {old}，实际 {new}")
    for pg, title in orphans[: args.max_report]:
        print(f"  [孤行] 第 {pg} 页：{title}")
    if len(mismatches) > args.max_report:
        print(f"  …… 另有 {len(mismatches) - args.max_report} 条页码问题")
    if len(orphans) > args.max_report:
        print(f"  …… 另有 {len(orphans) - args.max_report} 条孤行")

    if args.fix:
        if updated:
            doc.save(str(docx_path))
            print(f"已写回 {updated} 条页码；请重新导出 PDF 后再 --check。")
        else:
            print("没有可写的页码（可能没有不符，或页码不在最后一个 run）。")
        return 0 if not orphans else 1

    if mismatches or orphans:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
