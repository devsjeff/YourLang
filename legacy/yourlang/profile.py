"""Profiles: one person's (or one language's) vocabulary for writing Python.

A profile is plain data (see ``to_dict``) plus a compiled lookup the lexer
uses. Each Python word may have several aliases; the first one is the
"primary" spelling used when code is converted *into* the profile.
"""

from __future__ import annotations

import keyword
import re
import unicodedata

from .spec import SPEC, SPEC_INDEX, SPEC_WORDS

ZERO_WIDTH = "‌‍"  # joiners used inside words in some scripts
OPEN, CLOSE = "@open", "@close"

MAX_ALIASES = 6
MAX_WORD_LEN = 40
_FORBIDDEN_CHARS = set("\"'#\\\n\r\t“”‘’")
_ASCII_PUNCT = set("!$%&()*+,-./:;<=>?@[]^`{|}~")
_PY_KEYWORDS = frozenset(keyword.kwlist)

DEFAULT_OPTIONS = {
    "block_style": "indent",   # "indent" (Python style) or "delimited"
    "block_open": "{",
    "block_close": "}",
    "comment": "",             # extra comment marker; '#' always works
    "case_insensitive": False,
}


def is_variation_selector(ch: str) -> bool:
    return "︀" <= ch <= "️"


def is_word_char(ch: str) -> bool:
    """Letters, combining marks and digits of any script, plus underscore."""
    if ch.isascii():
        return ch.isalnum() or ch == "_"
    if ch in ZERO_WIDTH:
        return True
    if is_variation_selector(ch):
        return False
    return unicodedata.category(ch)[0] in "LMN"


def clean(text) -> str:
    """Canonical display form: NFC, single spaces, no variation selectors."""
    if not isinstance(text, str):
        return ""
    text = unicodedata.normalize("NFC", text)
    text = "".join(c for c in text if not is_variation_selector(c))
    return " ".join(text.split())


def entry_kind(text: str) -> str:
    """'word', 'phrase', 'symbol' or 'invalid' for a cleaned vocabulary entry."""
    if not text:
        return "invalid"
    parts = text.split(" ")
    if all(all(is_word_char(c) for c in p) for p in parts):
        return "phrase" if len(parts) > 1 else "word"
    return "symbol" if len(parts) == 1 else "invalid"


