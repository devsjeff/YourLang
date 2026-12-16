"""Translated lessons. Run with:  python -m unittest discover -s tests -v"""

import json
import os
import re
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from yourlang import i18n, lessons  # noqa: E402
from yourlang.app import App  # noqa: E402
from yourlang.catalog import EXAMPLES, load_presets  # noqa: E402
from yourlang.sandbox import Limits  # noqa: E402
from yourlang.server import make_server  # noqa: E402
from yourlang.storage import Store  # noqa: E402

PRESETS = load_presets()
PLACEHOLDER = re.compile(r"\[\[(\w+)\]\]")
PACKS = [c for c in i18n.available()]


class PackShapeTests(unittest.TestCase):
    def test_there_are_packs(self):
        self.assertIn("hi", PACKS)
        self.assertIn("zh", PACKS)

    def test_every_level_is_translated_and_keeps_its_placeholders(self):
        for code in PACKS:
            pack = i18n.pack(code)
            for lid, lesson in lessons.LESSONS.items():
                with self.subTest(lang=code, level=lid):
                    tr = pack["levels"].get(lid)
                    self.assertIsNotNone(tr, "missing level")
                    for field in ("title", "story", "task"):
                        self.assertTrue(tr[field].strip(), field)
                    # same number of hints, and the same [[words]] the English text relies on
                    self.assertEqual(len(tr["hints"]), len(lesson["hints"]))
                    for field in ("story", "task"):
                        self.assertEqual(sorted(PLACEHOLDER.findall(tr[field])),
                                         sorted(PLACEHOLDER.findall(lesson[field])), field)
                    for mine, theirs in zip(tr["hints"], lesson["hints"]):
                        self.assertEqual(sorted(PLACEHOLDER.findall(mine)),
                                         sorted(PLACEHOLDER.findall(theirs)))

    def test_topics_and_examples_are_translated(self):
        for code in PACKS:
            pack = i18n.pack(code)
            for topic in lessons.TOPICS:
                self.assertIn(topic["id"], pack["topics"], (code, topic["id"]))
                self.assertTrue(pack["topics"][topic["id"]]["title"])
            for ex in EXAMPLES:
                self.assertIn(ex["id"], pack["examples"], (code, ex["id"]))

    def test_starter_comments_are_all_covered(self):
        for code in PACKS:
            table = i18n.pack(code)["comments"]
            for lesson in lessons.LESSONS.values():
                for line in lesson["starter"].splitlines():
                    if line.lstrip().startswith("#"):
                        self.assertIn(line.lstrip()[1:].strip(), table, (code, lesson["id"]))

    def test_goal_and_note_templates_format_cleanly(self):
        for code in PACKS:
            pack = i18n.pack(code)
            for key, template in {**pack["goals"], **pack["notes"]}.items():
                with self.subTest(lang=code, key=key):
                    names = set(re.findall(r"\{(\w+)\}", template))
                    self.assertLessEqual(names, {"n", "name", "typed"})
                    template.format(n=1, name="x", typed="y")
            for key, template in pack["block_tip"].items():
                template.format(open="{", close="}")

    def test_bad_language_codes_are_ignored(self):
        for bad in (None, "", "../server", "xx", 5, "en", "x" * 40):
            self.assertEqual(i18n.pack(bad), {})


class PresentedLessonTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="yourlang-i18n-")
        cls.app = App(Store(os.path.join(cls.tmp, "i18n.db")), Limits(run_seconds=8))

    def test_hindi_lesson_uses_the_learners_own_words(self):
        shown = self.app.lesson("say-1", "hindi", "hi")
        self.assertEqual(shown["title"], "पहले शब्द")
        self.assertIn("छापो", shown["story"])      # [[print]] became the Hindi word
        self.assertNotIn("[[", json.dumps(shown, ensure_ascii=False))
        self.assertIn("# quote marks के बीच Hello लिखो", shown["starter"])

    def test_english_is_the_fallback(self):
        plain = self.app.lesson("say-1", "python")
        for lang in (None, "fr", "ar", "ru", "es"):
            self.assertEqual(self.app.lesson("say-1", "python", lang)["title"], plain["title"])

    def test_chinese_goals_and_notes(self):
        shown = self.app.lesson("draw-4", "chinese", "zh")
        self.assertTrue(all(re.search(r"[一-鿿]", g) for g in shown["goals"]), shown["goals"])
        wrong = self.app.check("draw-3", "forward(80)\n", "python", 0, "zh")
        self.assertFalse(wrong["passed"])
        self.assertTrue(any(re.search(r"[一-鿿]", c["label"]) for c in wrong["checks"]))

    def test_every_solution_still_passes_with_translated_labels(self):
        for lesson in lessons.LESSONS.values():
            for lang in ("hi", "zh"):
                with self.subTest(level=lesson["id"], lang=lang):
                    report = self.app.check(lesson["id"], lesson["solution"], "python", 0, lang)
                    self.assertTrue(report["passed"], report["checks"])

    def test_bootstrap_and_examples_are_translated(self):
        boot = self.app.bootstrap("hi")
        self.assertEqual(boot["topics"][0]["title"], "बोलो")
        self.assertIn("hi", boot["content_languages"])
        self.assertEqual(self.app.bootstrap()["topics"][0]["title"], "Say it")
        examples = self.app.examples("python", "zh")
        self.assertEqual(examples[0]["title"], "你好")


class PlayRoutesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="yourlang-play-")
        cls.app = App(Store(os.path.join(cls.tmp, "play.db")), Limits(run_seconds=5))
        cls.server = make_server(cls.app, "127.0.0.1", 0)
        cls.port = cls.server.server_address[1]
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def get(self, path):
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{self.port}{path}", timeout=20) as res:
                return res.status, res.read(), res.headers
        except urllib.error.HTTPError as exc:
            return exc.code, exc.read(), exc.headers

    def test_home_is_the_play_app_and_the_ide_moved_to_studio(self):
        status, body, headers = self.get("/")
        self.assertEqual(status, 200)
        self.assertIn(b"/play/js/main.js", body)
        self.assertIn("default-src 'self'", headers["Content-Security-Policy"])
        status, body, headers = self.get("/studio")
        self.assertEqual(status, 200)
        self.assertNotIn(b"/play/js/main.js", body)
        self.assertIn("Content-Security-Policy", headers)
        self.assertEqual(self.get("/play/")[0], 200)

    def test_play_assets_are_served_and_nothing_escapes(self):
        for path in ("/play/js/main.js", "/play/js/strings.js", "/play/play.css"):
            self.assertEqual(self.get(path)[0], 200, path)
        for path in ("/play/../run.py", "/lessons_i18n/hi.json", "/../yourlang/lessons_i18n/hi.json"):
            self.assertEqual(self.get(path)[0], 404, path)

    def test_bootstrap_takes_a_language(self):
        import json
        status, body, _ = self.get("/api/bootstrap?lang=zh")
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body)["topics"][0]["title"], "说话")
        status, body, _ = self.get("/api/bootstrap?lang=%2E%2E%2Fx")  # hostile value: ignored
        self.assertEqual(json.loads(body)["topics"][0]["title"], "Say it")

    def test_every_ui_string_table_has_the_same_keys(self):
        """strings.js: each language must define every English key (no silent English leaks)."""
        import re
        path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                            "web", "play", "js", "strings.js")
        with open(path, encoding="utf-8") as fh:
            text = fh.read()
        blocks = re.findall(r"^  (\w+): \{\n(.*?)^  \},", text, flags=re.S | re.M)
        keys = {name: set(re.findall(r"\b([a-zA-Z0-9]+):\s*[\"`]", body)) for name, body in blocks}
        self.assertEqual(set(keys), {"en", "hi", "hn", "zh", "es", "fr", "ar", "ru"})
        for name, found in keys.items():
            self.assertEqual(keys["en"] - found, set(), f"{name} is missing keys")
            self.assertEqual(found - keys["en"], set(), f"{name} has unknown keys")


if __name__ == "__main__":
    unittest.main()
