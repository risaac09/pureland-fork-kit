#!/usr/bin/env python3
"""Check the v2 tool: its embedded templates match v2/templates/, and it neither
sends nor stores what a person types. Run with --sync to copy the templates in."""

from __future__ import annotations

import re
import sys
import unittest
from pathlib import Path

V2 = Path(__file__).resolve().parents[1] / "v2"
PAGE = V2 / "index.html"
BLOCK = re.compile(r'(<script type="text/plain" id="tpl-([\w-]+)">)(.*?)(</script>)', re.DOTALL)


def templates() -> dict[str, str]:
    return {p.stem: p.read_text(encoding="utf-8").strip() for p in (V2 / "templates").glob("*.md")}


def sync() -> None:
    source = templates()
    page = PAGE.read_text(encoding="utf-8")
    page = BLOCK.sub(lambda m: f"{m[1]}\n{source[m[2]]}\n{m[4]}", page)
    PAGE.write_text(page, encoding="utf-8")


class V2Test(unittest.TestCase):
    def test_embedded_templates_match_files(self) -> None:
        blocks = {m[2]: m[3].strip() for m in BLOCK.finditer(PAGE.read_text(encoding="utf-8"))}
        self.assertEqual(blocks, templates(), "run: python3 scripts/test_v2.py --sync")

    def test_every_template_has_a_card(self) -> None:
        script = (V2 / "tool.js").read_text(encoding="utf-8")
        self.assertEqual(set(re.findall(r"^  '(\d-\w+)': \[", script, re.MULTILINE)), set(templates()))
        self.assertLessEqual(set(re.findall(r"card: '([^']+)'", script)), set(templates()))

    def test_tool_does_not_send_or_store(self) -> None:
        script = (V2 / "tool.js").read_text(encoding="utf-8")
        for name in ("fetch(", "XMLHttpRequest", "sendBeacon", "WebSocket", "EventSource",
                     "localStorage", "sessionStorage", "indexedDB", "document.cookie", "http"):
            self.assertNotIn(name, script)


if __name__ == "__main__":
    if "--sync" in sys.argv:
        sync()
    else:
        unittest.main()
