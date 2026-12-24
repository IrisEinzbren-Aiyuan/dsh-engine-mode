"""Tests for the per-task review gate."""

import contextlib
import importlib.util
import io
import json
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skills" / "engineering-review" / "scripts" / "review_gate.py"
SPEC = importlib.util.spec_from_file_location("review_gate", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class ReviewGateTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.base = Path(self.temporary.name)
        self.root = self.base / "review"
        self.spec = self.base / "spec.md"
        self.spec.write_text("交付一份报告，并核对引用。", encoding="utf-8")
        self.artifact = self.base / "paper.txt"
        self.artifact.write_text("第一版", encoding="utf-8")

    def tearDown(self):
        self.temporary.cleanup()

    def run_cli(self, command, *arguments):
        output = io.StringIO()
        argv = ["--root", str(self.root), command]
        for argument in arguments:
            argv.append(str(argument))
        with contextlib.redirect_stdout(output):
            code = MODULE.main(argv)
        text = output.getvalue().strip()
        return code, json.loads(text) if text else {}

    def enable(self):
        return self.run_cli("enable", "--task", "task-01", "--spec", self.spec, "--roles", "task-compliance,academic")

    def submit(self):
        return self.run_cli("submit", "--task", "task-01", "--artifact", self.artifact)

    def test_review_loop_and_hash_gate(self):
        code, state = self.enable()
        self.assertEqual(code, 0)
        self.assertEqual(state["status"], "pending")
        self.assertEqual(self.submit()[0], 0)
        self.assertEqual(self.run_cli("result", "--task", "task-01", "--verdict", "fail")[0], 0)
        self.assertEqual(self.run_cli("check", "--task", "task-01", "--artifact", self.artifact)[0], 1)

        self.artifact.write_text("第二版", encoding="utf-8")
        self.assertEqual(self.submit()[0], 0)
        self.assertEqual(self.run_cli("result", "--task", "task-01", "--verdict", "pass")[0], 0)
        code, result = self.run_cli("check", "--task", "task-01", "--artifact", self.artifact)
        self.assertEqual(code, 0)
        self.assertEqual(result["round"], 2)

        self.artifact.write_text("批准后改动", encoding="utf-8")
        self.assertEqual(self.run_cli("check", "--task", "task-01", "--artifact", self.artifact)[0], 1)

    def test_tasks_are_independent_and_disable_preserves_history(self):
        self.enable()
        code, state = self.run_cli("status", "--task", "other-task")
        self.assertEqual(code, 0)
        self.assertFalse(state["enabled"])
        self.assertEqual(self.run_cli("disable", "--task", "task-01")[0], 0)
        code, state = self.run_cli("status", "--task", "task-01")
        self.assertEqual(state["status"], "disabled")
        self.assertTrue(any(event["event"] == "enabled" for event in state["events"]))
        self.assertEqual(self.run_cli("check", "--task", "task-01", "--artifact", self.artifact)[0], 1)

    def test_changed_specification_invalidates_review(self):
        self.enable()
        self.spec.write_text("任务书发生变化", encoding="utf-8")
        code, result = self.submit()
        self.assertEqual(code, 2)
        self.assertIn("changed", result["error"])

    def test_unicode_task_id(self):
        code, state = self.run_cli("enable", "--task", "论文-01", "--spec", self.spec)
        self.assertEqual(code, 0)
        self.assertEqual(state["task"], "论文-01")

    def test_invalid_task_id_is_a_controlled_error(self):
        code, result = self.run_cli("enable", "--task", "../escape", "--spec", self.spec)
        self.assertEqual(code, 2)
        self.assertIn("Task ID", result["error"])


if __name__ == "__main__":
    unittest.main()
