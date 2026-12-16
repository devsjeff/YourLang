"""A small, profile-aware tokenizer.

It is deliberately forgiving: it never raises. Anything odd is passed through
so that Python itself reports the problem (and we can translate that error).

Token kinds:
    ws    spaces / tabs            nl    a newline
    cont  backslash-newline        com   a comment
    str   a string literal         num   a number
    word  identifier or keyword    op    one punctuation character
    sym   a symbol/emoji entry from the profile's vocabulary
"""

from __future__ import annotations

import unicodedata

from .profile import ZERO_WIDTH, is_variation_selector, is_word_char

# Punctuation typed with a Chinese/Japanese/Arabic keyboard, and maths signs.
FULLWIDTH = {
    "（": "(", "）": ")", "：": ":", "，": ",", "；": ";", "【": "[", "】": "]",
    "［": "[", "］": "]", "｛": "{", "｝": "}", "＝": "=", "＋": "+", "－": "-",
    "＊": "*", "／": "/", "＜": "<", "＞": ">", "！": "!", "％": "%", "．": ".",
    "。": ".", "、": ",", "،": ",", "؛": ";", "×": "*", "÷": "/", "≠": "!=",
    "≤": "<=", "≥": ">=", "−": "-",
}
_SPACES = " \t\f 　"
_CURLY = {"“": ("”", '"'), "‘": ("’", "'")}
_STRING_PREFIXES = frozenset(
    "r u b f br rb fr rf".split())


class Tok:
    __slots__ = ("kind", "text", "line", "col", "py", "target")

    def __init__(self, kind, text, line, col, py=None, target=None):
        self.kind = kind
        self.text = text
        self.line = line      # 1-based
        self.col = col        # 0-based
        self.py = py          # replacement text for Python output (None = same)
        self.target = target  # spec word / @open / @close / @fstr

    @property
    def out(self) -> str:
        return self.text if self.py is None else self.py

    def __repr__(self):
        return f"Tok({self.kind},{self.text!r},{self.line}:{self.col},{self.target})"


def _string_end(src: str, i: int) -> int:
    """Index just past the string literal whose opening quote is at ``i``."""
    q = src[i]
    n = len(src)
    if src.startswith(q * 3, i):
        j = i + 3
        while j < n:
            if src[j] == "\\":
                j += 2
            elif src.startswith(q * 3, j):
                return j + 3
            else:
                j += 1
        return n
    j = i + 1
    while j < n:
        c = src[j]
        if c == "\\":
            j += 2
        elif c == q:
            return j + 1
        elif c == "\n":
            return j
        else:
            j += 1
    return n


def _number_end(src: str, i: int) -> int:
    n = len(src)
    j = i
    seen_dot = False
    is_hex = src[i:i + 2].lower() in ("0x", "0b", "0o")
    while j < n:
        c = src[j]
        if c.isdecimal() or c == "_" or (c.isascii() and c.isalpha()):
            j += 1
        elif c == "." and not seen_dot and not is_hex:
            seen_dot = True
            j += 1
        elif c in "+-" and not is_hex and src[j - 1] in "eE" and src[j + 1:j + 2].isdecimal():
            j += 1
        else:
            break
    return j


def _ascii_digits(text: str) -> str:
    if text.isascii():
        return text
    return "".join(str(unicodedata.decimal(c)) if (not c.isascii() and c.isdecimal()) else c
                   for c in text)


