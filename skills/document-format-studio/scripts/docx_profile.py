#!/usr/bin/env python3
"""Learn, edit, and audit DOCX format profiles using only the standard library."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
import zipfile
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from xml.etree import ElementTree as ET

W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
W = f"{{{W_NS}}}"
SCHEMA_VERSION = 1


class ProfileError(Exception):
    pass


def timestamp() -> str:
    return datetime.now(timezone.utc).isoformat()


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def attr(element, name: str):
    return element.get(W + name) if element is not None else None


def on_off(element) -> bool | None:
    if element is None:
        return None
    return attr(element, "val") not in {"0", "false", "off"}


def paragraph_properties(parent) -> dict:
    ppr = parent.find(W + "pPr") if parent is not None else None
    if ppr is None:
        return {}
    result = {}
    jc = ppr.find(W + "jc")
    if jc is not None:
        result["jc"] = attr(jc, "val")
    spacing = ppr.find(W + "spacing")
    if spacing is not None:
        values = {key: attr(spacing, key) for key in ("before", "after", "line", "lineRule")}
        result["spacing"] = {key: value for key, value in values.items() if value is not None}
    indentation = ppr.find(W + "ind")
    if indentation is not None:
        values = {key: attr(indentation, key) for key in ("left", "right", "firstLine", "hanging")}
        result["ind"] = {key: value for key, value in values.items() if value is not None}
    return result


def run_properties(parent) -> dict:
    rpr = parent.find(W + "rPr") if parent is not None else None
    if rpr is None:
        return {}
    result = {}
    fonts = rpr.find(W + "rFonts")
    if fonts is not None:
        values = {key: attr(fonts, key) for key in ("ascii", "hAnsi", "eastAsia", "cs")}
        result["rFonts"] = {key: value for key, value in values.items() if value is not None}
    for xml_name, output_name in (("sz", "sz"), ("szCs", "szCs"), ("color", "color")):
        element = rpr.find(W + xml_name)
        if element is not None and attr(element, "val") is not None:
            result[output_name] = attr(element, "val")
    for xml_name, output_name in (("b", "b"), ("i", "i")):
        value = on_off(rpr.find(W + xml_name))
        if value is not None:
            result[output_name] = value
    return result


def parse_styles(root) -> tuple[dict, dict]:
    defaults = {"pPr": {}, "rPr": {}}
    doc_defaults = root.find(W + "docDefaults")
    if doc_defaults is not None:
        ppr_default = doc_defaults.find(f"{W}pPrDefault/{W}pPr")
        rpr_default = doc_defaults.find(f"{W}rPrDefault/{W}rPr")
        if ppr_default is not None:
            wrapper = ET.Element("wrapper")
            wrapper.append(copy_element(ppr_default))
            defaults["pPr"] = paragraph_properties(wrapper)
        if rpr_default is not None:
            wrapper = ET.Element("wrapper")
            wrapper.append(copy_element(rpr_default))
            defaults["rPr"] = run_properties(wrapper)
    styles = {}
    for style in root.findall(W + "style"):
        style_id = attr(style, "styleId")
        if not style_id:
            continue
        name = style.find(W + "name")
        based_on = style.find(W + "basedOn")
        styles[style_id] = {
            "type": attr(style, "type"),
            "name": attr(name, "val"),
            "basedOn": attr(based_on, "val"),
            "pPr": paragraph_properties(style),
            "rPr": run_properties(style),
        }
    return defaults, styles


def copy_element(element):
    return ET.fromstring(ET.tostring(element, encoding="utf-8"))


def parse_sections(document_root) -> list[dict]:
    sections = []
    for sectpr in document_root.iter(W + "sectPr"):
        section = {}
        page_size = sectpr.find(W + "pgSz")
        if page_size is not None:
            section["pageSize"] = {
                key: attr(page_size, key) for key in ("w", "h", "orient") if attr(page_size, key) is not None
            }
        margins = sectpr.find(W + "pgMar")
        if margins is not None:
            section["margins"] = {
                key: attr(margins, key)
                for key in ("top", "right", "bottom", "left", "header", "footer", "gutter")
                if attr(margins, key) is not None
            }
        sections.append(section)
    return sections


def extract(path_text: str) -> dict:
    path = Path(path_text).expanduser().resolve()
    if path.suffix.lower() != ".docx" or not path.is_file():
        raise ProfileError(f"Expected an existing .docx file: {path}")
    try:
        with zipfile.ZipFile(path) as archive:
            styles_root = ET.fromstring(archive.read("word/styles.xml"))
            document_root = ET.fromstring(archive.read("word/document.xml"))
    except (KeyError, zipfile.BadZipFile, ET.ParseError) as error:
        raise ProfileError(f"Cannot parse DOCX {path}: {error}") from error
    defaults, styles = parse_styles(styles_root)
    usage = Counter()
    for paragraph in document_root.iter(W + "p"):
        ppr = paragraph.find(W + "pPr")
        pstyle = ppr.find(W + "pStyle") if ppr is not None else None
        usage[attr(pstyle, "val") if pstyle is not None else "(default)"] += 1
    return {
        "source": {"path": str(path), "sha256": sha256(path)},
        "docDefaults": defaults,
        "styles": styles,
        "sections": parse_sections(document_root),
        "styleUsage": dict(sorted(usage.items())),
    }


def write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + f".{os.getpid()}.tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(temporary, path)


def command_learn(args) -> dict:
    extracted = extract(args.docx)
    profile = {
        "schemaVersion": SCHEMA_VERSION,
        "name": args.name or Path(args.docx).stem,
        "createdAt": timestamp(),
        "updatedAt": timestamp(),
        **extracted,
    }
    write_json(Path(args.output).expanduser().resolve(), profile)
    return {"output": str(Path(args.output).expanduser().resolve()), "styles": len(profile["styles"]), "sections": len(profile["sections"])}


def parse_value(value: str):
    try:
        return json.loads(value)
    except json.JSONDecodeError:
        return value


def set_dotted(data: dict, dotted: str, value) -> None:
    keys = dotted.split(".")
    if not dotted or any(not key or key.startswith("__") for key in keys):
        raise ProfileError(f"Invalid profile path: {dotted}")
    if keys[0] in {"schemaVersion", "source", "createdAt"}:
        raise ProfileError(f"Protected profile path: {keys[0]}")
    cursor = data
    for key in keys[:-1]:
        if isinstance(cursor, list):
            try:
                cursor = cursor[int(key)]
            except (ValueError, IndexError) as error:
                raise ProfileError(f"Invalid list index in path: {dotted}") from error
        else:
            cursor = cursor.setdefault(key, {})
        if not isinstance(cursor, (dict, list)):
            raise ProfileError(f"Cannot descend through scalar in path: {dotted}")
    final = keys[-1]
    if isinstance(cursor, list):
        try:
            cursor[int(final)] = value
        except (ValueError, IndexError) as error:
            raise ProfileError(f"Invalid list index in path: {dotted}") from error
    else:
        cursor[final] = value


def command_update(args) -> dict:
    path = Path(args.profile).expanduser().resolve()
    profile = json.loads(path.read_text(encoding="utf-8"))
    if profile.get("schemaVersion") != SCHEMA_VERSION:
        raise ProfileError("Unsupported profile schema")
    for assignment in args.set:
        if "=" not in assignment:
            raise ProfileError(f"Expected KEY=JSON_VALUE: {assignment}")
        key, value = assignment.split("=", 1)
        set_dotted(profile, key, parse_value(value))
    profile["updatedAt"] = timestamp()
    write_json(path, profile)
    return {"output": str(path), "updated": args.set}


def flatten(data, prefix="") -> dict:
    if isinstance(data, dict):
        items = data.items()
    elif isinstance(data, list):
        items = enumerate(data)
    else:
        return {prefix: data}
    if not data:
        return {prefix: data}
    result = {}
    for key, value in items:
        path = f"{prefix}.{key}" if prefix else str(key)
        if isinstance(value, (dict, list)) and value:
            result.update(flatten(value, path))
        else:
            result[path] = value
    return result


def equivalent(actual, expected) -> bool:
    if isinstance(actual, (str, int, float)) and not isinstance(actual, bool) and isinstance(expected, (str, int, float)) and not isinstance(expected, bool):
        return str(actual) == str(expected)
    return actual == expected


def command_audit(args) -> dict:
    profile_path = Path(args.profile).expanduser().resolve()
    profile = json.loads(profile_path.read_text(encoding="utf-8"))
    actual = extract(args.docx)
    mismatches = []
    checked = 0
    for section in ("docDefaults", "styles", "sections"):
        expected = profile.get(section, {})
        expected_flat = flatten(expected, section)
        actual_flat = flatten(actual.get(section, {}), section)
        for path, expected_value in expected_flat.items():
            checked += 1
            actual_value = actual_flat.get(path)
            if not equivalent(actual_value, expected_value):
                mismatches.append({"path": path, "expected": expected_value, "actual": actual_value})
    report = {
        "candidate": actual["source"],
        "profile": str(profile_path),
        "checked": checked,
        "verdict": "pass" if not mismatches else "fail",
        "mismatches": mismatches,
        "note": "OOXML field comparison only; render and inspect the document for visual and content compliance.",
    }
    if args.output:
        write_json(Path(args.output).expanduser().resolve(), report)
    return report


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    learn = commands.add_parser("learn")
    learn.add_argument("docx")
    learn.add_argument("--name")
    learn.add_argument("--output", required=True)
    learn.set_defaults(function=command_learn)
    update = commands.add_parser("update")
    update.add_argument("profile")
    update.add_argument("--set", action="append", required=True)
    update.set_defaults(function=command_update)
    audit = commands.add_parser("audit")
    audit.add_argument("docx")
    audit.add_argument("--profile", required=True)
    audit.add_argument("--output")
    audit.set_defaults(function=command_audit)
    return parser


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    try:
        result = args.function(args)
        print(json.dumps(result, ensure_ascii=False, indent=2))
        if args.command == "audit" and result["verdict"] != "pass":
            return 1
        return 0
    except (ProfileError, OSError, ValueError, json.JSONDecodeError) as error:
        print(json.dumps({"verdict": "error", "error": str(error)}, ensure_ascii=False))
        return 2


if __name__ == "__main__":
    sys.exit(main())
