"""Translated lesson text.

English lives in ``lessons.py``. Every other language is a JSON pack in
``lessons_i18n/<code>.json`` with the same shape:

    topics   {topic id: {title, blurb}}
    levels   {level id: {title, story, task, hints[]}}
    goals    labels for the checklist ("Use [[if]]", "Draw at least {n} lines" ...)
    notes    short feedback sentences
    block_tip  how to write blocks

Anything a pack leaves out falls back to English, so a half-translated pack still works.
Placeholders such as ``[[print]]`` are kept as they are and filled with the learner's own word.
"""

from __future__ import annotations

import functools
import json
import os
import re

_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "lessons_i18n")


@functools.lru_cache(maxsize=None)
def pack(lang: str | None) -> dict:
    if not isinstance(lang, str) or not re.fullmatch(r"[a-z]{2,3}(-[A-Za-z]{2,4})?", lang):
        return {}
    path = os.path.join(_DIR, f"{lang.split('-')[0]}.json")
    try:
        with open(path, encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return {}


def available() -> list[str]:
    try:
        return sorted(f[:-5] for f in os.listdir(_DIR) if f.endswith(".json"))
    except OSError:
        return []


def topic(lang: str | None, topic_id: str, field: str, default: str) -> str:
    return pack(lang).get("topics", {}).get(topic_id, {}).get(field) or default


def level(lang: str | None, level_id: str) -> dict:
    return pack(lang).get("levels", {}).get(level_id, {})


def goal(lang: str | None, key: str, default: str, **kw) -> str:
    template = pack(lang).get("goals", {}).get(key)
    return template.format(**kw) if template else default


def note(lang: str | None, key: str, default: str, **kw) -> str:
    template = pack(lang).get("notes", {}).get(key)
    return template.format(**kw) if template else default


def block_tip(lang: str | None, key: str, default: str, **kw) -> str:
    template = pack(lang).get("block_tip", {}).get(key)
    return template.format(**kw) if template else default


def comments(lang: str | None, code: str) -> str:
    """Translate the ``# comment`` lines of starter code (matched on their exact English text)."""
    table = pack(lang).get("comments")
    if not table:
        return code
    def swap(match):
        text = match.group(2).strip()
        return f"{match.group(1)}# {table.get(text, text)}"
    return re.sub(r"^(\s*)#\s?(.*)$", swap, code, flags=re.M)


def example_title(lang: str | None, example_id: str, default: str) -> str:
    return pack(lang).get("examples", {}).get(example_id) or default
