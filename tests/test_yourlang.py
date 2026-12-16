"""Run with:  python -m unittest discover -s tests -v"""

import contextlib
import io
import json
import os
import random
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from yourlang import lessons  # noqa: E402
from yourlang.app import ApiError, App  # noqa: E402
from yourlang.catalog import EXAMPLES, load_presets  # noqa: E402
from yourlang.diagnostics import compile_check, friendly, lint, safety_check  # noqa: E402
from yourlang.profile import Profile  # noqa: E402
from yourlang.sandbox import Limits, SandboxManager  # noqa: E402
from yourlang.server import make_server  # noqa: E402
from yourlang.spec import SPEC  # noqa: E402
from yourlang.storage import Store  # noqa: E402
from yourlang.translator import TranslationError, convert, from_python, to_python  # noqa: E402

PRESETS = load_presets()


DRAWING = [w for w, c, _ in SPEC if c == "drawing"]


def run_py(python: str) -> str:
    """Run trusted test code. Drawing calls are printed so they can be compared."""
    buf = io.StringIO()
    scope = {"__name__": "__main__"}
    for name in DRAWING:
        scope[name] = lambda *args, _name=name: print(_name, *args)
    random.seed(7)
    with contextlib.redirect_stdout(buf):
        exec(compile(python, "<test>", "exec"), scope)
    return buf.getvalue()


def braces(**words):
    return Profile("b", "Braces", words, options={"block_style": "delimited"})


class PresetTests(unittest.TestCase):
    def test_all_presets_are_valid(self):
        self.assertGreaterEqual(len(PRESETS), 10)
        for pid, profile in PRESETS.items():
            self.assertEqual(profile.validate(), [], f"preset {pid} has problems")

    def test_examples_round_trip_in_every_language(self):
        for pid, profile in PRESETS.items():
            for ex in EXAMPLES:
                with self.subTest(preset=pid, example=ex["id"]):
                    mine = from_python(ex["code"], profile)
                    python = to_python(mine, profile).python
                    tree, err = compile_check(python)
                    self.assertIsNone(err, f"{pid}/{ex['id']}: {err}\n{mine}\n---\n{python}")
                    self.assertIsNone(safety_check(tree))
                    if "input(" not in ex["code"]:
                        self.assertEqual(run_py(python), run_py(ex["code"]))

    def test_examples_actually_use_the_language(self):
        code = from_python(EXAMPLES[2]["code"], PRESETS["hindi"])
        self.assertIn("अगर", code)
        self.assertIn("वरना अगर", code)
        self.assertNotIn("print", code)

    def test_convert_between_languages(self):
        hinglish = from_python(EXAMPLES[6]["code"], PRESETS["hinglish"])
        for target in ("chinese", "arabic", "emoji", "kids"):
            other = convert(hinglish, PRESETS["hinglish"], PRESETS[target])
            back = to_python(other, PRESETS[target]).python
            self.assertEqual(run_py(back), run_py(EXAMPLES[6]["code"]), target)


