"""Application logic behind the HTTP API (no HTTP in here, so it is easy to test)."""

from __future__ import annotations

import re
import uuid

from . import __version__, i18n, lessons
from .catalog import BLOCKS, EXAMPLES, load_presets
from .diagnostics import (MAX_CODE_CHARS, compile_check, friendly, from_translation_error,
                          lint, safety_check)
from .profile import Profile
from .sandbox import Limits, Run, SandboxManager
from .spec import spec_payload
from .storage import Store
from .translator import TranslationError, convert, from_python, to_python


class ApiError(Exception):
    def __init__(self, message: str, status: int = 400, **extra):
        super().__init__(message)
        self.message = message
        self.status = status
        self.extra = extra


class App:
    def __init__(self, store: Store | None = None, limits: Limits | None = None):
        self.store = store or Store()
        self.presets = load_presets()
        self.sandbox = SandboxManager(limits)

    # -- profiles --------------------------------------------------------
    def profile(self, ref) -> Profile:
        """Resolve a profile id, or an inline profile object (unsaved edits)."""
        if isinstance(ref, dict):
            return Profile.from_dict(ref)
        if isinstance(ref, str):
            if ref in self.presets:
                return self.presets[ref]
            data = self.store.get_profile(ref)
            if data:
                return Profile.from_dict(data)
        raise ApiError("Unknown language profile", 404)

    def list_profiles(self) -> list[dict]:
        out = [p.to_dict() for p in self.presets.values()]
        out.extend(Profile.from_dict(d).to_dict() for d in self.store.list_profiles())
        return out

    def save_profile(self, data) -> dict:
        profile = Profile.from_dict(data)
        issues = profile.validate()
        if issues:
            raise ApiError("This language has problems to fix first.", 422, issues=issues)
        if not profile.id or profile.id in self.presets or not self.store.get_profile(profile.id):
            slug = re.sub(r"[^a-z0-9]+", "-", profile.name.lower()).strip("-")[:24] or "lang"
            profile.id = f"{slug}-{uuid.uuid4().hex[:6]}"
        profile.builtin = False
        self.store.save_profile(profile.to_dict())
        return profile.to_dict()

    def delete_profile(self, pid: str) -> None:
        if pid in self.presets:
            raise ApiError("Built-in languages cannot be deleted.", 400)
        if not self.store.delete_profile(pid):
            raise ApiError("Unknown language profile", 404)

    def bootstrap(self, lang: str | None = None) -> dict:
        limits = self.sandbox.limits
        return {
            "version": __version__,
            "spec": spec_payload(),
            "profiles": self.list_profiles(),
            "examples": [{"id": e["id"], "title": e["title"]} for e in EXAMPLES],
            "topics": lessons.topics_payload(lang),
            "content_languages": i18n.available(),
            "progress": self.store.progress(),
            "limits": {"run_seconds": limits.run_seconds, "max_code_chars": MAX_CODE_CHARS},
        }

    # -- translation -----------------------------------------------------
    @staticmethod
    def _code(value) -> str:
        if not isinstance(value, str):
            raise ApiError("Missing code")
        if len(value) > MAX_CODE_CHARS:
            raise ApiError("The program is too long.", 413)
        return value

    def analyse(self, code: str, profile: Profile):
        """(Result | None, diagnostics). Result is None when it cannot become Python."""
        try:
            result = to_python(code, profile)
        except TranslationError as exc:
            return None, [from_translation_error(exc, code)]
        diagnostics = []
        tree, raw = compile_check(result.python)
        if raw is None:
            raw = safety_check(tree)
        if raw is not None:
            diagnostics.append(friendly(raw, result, profile, code))
        diagnostics.extend(lint(code, profile))
        return result, diagnostics

    def translate(self, code, profile_ref) -> dict:
        code = self._code(code)
        result, diagnostics = self.analyse(code, self.profile(profile_ref))
        return {
            "python": result.python if result else "",
            "line_map": result.line_map if result else [],
            "diagnostics": diagnostics,
        }

    def convert(self, code, source_ref, target_ref) -> dict:
        code = self._code(code)
        source, target = self.profile(source_ref), self.profile(target_ref)
        try:
            return {"code": convert(code, source, target)}
        except TranslationError as exc:
            raise ApiError(exc.message, 422, error=from_translation_error(exc, code)) from None

    def examples(self, profile_ref, lang=None) -> list[dict]:
        profile = self.profile(profile_ref)
        out = []
        for ex in EXAMPLES:
            try:
                code = from_python(ex["code"], profile)
            except TranslationError:
                code = ex["code"]
            out.append({"id": ex["id"], "group": ex.get("group", "Basics"),
                        "title": i18n.example_title(lang, ex["id"], ex["title"]), "code": code})
        return out

    def blocks(self, profile_ref) -> list[dict]:
        """Ready-made pieces of code, written in the learner's words."""
        profile = self.profile(profile_ref)
        return [{"id": b["id"], "group": b["group"], "title": b["title"],
                 "code": lessons.in_words(b["code"], profile)} for b in BLOCKS]

    # -- lessons ---------------------------------------------------------
    @staticmethod
    def _lesson(lesson_id) -> dict:
        found = lessons.LESSONS.get(lesson_id) if isinstance(lesson_id, str) else None
        if found is None:
            raise ApiError("Unknown lesson", 404)
        return found

    def lesson(self, lesson_id, profile_ref, lang=None) -> dict:
        return lessons.present(self._lesson(lesson_id), self.profile(profile_ref), lang)

    def check(self, lesson_id, code, profile_ref, help_used=0, lang=None) -> dict:
        """Run a learner's answer and say which goals it meets."""
        lesson = self._lesson(lesson_id)
        code = self._code(code)
        profile = self.profile(profile_ref)
        result, diagnostics = self.analyse(code, profile)
        errors = [d for d in diagnostics if d["kind"] == "error"]
        if errors:
            return {"passed": False, "checks": [], "error": errors[0], "stars": 0}
        report = lessons.grade(lesson, result, profile, code, self.sandbox, lang)
        report["stars"] = 0
        if report["passed"]:
            used = help_used if help_used in (0, 1, 2) else 0
            report["stars"] = 3 - used
            self.store.save_stars(lesson["id"], report["stars"])
        return report

    # -- running ---------------------------------------------------------
    def run(self, code, profile_ref, trace: bool = False) -> dict:
        code = self._code(code)
        profile = self.profile(profile_ref)
        result, diagnostics = self.analyse(code, profile)
        errors = [d for d in diagnostics if d["kind"] == "error"]
        if errors:
            return {"run_id": None, "error": errors[0], "diagnostics": diagnostics}
        run = self.sandbox.start(
            result.python, lambda raw: friendly(raw, result, profile, code),
            trace=trace, map_line=result.source_line)
        return {"run_id": run.id, "error": None, "diagnostics": diagnostics}

    def get_run(self, run_id: str) -> Run:
        run = self.sandbox.get(run_id)
        if run is None:
            raise ApiError("Unknown run", 404)
        return run

    # -- files -----------------------------------------------------------
    def save_file(self, data: dict) -> dict:
        name = " ".join(str(data.get("name") or "").split())[:80] or "Untitled"
        code = self._code(data.get("code", ""))
        profile_id = str(data.get("profile_id") or "python")[:64]
        fid = data.get("id")
        if fid is not None and not isinstance(fid, int):
            raise ApiError("Bad file id")
        return self.store.save_file(fid, name, code, profile_id)

    def get_file(self, fid: int) -> dict:
        found = self.store.get_file(fid)
        if not found:
            raise ApiError("File not found", 404)
        return found

    def delete_file(self, fid: int) -> None:
        if not self.store.delete_file(fid):
            raise ApiError("File not found", 404)
