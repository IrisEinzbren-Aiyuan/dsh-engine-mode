"""Tests for DOCX format-profile learning, updating, and auditing."""

import contextlib
import importlib.util
import io
import json
import tempfile
import unittest
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skills" / "document-format-studio" / "scripts" / "docx_profile.py"
SPEC = importlib.util.spec_from_file_location("docx_profile", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


STYLES = """<?xml version='1.0' encoding='UTF-8' standalone='yes'?>
<w:styles xmlns:w='http://schemas.openxmlformats.org/wordprocessingml/2006/main'>
<w:docDefaults><w:pPrDefault><w:pPr><w:spacing w:after='0'/></w:pPr></w:pPrDefault>
<w:rPrDefault><w:rPr><w:rFonts w:ascii='Times New Roman' w:eastAsia='宋体'/></w:rPr></w:rPrDefault></w:docDefaults>
<w:style w:type='paragraph' w:styleId='Normal'><w:name w:val='Normal'/><w:pPr><w:jc w:val='both'/><w:spacing w:line='360' w:lineRule='auto'/><w:ind w:firstLine='480'/></w:pPr><w:rPr><w:rFonts w:ascii='Times New Roman' w:eastAsia='楷体'/><w:sz w:val='24'/></w:rPr></w:style>
</w:styles>"""


def document_xml(margin):
    return f"""<?xml version='1.0' encoding='UTF-8' standalone='yes'?>
<w:document xmlns:w='http://schemas.openxmlformats.org/wordprocessingml/2006/main'><w:body>
<w:p><w:pPr><w:pStyle w:val='Normal'/></w:pPr><w:r><w:t>论文正文不进入格式档案。</w:t></w:r></w:p>
<w:sectPr><w:pgSz w:w='11906' w:h='16838'/><w:pgMar w:top='1417' w:right='{margin}' w:bottom='1417' w:left='{margin}' w:header='851' w:footer='992' w:gutter='0'/></w:sectPr>
</w:body></w:document>"""


def create_docx(path, margin="1474"):
    with zipfile.ZipFile(path, "w") as archive:
        archive.writestr("word/styles.xml", STYLES)
        archive.writestr("word/document.xml", document_xml(margin))


class DocxProfileTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.base = Path(self.temporary.name)
        self.reference = self.base / "reference.docx"
        create_docx(self.reference)
        self.profile = self.base / "format.json"

    def tearDown(self):
        self.temporary.cleanup()

    def run_cli(self, *arguments):
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            code = MODULE.main([str(item) for item in arguments])
        return code, json.loads(output.getvalue())

    def test_learn_update_and_audit(self):
        code, result = self.run_cli("learn", self.reference, "--output", self.profile)
        self.assertEqual(code, 0)
        self.assertEqual(result["sections"], 1)
        profile_text = self.profile.read_text(encoding="utf-8")
        self.assertNotIn("论文正文", profile_text)
        profile = json.loads(profile_text)
        self.assertEqual(profile["styles"]["Normal"]["rPr"]["sz"], "24")
        self.assertEqual(self.run_cli("audit", self.reference, "--profile", self.profile)[0], 0)

        code, _ = self.run_cli("update", self.profile, "--set", "sections.0.margins.left=1440", "--set", "sections.0.margins.right=1440")
        self.assertEqual(code, 0)
        self.assertEqual(self.run_cli("audit", self.reference, "--profile", self.profile)[0], 1)
        changed = self.base / "changed.docx"
        create_docx(changed, margin="1440")
        code, audit = self.run_cli("audit", changed, "--profile", self.profile)
        self.assertEqual(code, 0, audit)

    def test_protected_profile_path(self):
        self.run_cli("learn", self.reference, "--output", self.profile)
        code, result = self.run_cli("update", self.profile, "--set", "source.path=other.docx")
        self.assertEqual(code, 2)
        self.assertIn("Protected", result["error"])


if __name__ == "__main__":
    unittest.main()
