#!/usr/bin/env python3
"""Distill explainable writing-style metrics from local text, Markdown, DOCX, or PDF."""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import re
import statistics
import sys
import zipfile
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from xml.etree import ElementTree as ET

W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
W = f"{{{W_NS}}}"
SCHEMA_VERSION = 1
CONNECTORS = [
    "因此", "然而", "但是", "同时", "此外", "进一步", "具体而言", "换言之", "相比之下",
    "首先", "其次", "最后", "综上", "例如", "尽管", "由于", "为此", "从而",
    "however", "therefore", "moreover", "furthermore", "in contrast", "for example",
    "in addition", "thus", "meanwhile", "specifically", "overall",
]


class StyleError(Exception):
    pass


def timestamp() -> str:
    return datetime.now(timezone.utc).isoformat()


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def docx_text(path: Path) -> str:
    try:
        with zipfile.ZipFile(path) as archive:
            root = ET.fromstring(archive.read("word/document.xml"))
    except (KeyError, zipfile.BadZipFile, ET.ParseError) as error:
        raise StyleError(f"Cannot parse DOCX {path}: {error}") from error
    paragraphs = []
    for paragraph in root.iter(W + "p"):
        text = "".join(node.text or "" for node in paragraph.iter(W + "t")).strip()
        if text:
            paragraphs.append(text)
    return "\n\n".join(paragraphs)


def pdf_text(path: Path) -> str:
    """Extract plain text from a PDF with PyMuPDF (preferred) or pypdf."""
    try:
        try:
            import pymupdf as fitz  # PyMuPDF
        except ImportError:
            import fitz  # older PyMuPDF
    except ImportError:
        try:
            from pypdf import PdfReader
        except ImportError as error:
            raise StyleError("PDF support requires PyMuPDF (fitz) or pypdf; install one of them in the Python used by the plugin") from error
        try:
            reader = PdfReader(str(path))
            text = "\n\n".join(((page.extract_text() or "")).strip() for page in reader.pages).strip()
        except Exception as error:
            raise StyleError(f"Cannot parse PDF {path}: {error}") from error
    else:
        try:
            document = fitz.open(str(path))
            try:
                text = "\n\n".join(((page.get_text("text") or "")).strip() for page in document).strip()
            finally:
                document.close()
        except Exception as error:
            raise StyleError(f"Cannot parse PDF {path}: {error}") from error
    if not text.strip():
        raise StyleError(f"Source PDF has no extractable text (scanned PDFs are not supported): {path}")
    return text


def read_source(path_text: str) -> tuple[Path, str]:
    path = Path(path_text).expanduser().resolve()
    suffix = path.suffix.lower()
    if not path.is_file() or suffix not in {".txt", ".md", ".docx", ".pdf"}:
        raise StyleError(f"Expected an existing .txt, .md, .docx, or .pdf file: {path}")
    if suffix == ".docx":
        text = docx_text(path)
    elif suffix == ".pdf":
        text = pdf_text(path)
    else:
        text = path.read_text(encoding="utf-8-sig")
    if not text.strip():
        raise StyleError(f"Source has no readable text: {path}")
    return path, text


def split_sentences(text: str) -> list[str]:
    normalized = re.sub(r"\s+", " ", text).strip()
    pieces = re.findall(r"[^。！？!?；;.\n]+(?:[。！？!?；;.]+|$)", normalized)
    return [piece.strip() for piece in pieces if piece.strip()]


def text_length(text: str) -> int:
    return len(re.sub(r"\s+", "", text))


def distribution(values: list[int]) -> dict:
    if not values:
        return {"count": 0, "mean": 0, "stdev": 0, "median": 0, "p90": 0}
    ordered = sorted(values)
    p90_index = max(0, math.ceil(len(ordered) * 0.9) - 1)
    return {
        "count": len(values),
        "mean": round(statistics.mean(values), 3),
        "stdev": round(statistics.pstdev(values), 3) if len(values) > 1 else 0,
        "median": round(statistics.median(values), 3),
        "p90": ordered[p90_index],
    }