class Profile:
    def __init__(self, id: str, name: str, words: dict | None = None, *,
                 native: str = "", flag: str = "", direction: str = "ltr",
                 options: dict | None = None, builtin: bool = False,
                 description: str = ""):
        self.id = id
        self.name = name
        self.native = native or name
        self.flag = flag
        self.direction = "rtl" if direction == "rtl" else "ltr"
        self.builtin = builtin
        self.description = description
        self.options = dict(DEFAULT_OPTIONS)
        for k, v in (options or {}).items():
            if k in DEFAULT_OPTIONS:
                self.options[k] = v
        self.options["block_style"] = (
            "delimited" if self.options["block_style"] == "delimited" else "indent")
        self.options["block_open"] = clean(self.options["block_open"])
        self.options["block_close"] = clean(self.options["block_close"])
        self.options["comment"] = clean(self.options["comment"])
        self.options["case_insensitive"] = bool(self.options["case_insensitive"])

        self.words: dict[str, list[str]] = {}
        for py, aliases in (words or {}).items():
            if py not in SPEC_INDEX:
                continue
            if isinstance(aliases, str):
                aliases = [aliases]
            if not isinstance(aliases, (list, tuple)):
                continue
            seen, out = set(), []
            for alias in aliases[:MAX_ALIASES]:
                alias = clean(alias)[:MAX_WORD_LEN]
                if alias and alias not in seen:
                    seen.add(alias)
                    out.append(alias)
            if out:
                self.words[py] = out
        self._compile()

    # -- data ------------------------------------------------------------
    @classmethod
    def from_dict(cls, data: dict, *, builtin: bool = False) -> "Profile":
        if not isinstance(data, dict):
            raise ValueError("A profile must be a JSON object")
        pid = re.sub(r"[^a-z0-9_-]", "", str(data.get("id", "")).lower())[:48]
        name = clean(data.get("name", ""))[:60] or "My language"
        return cls(
            pid, name, data.get("words") if isinstance(data.get("words"), dict) else {},
            native=clean(data.get("native", ""))[:60],
            flag=clean(data.get("flag", ""))[:8],
            direction=data.get("direction", "ltr"),
            options=data.get("options") if isinstance(data.get("options"), dict) else {},
            builtin=builtin,
            description=clean(data.get("description", ""))[:200],
        )

    def to_dict(self) -> dict:
        return {
            "id": self.id, "name": self.name, "native": self.native,
            "flag": self.flag, "direction": self.direction,
            "description": self.description, "builtin": self.builtin,
            "options": dict(self.options), "words": {k: list(v) for k, v in self.words.items()},
        }

    # -- lookup ----------------------------------------------------------
    @property
    def delimited(self) -> bool:
        return self.options["block_style"] == "delimited"

    @property
    def comment(self) -> str:
        return self.options["comment"]

    def key(self, text: str) -> str:
        """Lookup key for a word as typed by the user."""
        if not text.isascii():
            text = unicodedata.normalize("NFC", text)
            text = "".join(c for c in text if c not in ZERO_WIDTH)
        return text.casefold() if self.options["case_insensitive"] else text

    def lookup(self, text: str):
        """Python word (or @open/@close) for a word/phrase, else None."""
        k = self.key(text)
        hit = self.word_map.get(k)
        if hit is None and self._fold_py:
            hit = self._fold_py.get(k)
        return hit

    def _entries(self):
        """Every (python_target, alias) pair including block delimiters."""
        for py, aliases in self.words.items():
            for alias in aliases:
                yield py, alias
        if self.delimited:
            if self.options["block_open"]:
                yield OPEN, self.options["block_open"]
            if self.options["block_close"]:
                yield CLOSE, self.options["block_close"]

    def _compile(self) -> None:
        self.word_map: dict[str, str] = {}
        self.phrase_len: dict[str, int] = {}   # first word key -> longest phrase (in words)
        symbols: dict[str, str] = {}
        for py, alias in self._entries():
            kind = entry_kind(alias)
            if kind == "symbol":
                symbols.setdefault(alias, py)
            elif kind in ("word", "phrase"):
                k = self.key(alias)
                self.word_map.setdefault(k, py)
                if kind == "phrase":
                    parts = k.split(" ")
                    self.phrase_len[parts[0]] = max(self.phrase_len.get(parts[0], 1), len(parts))
        self.symbols = sorted(symbols.items(), key=lambda kv: -len(kv[0]))
        self.symbol_starts = frozenset(s[0] for s, _ in self.symbols)
        self.reverse = {py: aliases[0] for py, aliases in self.words.items()}
        # In case-insensitive mode "IF" and "Print" should work too.
        self._fold_py = None
        if self.options["case_insensitive"]:
            self._fold_py = {w.casefold(): w for w, c, _ in SPEC
                             if c in ("keyword", "constant", "builtin", "drawing")}

    # -- validation ------------------------------------------------------
    def validate(self) -> list[dict]:
        """Problems that would make the profile ambiguous or unusable."""
        issues: list[dict] = []

        def add(py, word, message):
            issues.append({"py": py, "word": word, "message": message})

        owners: dict[str, str] = {}
        for py, alias in self._entries():
            label = {"@open": "block start", "@close": "block end"}.get(py, py)
            kind = entry_kind(alias)
            if kind == "invalid":
                add(py, alias, f"“{alias}” mixes symbols and spaces. Use words separated by "
                               "spaces, or one symbol group without spaces.")
                continue
            if _FORBIDDEN_CHARS & set(alias):
                add(py, alias, f"“{alias}” contains a quote, # or \\ which already have a job.")
                continue
            if alias[0].isdecimal():
                add(py, alias, f"“{alias}” starts with a digit, so it would be read as a number.")
                continue
            if kind == "symbol" and len(alias) == 1 and alias in _ASCII_PUNCT:
                allowed = (py == OPEN and alias == "{") or (py == CLOSE and alias == "}")
                if not allowed:
                    add(py, alias, f"“{alias}” is already a Python symbol. Pick a word or a "
                                   "longer symbol group.")
                    continue
            if kind != "symbol":
                k = self.key(alias)
                clash = k if k in SPEC_WORDS or k in _PY_KEYWORDS else None
                if clash and clash != py:
                    add(py, alias, f"“{alias}” already means something else in Python.")
                    continue
            else:
                k = alias
            other = owners.get(k)
            if other is not None and other != py:
                other_label = {"@open": "block start", "@close": "block end"}.get(other, other)
                add(py, alias, f"“{alias}” is used for both {other_label} and {label}.")
            else:
                owners[k] = py

        if self.delimited:
            o, c = self.options["block_open"], self.options["block_close"]
            if not o or not c:
                add(OPEN if not o else CLOSE, "", "Choose both a block start and a block end.")
            elif o == c:
                add(CLOSE, c, "Block start and block end must be different.")
        cm = self.comment
        if cm:
            if _FORBIDDEN_CHARS & set(cm) or " " in cm:
                add("@comment", cm, "The comment marker cannot contain quotes, \\ or spaces.")
            elif all(is_word_char(ch) for ch in cm):
                add("@comment", cm, "The comment marker must contain a symbol (like // or --).")
        return issues
