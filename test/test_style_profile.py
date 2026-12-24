"""Tests for local writing-style profiling."""

import contextlib
import importlib.util
import io
import json
import tempfile
import unittest
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skills" / "writing-style-studio" / "scripts" / "style_profile.py"
SPEC = importlib.util.spec_from_file_location("style_profile", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class StyleProfileTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.base = Path(self.temporary.name)

    def tearDown(self):
        self.temporary.cleanup()

    def run_cli(self, *arguments):
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            code = MODULE.main([str(item) for item in arguments])
        return code, json.loads(output.getvalue())

    def test_learn_and_audit_text(self):
        sample = self.base / "sample.md"
        sample.write_text("研究问题来自实验差异。本文先比较两组结果，再讨论误差来源。然而，样本规模限制了结论的适用范围。", encoding="utf-8")
        profile = self.base / "style.json"
        code, result = self.run_cli("learn", sample, "--name", "author", "--output", profile)
        self.assertEqual(code, 0)
        self.assertEqual(result["sources"], 1)
        data = json.loads(profile.read_text(encoding="utf-8"))
        self.assertGreaterEqual(data["metrics"]["sentences"]["count"], 3)
        self.assertNotIn("研究问题来自", profile.read_text(encoding="utf-8"))
        code, report = self.run_cli("audit", sample, "--profile", profile)
        self.assertEqual(code, 0)
        self.assertTrue(all(item["withinTolerance"] for item in report["comparisons"]))

    def test_learn_docx(self):
        document = self.base / "sample.docx"
        xml = """<?xml version='1.0' encoding='UTF-8' standalone='yes'?>
<w:document xmlns:w='http://schemas.openxmlformats.org/wordprocessingml/2006/main'><w:body>
<w:p><w:r><w:t>第一句用于说明研究背景。</w:t></w:r></w:p>
<w:p><w:r><w:t>第二句介绍具体方法。</w:t></w:r></w:p>
<w:p><w:r><w:t>第三句给出谨慎结论。</w:t></w:r></w:p>
</w:body></w:document>"""
        with zipfile.ZipFile(document, "w") as archive:
            archive.writestr("word/document.xml", xml)
        profile = self.base / "docx-style.json"
        code, result = self.run_cli("learn", document, "--output", profile)
        self.assertEqual(code, 0)
        self.assertEqual(result["metrics"]["sentences"]["count"], 3)


if __name__ == "__main__":
    unittest.main()