def analyze(text: str) -> dict:
    compact = re.sub(r"\s+", "", text)
    total_chars = len(compact)
    sentences = split_sentences(text)
    paragraphs = [part.strip() for part in re.split(r"(?:\r?\n){2,}", text) if part.strip()]
    sentence_lengths = [text_length(item) for item in sentences]
    paragraph_lengths = [text_length(item) for item in paragraphs]
    sentences_per_paragraph = [len(split_sentences(item)) for item in paragraphs]
    lowered = text.lower()
    connectors = {}
    for connector in CONNECTORS:
        count = len(re.findall(re.escape(connector.lower()), lowered))
        if count:
            connectors[connector] = round(count * 1000 / max(total_chars, 1), 3)
    first_person = len(re.findall(r"\b(?:i|we|my|our|me|us)\b", lowered)) + len(re.findall(r"我|我们|笔者|本文作者", text))
    passive = len(re.findall(r"\b(?:was|were|been|being)\s+\w+(?:ed|en)\b", lowered)) + text.count("被")
    punctuation = Counter(char for char in text if char in "，,。.;；:：、—–-()（）[]【】")
    return {
        "characters": total_chars,
        "sentences": distribution(sentence_lengths),
        "paragraphLength": distribution(paragraph_lengths),
        "sentencesPerParagraph": distribution(sentences_per_paragraph),
        "questionRatio": round(sum("?" in item or "？" in item for item in sentences) / max(len(sentences), 1), 5),
        "firstPersonPer1000Chars": round(first_person * 1000 / max(total_chars, 1), 3),
        "passiveMarkerPer1000Chars": round(passive * 1000 / max(total_chars, 1), 3),
        "connectorsPer1000Chars": dict(sorted(connectors.items())),
        "punctuation": dict(sorted(punctuation.items())),
    }


def write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + f".{os.getpid()}.tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(temporary, path)


def command_learn(args) -> dict:
    sources = []
    texts = []
    for item in args.inputs:
        path, text = read_source(item)
        sources.append({"path": str(path), "sha256": sha256(path)})
        texts.append(text)
    metrics = analyze("\n\n".join(texts))
    if metrics["sentences"]["count"] < 3:
        raise StyleError("At least three sentences are required for a useful style profile")
    profile = {
        "schemaVersion": SCHEMA_VERSION,
        "name": args.name or "author-style",
        "createdAt": timestamp(),
        "sources": sources,
        "metrics": metrics,
        "note": "Approximate descriptive metrics, not an AI-detector score or a requirement to force every draft to identical values.",
    }
    output = Path(args.output).expanduser().resolve()
    write_json(output, profile)
    return {"output": str(output), "sources": len(sources), "metrics": metrics}


def command_audit(args) -> dict:
    profile_path = Path(args.profile).expanduser().resolve()
    profile = json.loads(profile_path.read_text(encoding="utf-8"))
    if profile.get("schemaVersion") != SCHEMA_VERSION:
        raise StyleError("Unsupported style profile schema")
    path, text = read_source(args.input)
    observed = analyze(text)
    expected = profile["metrics"]
    comparisons = []
    keys = [
        ("sentences", "mean"), ("sentences", "stdev"), ("sentences", "median"),
        ("paragraphLength", "mean"), ("sentencesPerParagraph", "mean"),
    ]
    for group, key in keys:
        baseline = float(expected.get(group, {}).get(key, 0))
        current = float(observed.get(group, {}).get(key, 0))
        difference = abs(current - baseline)
        tolerance = max(abs(baseline) * args.tolerance, 1.0)
        comparisons.append({
            "metric": f"{group}.{key}", "expected": baseline, "observed": current,
            "relativeDifference": round(difference / max(abs(baseline), 1.0), 4),
            "withinTolerance": difference <= tolerance,
        })
    report = {
        "candidate": {"path": str(path), "sha256": sha256(path)},
        "profile": str(profile_path),
        "comparisons": comparisons,
        "observedMetrics": observed,
        "note": "Advisory similarity comparison only; preserve meaning, facts, terminology, and citations. No AI-detection claim is made.",
    }
    if args.output:
        write_json(Path(args.output).expanduser().resolve(), report)
    return report


def command_extract(args) -> dict:
    path, text = read_source(args.input)
    limit = max(1, min(20000, int(args.max_chars)))
    truncated = len(text) > limit
    return {
        "source": {"path": str(path), "sha256": sha256(path)},
        "characters": len(text),
        "truncated": truncated,
        "text": text[:limit],
    }


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    learn = commands.add_parser("learn")
    learn.add_argument("inputs", nargs="+")
    learn.add_argument("--name")
    learn.add_argument("--output", required=True)
    learn.set_defaults(function=command_learn)
    extract = commands.add_parser("extract")
    extract.add_argument("input")
    extract.add_argument("--max-chars", type=int, default=8000)
    extract.set_defaults(function=command_extract)
    audit = commands.add_parser("audit")
    audit.add_argument("input")
    audit.add_argument("--profile", required=True)
    audit.add_argument("--output")
    audit.add_argument("--tolerance", type=float, default=0.35)
    audit.set_defaults(function=command_audit)
    return parser


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    try:
        result = args.function(args)
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0
    except (StyleError, OSError, ValueError, json.JSONDecodeError) as error:
        print(json.dumps({"error": str(error)}, ensure_ascii=False))
        return 2


if __name__ == "__main__":
    sys.exit(main())