class TranslatorTests(unittest.TestCase):
    def test_phrases_and_longest_match(self):
        p = PRESETS["hinglish"]
        py = to_python("agar x:\n    pass\nwarna agar y:\n    pass\nnahi to:\n    pass\n", p).python
        self.assertEqual(py, "if x:\n    pass\nelif y:\n    pass\nelse:\n    pass\n")

    def test_native_digits_punctuation_and_quotes(self):
        p = PRESETS["hindi"]
        self.assertEqual(run_py(to_python("छापो（१२ + ३）", p).python), "15\n")
        self.assertEqual(run_py(to_python("छापो(“नमस्ते”)", p).python), "नमस्ते\n")
        self.assertEqual(run_py(to_python("打印（３ × ４）", PRESETS["chinese"]).python), "12\n")
        self.assertEqual(run_py(to_python("اطبع(٤ + ٥)", PRESETS["arabic"]).python), "9\n")

    def test_strings_and_comments_are_left_alone(self):
        p = PRESETS["hinglish"]
        py = to_python('likho("agar warna")  # agar yahan\n', p).python
        self.assertEqual(py, 'print("agar warna")  # agar yahan\n')

    def test_fstring_expressions_are_translated(self):
        p = PRESETS["hinglish"]
        py = to_python('x = [1, 2]\nlikho(f"{lambai(x)} cheezein, {{agar}} {x[0]:>3}")\n', p).python
        self.assertEqual(run_py(py), "2 cheezein, {agar}   1\n")

    def test_keyword_after_dot_is_not_translated(self):
        p = PRESETS["hinglish"]
        self.assertEqual(to_python("a.hai = 1\na.jodo(2)\n", p).python, "a.hai = 1\na.append(2)\n")

    def test_python_words_still_work(self):
        self.assertEqual(run_py(to_python("if True:\n    likho(1)\n", PRESETS["hinglish"]).python), "1\n")

    def test_case_insensitive_option(self):
        self.assertEqual(run_py(to_python("When YES:\n    Say(1)\n", PRESETS["kids"]).python), "1\n")
        self.assertEqual(to_python("Agar x:\n", PRESETS["hinglish"]).python, "Agar x:\n")

    def test_line_map_in_indent_mode_is_identity(self):
        r = to_python("likho(1)\n\nlikho(2)\n", PRESETS["hinglish"])
        self.assertEqual(r.line_map[:3], [1, 2, 3])

    def test_delimited_blocks(self):
        p = braces(**{"if": ["agar"], "else": ["warna"], "elif": ["warna agar"],
                      "print": ["likho"], "def": ["kaam"], "return": ["wapas"]})
        src = (
            'kaam f(x) {\n'
            '    d = {"a": 1, "b": {2, 3}}\n'
            '    agar x in {1, 2} { likho("small"); likho(d["a"]) }\n'
            '    warna agar x > 5\n'
            '    {\n'
            '        likho("big")\n'
            '    } warna { }\n'
            '    wapas x\n'
            '}\n'
            'for i in [1, 3, 9] { f(i) }\n')
        r = to_python(src, p)
        self.assertEqual(run_py(r.python), "small\n1\nbig\n")
        py_lines = r.python.split("\n")
        self.assertEqual(r.source_line(py_lines.index('        print("big")') + 1), 6)
        self.assertEqual(r.source_line(py_lines.index("    return x") + 1), 8)

    def test_delimited_with_words_and_emoji(self):
        p = Profile("w", "Words", {"if": ["agar"], "print": ["likho"]},
                    options={"block_style": "delimited", "block_open": "shuru", "block_close": "khatam"})
        self.assertEqual(run_py(to_python("agar 1 < 2 shuru\nlikho('ok')\nkhatam\n", p).python), "ok\n")
        emoji = PRESETS["emoji"]
        self.assertEqual(run_py(to_python("🔁✅👉\n🤔1<2👉📢('hi')👈\n🛑\n👈", emoji).python), "hi\n")

    def test_delimited_errors(self):
        p = braces()
        with self.assertRaises(TranslationError) as cm:
            to_python("if x {\n    y = 1\n", p)
        self.assertEqual((cm.exception.code, cm.exception.line), ("unclosed_block", 1))
        with self.assertRaises(TranslationError) as cm:
            to_python("x = 1\n}\n", p)
        self.assertEqual((cm.exception.code, cm.exception.line), ("unexpected_close", 2))

    def test_python_to_delimited_and_back(self):
        p = braces()
        src = "def f(n):\n    if n > 1:\n        return n * f(n - 1)\n    return 1\n\nprint(f(5))\n"
        mine = from_python(src, p)
        self.assertIn("def f(n) {", mine)
        self.assertEqual(mine.count("}"), 2)
        self.assertEqual(run_py(to_python(mine, p).python), "120\n")


