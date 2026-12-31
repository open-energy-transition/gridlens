#!/usr/bin/env python3
"""Tests for check_links.py. Run: python3 -m unittest discover -s scripts -p 'test_*.py'"""
import contextlib
import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_links as cl  # noqa: E402

WEB = "http" + "s://"  # split, so the check does not flag the examples in this file


class Problems(unittest.TestCase):
    def test_ordinary_sources_pass(self):
        for link in ("spp.org/documents/69814/2022%20assessment%20v1.0.pdf", "www.nyiso.com/a?download=1",
                     "github.com/PyPSA/PyPSA/blob/master/setup.py", "example.com/"):
            self.assertEqual(cl.problems(WEB + link), [], link)

    def test_suspicious_links_are_flagged(self):
        for link in ("nerc.com@evil.example/a.pdf", "xn--nrc-dma.com/", "nеrc.com/", "10.0.0.1/a", "2130706433/", "0x7f.1/", "[::1]/", "[broken/",
                     "bit.ly/3abc", "BIT.LY./3abc", "x.org/report.pdf.exe", "x.org/setup%2Eexe", "x.org/get?file=setup.msi", "x.org/data.zip"):
            self.assertTrue(cl.problems(WEB + link), link)

    def test_other_than_web_addresses_are_flagged(self):
        for link in ("javascript" + ":alert(1)", "ftp" + "://x.org/a.pdf", "internal ref"):
            self.assertEqual(cl.problems(link), ["not a web address"], link)

    def test_packages_only_from_the_npm_registry(self):
        lock = "package-lock.json"
        self.assertEqual(cl.problems(WEB + "registry.npmjs.org/react/-/react-19.3.1.tgz", lock), [])
        self.assertTrue(cl.problems(WEB + "evil.example/react-19.3.1.tgz", lock))


class Links(unittest.TestCase):
    def test_punctuation_and_escapes(self):
        self.assertEqual(cl.links(f"See [a]({WEB}x.org/a), {WEB}x.org/b_(c)."), {WEB + "x.org/a", WEB + "x.org/b_(c)"})
        self.assertEqual(cl.links(r'"https:\/\/x.org\/a" "\u0068ttps:\u002f/x.org/b"'), {WEB + "x.org/a", WEB + "x.org/b"})
        self.assertEqual(cl.links(f"starts with {WEB}, then"), set())


class PullRequest(unittest.TestCase):
    """main() on a small repository."""

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.addCleanup(os.chdir, os.getcwd())
        os.chdir(folder.name)
        self.git("init", "-q")
        self.write(cl.CATALOGUE, json.dumps({"id": "A", "source_url": f"{WEB}bit.ly/old", "notes": ""}) + "\n")
        self.write("README.md", f"{WEB}bit.ly/readme\n")
        self.commit()

    def git(self, *args):
        subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", *args], check=True, capture_output=True)

    def write(self, name, text):
        Path(name).parent.mkdir(parents=True, exist_ok=True)
        Path(name).write_text(text, encoding="utf-8")

    def commit(self):
        self.git("add", "-A")
        self.git("commit", "-q", "-m", "x")

    def check(self, threats=("evil.example",)):
        """(exit code, output) with a stand-in for the downloaded list."""
        body = io.BytesIO("\n".join(["# list", *threats]).encode())
        out = io.StringIO()
        with mock.patch.object(cl.urllib.request, "urlopen", return_value=body), mock.patch.object(cl, "MIN_THREATS", 1), \
                mock.patch.object(sys, "argv", ["check_links.py", "HEAD^"]), contextlib.redirect_stdout(out):
            return cl.main(), out.getvalue()

    def test_edited_row_with_its_old_link_passes(self):
        self.write(cl.CATALOGUE, json.dumps({"id": "A", "source_url": f"{WEB}bit.ly/old", "notes": "new date"}) + "\n")
        self.write("README.md", f"Text {WEB}bit.ly/readme\n")
        self.commit()
        self.assertEqual(self.check(), (0, "0 new link(s)\n"))

    def test_new_safe_link_passes(self):
        self.write("README.md", f"{WEB}notevil.example/a.pdf\n")
        self.commit()
        self.assertEqual(self.check()[0], 0)

    def test_listed_domain_and_its_subdomains_are_flagged_and_unclickable(self):
        self.write("src/new page.tsx", f"<a href='{WEB}www.evil.example/a.pdf'>\n")
        self.commit()
        code, out = self.check()
        self.assertEqual(code, 1)
        self.assertIn(f"malware/phishing list: {WEB}www.evil.example/a.pdf (in src/new page.tsx)".replace("http", "hxxp"), out)
        self.assertNotIn("http", out)

    def test_trusted_site_passes_but_only_the_list_is_ignored(self):
        self.write("README.md", f"{WEB}www.baringa.com/a.pdf\n")
        self.commit()
        self.assertEqual(self.check(threats=("baringa.com",))[0], 0)
        for link in ("www.baringa.com/setup.exe", "baringa.com.evil.example/a.pdf"):
            self.write("README.md", f"{WEB}{link}\n")
            self.commit()
            self.assertEqual(self.check(threats=("baringa.com", "evil.example"))[0], 1, link)

    def test_bad_link_field_is_flagged(self):
        self.write(cl.CATALOGUE, json.dumps({"id": "B", "source_url": "data:text/html,x"}) + "\n")
        self.commit()
        self.assertEqual(self.check()[0], 1)

    def test_gitattributes_cannot_hide_a_file(self):
        self.write(".gitattributes", "* -diff\n")
        self.write("README.md", f"{WEB}evil.example/\n")
        self.commit()
        self.assertEqual(self.check()[0], 1)

    def test_added_line_that_looks_like_a_diff_header(self):
        self.write("README.md", f"++ b/data\n{WEB}evil.example/\n")
        self.commit()
        self.assertEqual(self.check()[0], 1)

    def test_broken_list_fails(self):
        self.write("README.md", f"{WEB}example.com/\n")
        self.commit()
        code, out = self.check(threats=())
        self.assertEqual(code, 1)
        self.assertIn("could not be loaded", out)


if __name__ == "__main__":
    unittest.main()
