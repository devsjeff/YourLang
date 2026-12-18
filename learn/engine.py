"""Run short exercises in a disposable browser worker. No server or database."""
import builtins
import json
import math
import traceback
from pathlib import Path

from yourlang import diagnostics, lessons, i18n
from yourlang.profile import Profile
from yourlang.sandbox.runner import _drawing_tools
from yourlang.translator import from_python, to_python, TranslationError


PROFILES = {}
for path in Path("yourlang/presets").glob("*.json"):
    profile = Profile.from_dict(json.loads(path.read_text()), builtin=True)
    PROFILES[profile.id] = profile


def course(examples):
    translations = {lang: i18n.pack(lang) for lang in ("hi", "zh")}
    return {"topics": lessons.TOPICS, "translations": translations,
            "examples": {key: [from_python(code, p) for code in examples]
                         for key, p in PROFILES.items()},
            "profiles": {key: p.native for key, p in PROFILES.items()}}


class WaitingForInput(BaseException):
    pass


def exercise(program, answers):
    lines = []
    strokes = []
    remaining = iter(answers)
    count = 0

    def say(*words, sep=" ", end="\n", flush=False):
        nonlocal count
        line = sep.join(map(str, words)) + end
        count += len(line) + 1
        if count > 12000:
            raise ValueError("Too much output. Try a smaller loop.")
        lines.append(line)

    def ask(question=""):
        answer = next(remaining, None)
        if answer is None:
            raise WaitingForInput(str(question)[:240])
        return str(answer)

    def toolbox(name, *args, **kwargs):
        if name == "math":
            return math
        raise ImportError("This editor supports the math module and built-in drawing commands.")

    names = ("abs all any bin bool chr dict divmod enumerate filter float format frozenset "
             "hex int isinstance len list map max min oct ord pow range reversed round set "
             "slice sorted str sum tuple type zip Exception ValueError TypeError IndexError")
    allowed = {name: getattr(builtins, name) for name in names.split()}
    allowed.update(print=say, input=ask, __import__=toolbox)
    env = {"__builtins__": allowed, "__name__": "__main__", **_drawing_tools(strokes.append)}
    try:
        exec(program, env)
    except WaitingForInput as needed:
        return {"output": "".join(lines), "question": str(needed), "strokes": strokes}
    return {"output": "".join(lines), "strokes": strokes}


def evaluate(job):
    source = job["source"]
    profile = PROFILES[job.get("profile", "python")]
    lang = job.get("lang", "en")
    result = None
    try:
        if profile.id != "python":
            result = to_python(source, profile)
        python = result.python if result else source
        tree, error = diagnostics.compile_check(python)
        error = error or diagnostics.safety_check(tree)
        if error:
            return {"error": diagnostics.friendly(error, result, profile, source)}
        program = compile(tree, diagnostics.FILENAME, "exec")
        lesson = job.get("lesson")
        if not lesson:
            return {**exercise(program, job.get("answers", [])), "python": python}
        # All the lesson inputs are examples. Re-run with fresh variables for each test.
        for case in lesson["cases"] or [None]:
            answers = case["inputs"] if case else []
            report = exercise(program, answers)
            report["inputs"] = answers
            if "question" in report:
                return {"retry": "Your program asks too many questions. Check the number of input() calls."}
            if case and report["output"].strip() != "\n".join(case["expect"]).strip():
                expected = "\n".join(case["expect"]) or "(no output)"
                return {**report, "retry": "Try again. The expected output is", "expected": expected}
        if lesson["draw"]:
            for ok, note in lessons.draw_goals(report["strokes"], lesson["draw"], lang):
                if not ok:
                    return {**report, "retry": note}
        for need in lesson["need"]:
            if not lessons._uses(tree, need):
                return {**report, "retry": lessons._need_label(need, profile, lang)}
        return {**report, "passed": True, "cases": len(lesson["cases"])}
    except TranslationError as exc:
        return {"error": diagnostics.from_translation_error(exc, source)}
    except Exception as exc:
        frames = traceback.extract_tb(exc.__traceback__)
        line = next((f.lineno for f in reversed(frames) if f.filename == diagnostics.FILENAME), 1)
        raw = {"etype": type(exc).__name__, "msg": str(exc)[:350], "line": line}
        return {"error": diagnostics.friendly(raw, result, profile, source)}


def run(job):
    return json.dumps(evaluate(json.loads(job)), ensure_ascii=True)