class ProfileTests(unittest.TestCase):
    def issues(self, words, **options):
        return Profile("t", "T", words, options=options).validate()

    def test_duplicate_word(self):
        self.assertTrue(self.issues({"if": ["x1"], "for": ["x1"]}))

    def test_clash_with_python_word(self):
        self.assertTrue(self.issues({"if": ["for"]}))
        self.assertEqual(self.issues({"if": ["if", "agar"]}), [])

    def test_bad_shapes(self):
        self.assertTrue(self.issues({"if": ["1st"]}))
        self.assertTrue(self.issues({"if": ["+"]}))
        self.assertTrue(self.issues({"if": ['a"b']}))
        self.assertTrue(self.issues({"if": ["?? agar"]}))
        self.assertEqual(self.issues({"if": ["=>"], "else": ["🙃"]}), [])

    def test_block_delimiters(self):
        self.assertTrue(self.issues({}, block_style="delimited", block_open="x", block_close="x"))
        self.assertTrue(self.issues({}, block_style="delimited", block_open="(", block_close=")"))
        self.assertEqual(self.issues({}, block_style="delimited", block_open="(((", block_close=")))"), [])

    def test_unknown_python_words_are_dropped(self):
        self.assertEqual(Profile("t", "T", {"nonsense": ["x"], "if": "agar"}).words, {"if": ["agar"]})


class DiagnosticTests(unittest.TestCase):
    def explain(self, code, profile):
        result = to_python(code, profile)
        _, raw = compile_check(result.python)
        if raw is None:
            try:
                exec(compile(result.python, "<yourlang>", "exec"), {})
            except Exception as exc:  # noqa: BLE001
                tb = exc.__traceback__
                while tb.tb_next:
                    tb = tb.tb_next
                raw = {"etype": type(exc).__name__, "msg": str(exc), "line": tb.tb_lineno}
        return friendly(raw, result, profile, code)

    def test_name_error_suggests_users_word(self):
        err = self.explain("likho(1)\nlikh(2)\n", PRESETS["hinglish"])
        self.assertEqual((err["type"], err["line"], err["suggestion"]), ("NameError", 2, "likho"))

    def test_syntax_error_position_and_keyword_suggestion(self):
        err = self.explain("x = 5\nagr x > 2:\n    likho(x)\n", PRESETS["hinglish"])
        self.assertEqual((err["type"], err["line"], err["suggestion"]), ("SyntaxError", 2, "agar"))

    def test_messages_use_the_users_words(self):
        err = self.explain('likho("a" + 1)\n', PRESETS["hinglish"])
        self.assertEqual(err["type"], "TypeError")
        self.assertIn("shabd", err["hint"])
        self.assertIn('"ank"', err["message"])  # Python's 'int', in the user's word

    def test_error_line_in_delimited_code(self):
        p = braces(**{"print": ["likho"]})
        err = self.explain("x = 1\nif x {\n\n    likho(1 / 0)\n}\n", p)
        self.assertEqual((err["type"], err["line"]), ("ZeroDivisionError", 4))

    def test_lint_warns_about_shadowing(self):
        warnings = lint("ginti = 5\nx = ginti\n", PRESETS["hinglish"])
        self.assertEqual([(w["type"], w["line"]) for w in warnings], [("Shadow", 1)])
        self.assertEqual(lint("x = ginti(5)\nif x == 3:\n    pass\n", PRESETS["hinglish"]), [])

    def test_safety_check(self):
        tree, _ = compile_check("x = ().__class__.__bases__\n")
        self.assertEqual(safety_check(tree)["etype"], "SecurityError")
        tree, _ = compile_check("class A:\n    def __init__(self):\n        self.x = 1\n")
        self.assertIsNone(safety_check(tree))


class SandboxTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.manager = SandboxManager(Limits(run_seconds=3))

    def go(self, code, inputs=()):
        run = self.manager.start(code)
        for answered, text in enumerate(inputs):
            deadline = time.time() + 10
            while time.time() < deadline and not run.finished:
                asked = sum(e["type"] == "input" for e in run.events)
                if asked > answered and run.send_input(text):
                    break
                time.sleep(0.02)
        self.assertTrue(run.wait(30), "run did not finish")
        return run

    def test_output_and_allowed_modules(self):
        run = self.go("import math, random, statistics\nprint('नमस्ते', math.sqrt(16))")
        self.assertEqual((run.status, run.output()), ("ok", "नमस्ते 4.0\n"))

    def test_input(self):
        run = self.go("a = input('name? ')\nb = input()\nprint(a, b)", ["Asha", "Ravi"])
        self.assertEqual((run.status, run.output()), ("ok", "name? Asha Ravi\n"))

    def test_runtime_error_report(self):
        run = self.go("def f():\n    return 1 / 0\nf()")
        self.assertEqual(run.status, "error")
        self.assertEqual((run.error()["etype"], run.error()["line"]), ("ZeroDivisionError", 2))

    def test_infinite_loop_is_stopped(self):
        run = self.go("while True:\n    pass")
        self.assertEqual(run.status, "timeout")

    def test_output_flood_is_stopped(self):
        run = self.go("while True:\n    print('x' * 1000)")
        self.assertEqual(run.status, "output_limit")

    def test_stop(self):
        run = self.manager.start("import time\ntime.sleep(30)")
        time.sleep(0.4)
        run.stop()
        self.assertTrue(run.wait(10))
        self.assertEqual(run.status, "stopped")

    def test_cannot_touch_files_processes_or_network(self):
        target = os.path.join(tempfile.gettempdir(), "yourlang-should-not-exist.txt")
        escape = "import random\nos = random._os\nb = vars(os.sys.modules['builtins'])\n"
        attacks = {
            "open": "open('x.txt', 'w')",
            "import os": "import os",
            "system": escape + "os.system('echo hi')",
            "write": escape + f"b['open']({target!r}, 'w').write('x')",
            "os.open": escape + f"os.open({target!r}, os.O_CREAT | os.O_WRONLY)",
            "read": escape + "print(b['open'](os.path.expanduser('~/.gitconfig')).read())",
            "socket": escape + "b['__import__']('socket')",
            "subprocess": escape + "b['__import__']('subprocess')",
            "ctypes": escape + "b['__import__']('ctypes')",
            "remove": escape + f"os.remove({target!r})",
            "dunder": "getattr((), '__class__')",
        }
        for name, code in attacks.items():
            with self.subTest(attack=name):
                run = self.go(code)
                self.assertEqual(run.status, "error", run.output())
                self.assertIn(run.error()["etype"],
                              ("PermissionError", "ImportError", "NameError", "AttributeError"))
        self.assertFalse(os.path.exists(target))

    @unittest.skipUnless(os.name == "nt", "Windows containment")
    def test_windows_containment_is_active(self):
        run = self.go("x = [0] * 10**9")
        self.assertTrue(run.contained)
        self.assertTrue(run.low_integrity)
        self.assertEqual(run.error()["etype"], "MemoryError")


class AppAndServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="yourlang-test-")
        cls.app = App(Store(os.path.join(cls.tmp, "test.db")), Limits(run_seconds=5))
        cls.server = make_server(cls.app, "127.0.0.1", 0)
        cls.port = cls.server.server_address[1]
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def call(self, method, path, body=None, headers=None):
        req = urllib.request.Request(f"http://127.0.0.1:{self.port}{path}", method=method)
        data = None
        if body is not None:
            data = json.dumps(body).encode()
            req.add_header("Content-Type", "application/json")
        for k, v in (headers or {}).items():
            req.add_header(k, v)
        try:
            with urllib.request.urlopen(req, data, timeout=20) as res:
                return res.status, res.read()
        except urllib.error.HTTPError as exc:
            return exc.code, exc.read()

    def test_static_and_bootstrap(self):
        status, body = self.call("GET", "/")
        self.assertEqual(status, 200)
        self.assertIn(b"YourLang", body)
        status, body = self.call("GET", "/api/bootstrap")
        boot = json.loads(body)
        self.assertEqual(status, 200)
        self.assertGreaterEqual(len(boot["profiles"]), 10)
        self.assertEqual(self.call("GET", "/../run.py")[0], 404)

    def test_other_websites_are_refused(self):
        body = {"code": "print(1)", "profile": "python"}
        self.assertEqual(self.call("POST", "/api/run", body, {"Origin": "https://evil.example"})[0], 403)
        self.assertEqual(self.call("POST", "/api/run", body, {"Host": "evil.example"})[0], 403)

    def test_run_and_stream(self):
        status, body = self.call("POST", "/api/run", {"code": 'likho("namaste", 2 + 3)', "profile": "hinglish"})
        self.assertEqual(status, 200)
        run_id = json.loads(body)["run_id"]
        status, stream = self.call("GET", f"/api/run/{run_id}/stream")
        events = [json.loads(line[6:]) for line in stream.decode().split("\n") if line.startswith("data: ")]
        self.assertEqual(events[0], {"type": "stdout", "text": "namaste 5\n"})
        self.assertEqual(events[-1]["status"], "ok")

    def test_run_reports_errors_in_user_terms(self):
        res = self.app.run("agar 1 > 0\n    likho(1)\n", "hinglish")
        self.assertIsNone(res["run_id"])
        self.assertEqual((res["error"]["type"], res["error"]["line"]), ("SyntaxError", 1))
        res = self.app.run("x = 5\nlikho(x / 0)\n", "hinglish")
        run = self.app.get_run(res["run_id"])
        self.assertTrue(run.wait(20))
        self.assertEqual((run.error()["type"], run.error()["line"]), ("ZeroDivisionError", 2))
        self.assertEqual(run.error()["title"], "You can't divide by zero")

    def test_custom_profile_lifecycle(self):
        mine = PRESETS["hinglish"].to_dict()
        mine["name"] = "Meri bhasha"
        mine["words"]["print"] = ["bolo"]
        saved = self.app.save_profile(mine)
        self.assertNotEqual(saved["id"], "hinglish")
        self.assertFalse(saved["builtin"])
        self.assertEqual(self.app.translate('bolo("hi")', saved["id"])["python"], 'print("hi")')
        out = self.app.convert('likho("hi")', "hinglish", saved["id"])
        self.assertEqual(out["code"], 'bolo("hi")')
        mine["words"]["if"] = ["for"]
        with self.assertRaises(ApiError):
            self.app.save_profile(mine)
        with self.assertRaises(ApiError):
            self.app.delete_profile("hinglish")
        self.app.delete_profile(saved["id"])

    def test_files(self):
        saved = self.app.save_file({"name": "Pehla", "code": "likho(1)", "profile_id": "hinglish"})
        self.assertEqual(self.app.get_file(saved["id"])["code"], "likho(1)")
        self.app.save_file({"id": saved["id"], "name": "Pehla", "code": "likho(2)", "profile_id": "hinglish"})
        self.assertEqual(self.app.get_file(saved["id"])["code"], "likho(2)")
        self.assertEqual(len(self.app.store.list_files()), 1)
        self.app.delete_file(saved["id"])
        self.assertEqual(self.app.store.list_files(), [])


class LessonTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="yourlang-test-")
        cls.app = App(Store(os.path.join(cls.tmp, "lessons.db")), Limits(run_seconds=8))

    def test_every_lesson_reads_well_in_every_language(self):
        for pid, profile in PRESETS.items():
            for lesson in lessons.LESSONS.values():
                with self.subTest(preset=pid, lesson=lesson["id"]):
                    shown = lessons.present(lesson, profile)
                    self.assertNotIn("[[", json.dumps(shown))
                    for key in ("starter", "solution"):
                        result = to_python(shown[key], profile)
                        _, err = compile_check(result.python)
                        self.assertIsNone(err, f"{key}: {err}\n{shown[key]}")
                    self.assertEqual(
                        compile_check(to_python(shown["solution"], profile).python)[0] is not None,
                        True)

    def test_solutions_pass_and_starters_do_not(self):
        for lesson in lessons.LESSONS.values():
            with self.subTest(lesson=lesson["id"]):
                good = self.app.check(lesson["id"], lesson["solution"], "python")
                self.assertTrue(good["passed"], (good["checks"], good["error"]))
                self.assertEqual(good["stars"], 3)
                start = self.app.check(lesson["id"], lesson["starter"], "python")
                self.assertFalse(start["passed"], start["checks"])

    def test_solutions_pass_in_other_languages(self):
        for pid in ("hinglish", "emoji", "kids", "arabic"):
            for lesson_id in ("decide-4", "loops-4", "draw-6", "tricks-4", "quest-2"):
                with self.subTest(preset=pid, lesson=lesson_id):
                    shown = self.app.lesson(lesson_id, pid)
                    report = self.app.check(lesson_id, shown["solution"], pid, 1)
                    self.assertTrue(report["passed"], (report["checks"], report["error"]))
                    self.assertEqual(report["stars"], 2)

    def test_progress_keeps_the_best_result(self):
        self.app.store.clear_progress()
        self.app.store.save_stars("say-1", 3)
        self.app.store.save_stars("say-1", 1)
        self.assertEqual(self.app.store.progress(), {"say-1": 3})
        self.app.store.clear_progress()
        self.assertEqual(self.app.store.progress(), {})

    def test_wrong_answers_explain_themselves(self):
        report = self.app.check("draw-5", "for i in range(3):\n    forward(50)\n    turn_right(90)\n", "python")
        self.assertFalse(report["passed"])
        self.assertTrue(any("90" in c["note"] for c in report["checks"]))
        report = self.app.check("say-1", 'print("Hello"', "python")
        self.assertEqual((report["passed"], report["error"]["type"]), (False, "SyntaxError"))
        with self.assertRaises(ApiError):
            self.app.check("nope", "", "python")

    def test_blocks_work_in_every_language(self):
        for pid, profile in PRESETS.items():
            for block in self.app.blocks(pid):
                with self.subTest(preset=pid, block=block["id"]):
                    _, err = compile_check(to_python(block["code"], profile).python)
                    self.assertIsNone(err, block["code"])


class DrawingAndStepTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.manager = SandboxManager(Limits(run_seconds=5))

    def go(self, code, **options):
        run = self.manager.start(code, **options)
        self.assertTrue(run.wait(30))
        return run

    def test_drawing_strokes(self):
        run = self.go("pen_color('red')\nforward(10)\nturn_right(90)\nforward(10)\ncircle(5)")
        self.assertEqual(run.status, "ok", run.error())
        strokes = [e["cmd"] for e in run.events if e["type"] == "draw"]
        self.assertEqual([s["op"] for s in strokes], ["line", "turn", "line", "circle"])
        self.assertEqual((strokes[2]["x2"], strokes[2]["y2"], strokes[2]["c"]), (10.0, 10.0, "red"))

    def test_drawing_mistakes_are_reported(self):
        run = self.go("forward('far')")
        self.assertEqual(run.error()["etype"], "TypeError")
        self.assertIn("'forward' needs a number", run.error()["msg"])
        run = self.go("while True:\n    turn_left(1)")
        self.assertEqual(run.status, "error")
        self.assertIn("strokes", run.error()["msg"])

    def test_steps_report_lines_and_variables(self):
        run = self.go("x = 1\nfor i in range(2):\n    x = x + i\nprint(x)", trace=True)
        self.assertEqual((run.status, run.output()), ("ok", "2\n"), run.error())
        steps = [e for e in run.events if e["type"] == "step"]
        self.assertEqual(steps[0]["line"], 1)
        self.assertIsNone(steps[-1]["line"])
        self.assertIn(["x", "2"], steps[-1]["vars"])

    def test_steps_are_limited_and_sandbox_stays_closed(self):
        run = self.go("n = 0\nwhile n < 2000:\n    n += 1", trace=True)
        self.assertEqual(run.status, "ok")
        self.assertEqual(sum(e["type"] == "step" for e in run.events), 400)
        self.assertTrue(any(e["type"] == "step_limit" for e in run.events))
        run = self.go("open('x.txt', 'w')", trace=True)
        self.assertEqual(run.status, "error")
        run = self.go("import random\nrandom._os.sys.settrace(None)", trace=True)
        self.assertEqual(run.error()["etype"], "PermissionError")


if __name__ == "__main__":
    unittest.main(verbosity=2)
