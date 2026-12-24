#!/usr/bin/env python3
"""把目录（TOC）文字强制改成黑色、去掉下划线。

为什么需要单独的脚本
----------------------
Word 生成的目录条目每一段都挂着字符样式 ``Hyperlink``（中文版叫「超链接」），
颜色 ``0000FF``。把目录域 ``Unlink()`` 成静态文本之后，**这个字符样式还在**，
于是目录在 Word 和导出的 PDF 里仍然是蓝色 —— 而学术期刊与学位论文的目录一律
要求黑色。只改 ``TOC 1/2/3`` 段落样式没用，因为字符样式的优先级更高。

本脚本做的事（只动目录区，不碰正文里的超链接）：

1. 识别目录区：段落样式名以 ``TOC`` / ``toc`` / ``目录`` 开头，或者正文形如
   ``标题……页码``（连续 3 个以上点号/空格 + 结尾页号）。
2. 对这些段落里的每个 run：删掉指向蓝色字符样式（``Hyperlink`` /「超链接」/ 任一
   ``color`` 非黑且非 auto 的字符样式）的 ``w:rStyle``，并显式写
   ``w:color val="000000"`` 与 ``w:u val="none"``。
3. ``--check`` 只统计不改文件：目录区里还剩几个非黑色 run；有剩余则退出码 1。

用法
----
    python docx_toc_black.py 论文.docx                    # 输出 论文_tocblack.docx
    python docx_toc_black.py 论文.docx -o 定稿.docx
    python docx_toc_black.py 论文.docx --check             # 只检查
    python docx_toc_black.py 论文.docx --check --json

顺序提醒：在「更新域 → Unlink 目录 → 删 _Toc* 书签 → 保存」之后跑本脚本，
再导出 PDF。若之后再更新目录，蓝色会被 Word 重新挂回来。
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
import zipfile
from pathlib import Path

from docx import Document
from docx.oxml.ns import qn

BLACK = "000000"
TOC_STYLE_PREFIXES = ("toc", "目录", "contents")
LEADER_RE = re.compile(r"[\.\u2026\s]{3,}\s*\d{1,3}\s*$")


def _style_index(doc: Document) -> dict[str, dict]:
    """styleId -> {name, type, color, based_on}"""
    out: dict[str, dict] = {}
    for st in doc.styles.element.findall(qn("w:style")):
        sid = st.get(qn("w:styleId"))
        if not sid:
            continue
        name_el = st.find(qn("w:name"))
        rpr_el = st.find(qn("w:rPr"))
        # 字符/段落样式的颜色写在 w:rPr 里，表样式才是 w:style 的直接子元素
        color_el = rpr_el.find(qn("w:color")) if rpr_el is not None else None
        if color_el is None:
            color_el = st.find(qn("w:color"))
        based_el = st.find(qn("w:basedOn"))
        out[sid] = {
            "name": (name_el.get(qn("w:val")) if name_el is not None else "") or "",
            "type": st.get(qn("w:type")) or "",
            "color": (color_el.get(qn("w:val")) if color_el is not None else "") or "",
            "based_on": (based_el.get(qn("w:val")) if based_el is not None else "") or "",
        }
    return out


def _is_blue(color: str) -> bool:
    c = (color or "").strip().upper()
    if not c or c in ("AUTO", "000000"):
        return False
    if len(c) == 8:  # 带 alpha
        c = c[2:]
    if len(c) != 6:
        return False
    r, g, b = (int(c[i : i + 2], 16) for i in (0, 2, 4))
    # 蓝色系：蓝分量明显高于红绿
    return b > 0x60 and b > r + 0x30 and b > g + 0x30


def _char_color(sid: str, index: dict[str, dict]) -> str:
    seen = set()
    while sid and sid not in seen:
        seen.add(sid)
        info = index.get(sid)
        if info is None:
            return ""
        if info["color"]:
            return info["color"]
        sid = info["based_on"]
    return ""


def _para_style_ids(p) -> str:
    ppr = p._p.find(qn("w:pPr"))
    if ppr is None:
        return ""
    ps = ppr.find(qn("w:pStyle"))
    return ps.get(qn("w:val")) if ps is not None else ""


def _is_toc_para(p, index: dict[str, dict]) -> bool:
    sid = _para_style_ids(p)
    if sid:
        name = (index.get(sid, {}).get("name") or sid).lower()
        if any(name.startswith(pref) for pref in TOC_STYLE_PREFIXES):
            return True
    return bool(LEADER_RE.search(p.text or ""))


def _runs(p):
    for r in p._p.findall(qn("w:r")):
        yield r


def _run_color(r) -> str:
    rpr = r.find(qn("w:rPr"))
    if rpr is None:
        return ""
    c = rpr.find(qn("w:color"))
    return c.get(qn("w:val")) if c is not None else ""


def process(path: Path, out: Path | None, check_only: bool) -> dict:
    doc = Document(str(path))
    index = _style_index(doc)
    report = {"file": str(path), "toc_paragraphs": 0, "runs": 0, "blue_runs": 0, "fixed_runs": 0}
    for p in doc.paragraphs:
        if not _is_toc_para(p, index):
            continue
        report["toc_paragraphs"] += 1
        for r in _runs(p):
            report["runs"] += 1
            rpr = r.find(qn("w:rPr"))
            rs = rpr.find(qn("w:rStyle")) if rpr is not None else None
            direct = _run_color(r)
            style_color = _char_color(rs.get(qn("w:val")), index) if rs is not None else ""
            is_blue = _is_blue(direct) or _is_blue(style_color)
            if not is_blue:
                continue
            report["blue_runs"] += 1
            if check_only:
                continue
            if rpr is None:
                rpr = r.makeelement(qn("w:rPr"), {})
                r.insert(0, rpr)
            if rs is not None:
                rpr.remove(rs)
            for tag, attrs in ((("w:color"), {"w:val": BLACK}), (("w:u"), {"w:val": "none"})):
                el = rpr.find(qn(tag))
                if el is None:
                    el = rpr.makeelement(qn(tag), {})
                    rpr.append(el)
                el.set(qn("w:val"), attrs["w:val"])
            report["fixed_runs"] += 1
    if not check_only and report["fixed_runs"]:
        target = out or path.with_name(path.stem + "_tocblack.docx")
        doc.save(str(target))
        report["output"] = str(target)
    elif not check_only:
        report["output"] = ""
    return report


def _iter_docx(target: Path):
    if target.is_dir():
        yield from sorted(target.rglob("*.docx"))
    else:
        yield target


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="把目录文字改成黑色（去掉 Hyperlink 字符样式）")
    ap.add_argument("docx", type=Path, help=".docx 文件或目录（配 -r）")
    ap.add_argument("-r", "--recursive", action="store_true", help="目录递归")
    ap.add_argument("-o", "--output", type=Path, help="输出路径（仅单文件时有效）")
    ap.add_argument("--check", action="store_true", help="只检查，不改文件")
    ap.add_argument("--json", action="store_true", help="输出 JSON")
    args = ap.parse_args(argv)

    if not args.docx.exists():
        print(f"找不到：{args.docx}", file=sys.stderr)
        return 2

    reports = []
    bad = 0
    for f in _iter_docx(args.docx):
        if not args.recursive and f.is_dir():
            continue
        rep = process(f, args.output if f == args.docx else None, args.check)
        reports.append(rep)
        if rep["blue_runs"]:
            bad += 1
        if not args.json:
            state = "有蓝色" if rep["blue_runs"] else "全黑"
            extra = f" → {rep['output']}" if rep.get("output") else ""
            print(
                f"{f}\n  目录段 {rep['toc_paragraphs']} 个 / run {rep['runs']} 个："
                f"{state}（蓝色 {rep['blue_runs']}，已改 {rep['fixed_runs']}）{extra}"
            )

    if args.json:
        print(json.dumps(reports, ensure_ascii=False, indent=2))
    if args.check:
        print(f"检查 {len(reports)} 个文件：{'通过' if bad == 0 else f'{bad} 个文件目录仍有蓝色'}")
        return 0 if bad == 0 else 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