def lex(src: str, profile=None) -> list[Tok]:
    """Tokenize ``src``. With a profile, vocabulary tokens get a ``target``."""
    toks: list[Tok] = []
    add = toks.append
    n = len(src)
    i = 0
    line = 1
    line_start = 0
    symbols = profile.symbols if profile else ()
    sym_starts = profile.symbol_starts if profile else ()
    comment = profile.comment if profile else ""

    while i < n:
        c = src[i]
        col = i - line_start

        if c == "\n":
            add(Tok("nl", c, line, col))
            i += 1
            line += 1
            line_start = i
            continue

        if c in _SPACES or is_variation_selector(c):
            j = i + 1
            while j < n and (src[j] in _SPACES or is_variation_selector(src[j])):
                j += 1
            text = src[i:j]
            py = None
            if not text.isascii():
                py = "".join(" " if ch in " 　" else ch
                             for ch in text if not is_variation_selector(ch))
            add(Tok("ws", text, line, col, py))
            i = j
            continue

        if c == "\\" and src[i + 1:i + 2] == "\n":
            add(Tok("cont", "\\\n", line, col))
            i += 2
            line += 1
            line_start = i
            continue

        if c == "#" or (comment and src.startswith(comment, i)):
            j = src.find("\n", i)
            if j < 0:
                j = n
            text = src[i:j]
            py = None if c == "#" else "#" + text[len(comment):]
            add(Tok("com", text, line, col, py))
            i = j
            continue

        if c == '"' or c == "'":
            j = _string_end(src, i)
            text = src[i:j]
            add(Tok("str", text, line, col))
            nl = text.count("\n")
            if nl:
                line += nl
                line_start = i + text.rfind("\n") + 1
            i = j
            continue

        if c in _CURLY:
            close, plain = _CURLY[c]
            j = i + 1
            while j < n and src[j] != close and src[j] != "\n":
                j += 2 if src[j] == "\\" else 1
            j = min(j, n)
            body = src[i + 1:j]
            closed = j < n and src[j] == close
            end = j + 1 if closed else j
            py = plain + body.replace(plain, "\\" + plain) + (plain if closed else "")
            add(Tok("str", src[i:end], line, col, py))
            i = end
            continue

        if c in sym_starts:
            hit = None
            for text, target in symbols:
                if src.startswith(text, i):
                    end = i + len(text)
                    if is_word_char(text[0]) and i > 0 and is_word_char(src[i - 1]):
                        continue
                    if is_word_char(text[-1]) and end < n and is_word_char(src[end]):
                        continue
                    hit = (text, target)
                    break
            if hit:
                add(Tok("sym", hit[0], line, col, None, hit[1]))
                i += len(hit[0])
                continue

        if c.isdecimal() or (c == "." and src[i + 1:i + 2].isdecimal()):
            j = _number_end(src, i)
            text = src[i:j]
            py = _ascii_digits(text)
            add(Tok("num", text, line, col, None if py == text else py))
            i = j
            continue

        if is_word_char(c):
            j = i + 1
            while j < n and is_word_char(src[j]):
                j += 1
            text = src[i:j]
            if j < n and src[j] in "\"'" and text.lower() in _STRING_PREFIXES:
                end = _string_end(src, j)
                full = src[i:end]
                target = "@fstr" if "f" in text.lower() else None
                add(Tok("str", full, line, col, None, target))
                nl = full.count("\n")
                if nl:
                    line += nl
                    line_start = i + full.rfind("\n") + 1
                i = end
                continue
            py = None
            if not text.isascii() and any(ch in ZERO_WIDTH for ch in text):
                py = "".join(ch for ch in text if ch not in ZERO_WIDTH)
            add(Tok("word", text, line, col, py))
            i = j
            continue

        add(Tok("op", c, line, col, FULLWIDTH.get(c)))
        i += 1

    if profile is not None:
        toks = _resolve_words(toks, profile)
    return toks


def _resolve_words(toks: list[Tok], profile) -> list[Tok]:
    """Attach vocabulary targets to words, merging multi-word phrases."""
    out: list[Tok] = []
    n = len(toks)
    i = 0
    phrase_len = profile.phrase_len
    while i < n:
        t = toks[i]
        if t.kind != "word":
            out.append(t)
            i += 1
            continue
        key = profile.key(t.text)
        longest = phrase_len.get(key, 1)
        merged = False
        if longest > 1:
            # Collect up to `longest` words separated by plain spaces.
            keys = [key]
            ends = [i]
            j = i
            while len(keys) < longest and j + 2 < n and toks[j + 1].kind == "ws" \
                    and toks[j + 2].kind == "word":
                j += 2
                keys.append(profile.key(toks[j].text))
                ends.append(j)
            for count in range(len(keys), 1, -1):
                target = profile.word_map.get(" ".join(keys[:count]))
                if target is not None:
                    last = ends[count - 1]
                    text = "".join(x.text for x in toks[i:last + 1])
                    out.append(Tok("word", text, t.line, t.col, None, target))
                    i = last + 1
                    merged = True
                    break
        if not merged:
            t.target = profile.lookup(t.text)
            out.append(t)
            i += 1
    return out
