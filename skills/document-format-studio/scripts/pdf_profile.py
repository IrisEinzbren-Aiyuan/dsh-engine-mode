#!/usr/bin/env python3
"""Learn an approximate paper-format layout profile from a PDF."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

SCHEMA_VERSION = 1
PT_TO_MM = 25.4 / 72.0


class PdfProfileError(Exception):
    pass


def timestamp() -> str:
    return datetime.now(timezone.utc).isoformat()


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + f".{os.getpid()}.tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(temporary, path)


def page_size(width: float, height: float) -> dict:
    return {
        "widthPt": round(width, 2),
        "heightPt": round(height, 2),
        "widthMm": round(width * PT_TO_MM, 1),
        "heightMm": round(height * PT_TO_MM, 1),
    }


def extract_with_fitz(path: Path) -> tuple[dict, list]:
    try:
        import pymupdf as fitz  # PyMuPDF
    except ImportError:
        import fitz  # older PyMuPDF

    document = fitz.open(str(path))
    try:
        if document.page_count == 0:
            raise PdfProfileError("PDF has no pages")
        styles: dict = {}
        sections: list = []
        for page_index, page in enumerate(document):
            rect = page.rect
            width = float(rect.width)
            height = float(rect.height)
            data = page.get_text("dict")
            xs0: list = []
            ys0: list = []
            xs1: list = []
            ys1: list = []
            line_count = 0
            for block in data.get("blocks", []):
                if block.get("type") != 0:
                    continue
                for line in block.get("lines", []):
                    spans = line.get("spans", [])
                    text = "".join(str(span.get("text") or "") for span in spans).strip()
                    if not text:
                        continue
                    line_count += 1
                    bbox = line.get("bbox") or block.get("bbox")
                    if bbox and len(bbox) == 4:
                        xs0.append(float(bbox[0]))
                        ys0.append(float(bbox[1]))
                        xs1.append(float(bbox[2]))
                        ys1.append(float(bbox[3]))
                    for span in spans:
                        if not str(span.get("text") or "").strip():
                            continue
                        font = str(span.get("font") or "unknown").strip()
                        try:
                            size = round(float(span.get("size") or 0.0), 2)
                        except (TypeError, ValueError):
                            size = 0.0
                        flags = int(span.get("flags") or 0)
                        bold = bool(flags & 16) or "bold" in font.lower()
                        italic = bool(flags & 2) or "italic" in font.lower() or "oblique" in font.lower()
                        key = f"{font} | {size:g}pt" + (" | bold" if bold else "") + (" | italic" if italic else "")
                        entry = styles.get(key)
                        if entry is None:
                            entry = {"font": font, "sizePt": size, "bold": bold, "italic": italic, "spanCount": 0}
                            styles[key] = entry
                        entry["spanCount"] += 1
            margins = None
            if xs0:
                margins = {
                    "topPt": round(min(ys0), 2),
                    "rightPt": round(max(0.0, width - max(xs1)), 2),
                    "bottomPt": round(max(0.0, height - max(ys1)), 2),
                    "leftPt": round(min(xs0), 2),
                }
            sections.append({
                "index": page_index + 1,
                "pageSize": page_size(width, height),
                "margins": margins,
                "textLineCount": line_count,
            })
        return styles, sections
    finally:
        document.close()


def extract_with_pypdf(path: Path) -> tuple[dict, list]:
    try:
        from pypdf import PdfReader
    except ImportError as error:
        raise PdfProfileError("PDF support requires PyMuPDF (fitz) or pypdf; install one of them in the Python used by the plugin") from error
    reader = PdfReader(str(path))
    if len(reader.pages) == 0:
        raise PdfProfileError("PDF has no pages")
    styles: dict = {}
    sections: list = []
    for page_index, page in enumerate(reader.pages):
        box = page.mediabox
        width = float(box.width)
        height = float(box.height)
        font_names = set()
        try:
            resources = page.get("/Resources")
            if resources is not None:
                fonts = resources.get("/Font")
                if fonts is not None:
                    for _, ref in fonts.items():
                        obj = ref.get_object() if hasattr(ref, "get_object") else ref
                        name = str(obj.get("/BaseFont") or "").lstrip("/")
                        if name:
                            font_names.add(name)
        except Exception:
            pass
        if not font_names:
            font_names.add("unknown")
        for font in sorted(font_names):
            key = f"PDF font | {font}"
            entry = styles.get(key)
            if entry is None:
                entry = {
                    "font": font,
                    "sizePt": None,
                    "bold": "bold" in font.lower(),
                    "italic": "italic" in font.lower() or "oblique" in font.lower(),
                    "spanCount": 0,
                }
                styles[key] = entry
            entry["spanCount"] += 1
        sections.append({
            "index": page_index + 1,
            "pageSize": page_size(width, height),
            "margins": None,
            "textLineCount": None,
            "note": "pypdf fallback: font sizes and text margins are unavailable for this page",
        })
    return styles, sections


def extract_pdf(path: Path) -> dict:
    try:
        try:
            import pymupdf as fitz  # noqa: F401 -- PyMuPDF
        except ImportError:
            import fitz  # noqa: F401 -- older PyMuPDF
    except ImportError:
        styles, sections = extract_with_pypdf(path)
        engine = "pypdf"
    else:
        try:
            styles, sections = extract_with_fitz(path)
            engine = "PyMuPDF"
        except PdfProfileError:
            raise
        except Exception as error:
            raise PdfProfileError(f"Cannot parse PDF {path}: {error}") from error
    size_counts: dict = {}
    for entry in styles.values():
        size = entry.get("sizePt")
        if isinstance(size, (int, float)) and size > 0:
            size_counts[size] = size_counts.get(size, 0) + int(entry.get("spanCount") or 0)
    body_size = max(size_counts, key=lambda value: size_counts[value]) if size_counts else None
    heading_sizes = sorted([size for size in size_counts if body_size is not None and size >= body_size * 1.15], reverse=True)
    return {
        "schemaVersion": SCHEMA_VERSION,
        "kind": "pdf-layout",
        "createdAt": timestamp(),
        "source": {"path": str(path), "sha256": sha256(path), "format": "pdf"},
        "extraction": {"engine": engine, "approximate": True},
        "docDefaults": {"bodyFontSizePt": body_size, "headingFontSizesPt": heading_sizes},
        "styles": styles,
        "sections": sections,
        "pageCount": len(sections),
        "note": "Approximate PDF layout profile: page sizes, text margins (PyMuPDF only), font sizes and line counts. PDF carries no OOXML style IDs; use the original DOCX template for exact style auditing.",
    }


def command_learn(args) -> dict:
    path = Path(args.pdf).expanduser().resolve()
    if not path.is_file() or path.suffix.lower() != ".pdf":
        raise PdfProfileError(f"Expected an existing .pdf file: {path}")
    output = Path(args.output).expanduser().resolve()
    profile = extract_pdf(path)
    profile["name"] = args.name or path.stem
    write_json(output, profile)
    return {
        "output": str(output),
        "styles": len(profile["styles"]),
        "sections": len(profile["sections"]),
        "engine": profile["extraction"]["engine"],
        "approximate": True,
    }


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    learn = commands.add_parser("learn")
    learn.add_argument("pdf")
    learn.add_argument("--name")
    learn.add_argument("--output", required=True)
    learn.set_defaults(function=command_learn)
    return parser


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    try:
        result = args.function(args)
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0
    except (PdfProfileError, OSError, ValueError, json.JSONDecodeError) as error:
        print(json.dumps({"error": str(error)}, ensure_ascii=False))
        return 2


if __name__ == "__main__":
    sys.exit(main())
