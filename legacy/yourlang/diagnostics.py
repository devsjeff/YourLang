"""Turn Python errors into friendly ones that speak the user's language.

Every error ends up as a dict:
    kind      "error" | "warning"
    type      Python's exception name (or one of ours)
    title     short, plain-language headline
    message   what Python said, with Python words swapped for the user's words
    hint      what to try
    line/col/end_col   position in the *user's* code (1-based line, 0-based col)
    suggestion  a "did you mean" word, when we have one
    stack     [{line, func}] call chain in the user's code
"""

from __future__ import annotations

import ast
import difflib
import re

from .lexer import lex
from .profile import Profile
from .spec import KEYWORD_LIKE, SPEC_INDEX, SPEC_WORDS
from .translator import Result, TranslationError

FILENAME = "<yourlang>"
MAX_CODE_CHARS = 200_000

_ALLOWED_DUNDER_ATTRS = frozenset(
    "__init__ __str__ __repr__ __len__ __eq__ __lt__ __le__ __gt__ __ge__ __ne__ __add__ "
    "__sub__ __mul__ __iter__ __next__ __contains__ __getitem__ __setitem__ __name__ "
    "__doc__ __hash__ __bool__ __call__ __enter__ __exit__".split())
_BLOCKED_ATTRS = frozenset(
    "gi_frame gi_code cr_frame cr_code ag_frame ag_code f_globals f_locals f_builtins "
    "f_back f_code tb_frame tb_next co_code func_globals".split())
_ALLOWED_DUNDER_NAMES = frozenset(("__name__", "__doc__"))


def _w(profile: Profile, py: str) -> str:
    """The user's word for a Python word."""
    return profile.reverse.get(py, py)


def _fill(text: str, profile: Profile) -> str:
    return re.sub(r"\{w:(\w+)\}", lambda m: _w(profile, m.group(1)), text)


def localise(message: str, profile: Profile) -> str:
    """Swap quoted Python words in a message for the user's own words."""
    def swap(m):
        word = m.group(2)
        return m.group(1) + _w(profile, word) + m.group(3) if word in profile.reverse else m.group(0)
    return re.sub(r"(['\"])([A-Za-z_]\w*)(['\"])", swap, message)


# (exception type, regex on the message or None, title, hint)
_RULES = [
    ("SyntaxError", r"expected ':'", "A colon is missing",
     "A line that starts a block ({w:if}, {w:for}, {w:while}, {w:def}…) must end with a colon  :"),
    ("SyntaxError", r"was never closed", "A bracket is still open",
     "Every ( [ { needs a matching ) ] }. Count them on this line."),
    ("SyntaxError", r"unmatched|does not match opening", "Brackets don't match",
     "There is a closing bracket here that doesn't have a partner."),
    ("SyntaxError", r"unterminated (triple-quoted )?(f-)?string", "Text is missing its closing quote",
     "Text must start and end with the same quote mark, like \"hello\"."),
    ("SyntaxError", r"invalid character|invalid non-printable", "There's a character I can't use here",
     "If this is meant to be text, put it inside quotes. If it's one of your own "
     "words, add it under My Words."),
    ("SyntaxError", r"forgot a comma", "Something is missing between two things",
     "Maybe a comma, an operator like + or a quote is missing here."),
    ("SyntaxError", r"meant '=='|cannot assign to", "Mixed up = and ==",
     "Use  =  to store a value and  ==  to compare two values."),
    ("SyntaxError", r"invalid decimal literal", "A name can't start with a number",
     "Put a letter first, for example  team1  instead of  1team."),
    ("SyntaxError", r"outside (function|loop)", "This word is in the wrong place",
     "It only works inside a function or loop. Check how far the line is moved to the right."),
    ("SyntaxError", r"unexpected EOF|EOF while|incomplete input", "The code stops too early",
     "Something is unfinished – a bracket, a quote or a block."),
    ("IndentationError", r"expected an indented block", "This block is empty",
     "The lines that belong to a block must be moved to the right (press Tab), "
     "right under the line that ends with a colon."),
    ("IndentationError", r"unexpected indent", "This line is moved too far right",
     "Move it back so it lines up with the lines around it (Shift+Tab)."),
    ("IndentationError", r"unindent does not match", "The spacing doesn't line up",
     "The spaces at the start of this line don't match any of the lines above."),
    ("TabError", None, "Tabs and spaces are mixed",
     "Use only spaces (or only tabs) at the start of your lines."),
    ("SyntaxError", None, "I can't understand this line",
     "Check for a missing bracket, quote, comma or colon, or a misspelled word."),
    ("NameError", None, "I don't know this name",
     "Check the spelling. If it's a variable, give it a value before you use it."),
    ("UnboundLocalError", None, "This variable has no value yet",
     "Inside a function, give the variable a value before you use it."),
    ("TypeError", r"concatenate|unsupported operand", "These two things don't fit together",
     "You may be mixing text and numbers. Turn a number into text with {w:str}( ) "
     "or text into a number with {w:int}( )."),
    ("TypeError", r"not callable", "This isn't something you can call with ( )",
     "Only functions can be followed by ( ). Did a variable take the name of a function "
     "or of a built-in word?"),
    ("TypeError", r"missing \d+ required", "The function needs more values",
     "Give it every value it asks for inside the ( )."),
    ("TypeError", r"takes .* positional arguments? but", "Too many values for this function",
     "Check how many values the function expects inside the ( )."),
    ("TypeError", r"not subscriptable|not iterable", "This can't be used like a list",
     "Only lists, text and similar collections can be looped over or indexed with [ ]."),
    ("TypeError", None, "The wrong kind of value", "Check what kind of value each part is."),
    ("ValueError", r"invalid literal for int|could not convert string to float",
     "That text isn't a number",
     "{w:int}( ) only works on text that looks like a number, such as \"42\"."),
    ("ValueError", None, "That value doesn't work here", ""),
    ("ZeroDivisionError", None, "You can't divide by zero",
     "Check the number on the right of the / before dividing."),
    ("IndexError", None, "That position doesn't exist",
     "Positions start at 0, so a list with 3 items has positions 0, 1 and 2."),
    ("KeyError", None, "That name isn't in the dictionary",
     "Check the spelling of the key, or add it first."),
    ("AttributeError", None, "This thing can't do that",
     "Check the spelling of the word after the dot."),
    ("ModuleNotFoundError", None, "That toolbox isn't available", ""),
    ("ImportError", None, "That toolbox isn't available here",
     "You can use: {w:math}, {w:random}, {w:time}, datetime, string, itertools, "
     "collections, json, re, statistics and a few more."),
    ("RecursionError", None, "A function kept calling itself",
     "A function that calls itself needs a case where it stops."),
    ("EOFError", None, "The program was waiting for an answer", "It asked a question but got no reply."),
    ("MemoryError", None, "The program used too much memory",
     "Something grew too big – maybe a list inside a loop that never ends."),
    ("PermissionError", None, "That isn't allowed in the playground",
     "Programs here can't touch files, the internet or other programs."),
    ("SecurityError", None, "That isn't allowed in the playground",
     "Names that start with two underscores are reserved for Python's insides."),
    ("TimeoutError", None, "The program ran for too long",
     "Maybe a loop never ends. Check the condition of your {w:while}."),
    ("OutputLimit", None, "The program printed too much",
     "Maybe a loop never ends and keeps printing."),
    ("Crash", None, "The program stopped unexpectedly", ""),
    ("RuntimeError", r"too many strokes", "The picture got too big",
     "Maybe a loop repeats far more often than you meant."),
    ("AssertionError", None, "A check failed", "The condition after {w:assert} was not true."),
]


def _title_hint(etype: str, msg: str):
    for rule_type, pattern, title, hint in _RULES:
        if rule_type == etype and (pattern is None or re.search(pattern, msg)):
            return title, hint
    return re.sub(r"(?<=[a-z])(?=[A-Z])", " ", etype), ""


def _vocabulary(profile: Profile, keywords_only=False) -> list[str]:
    words = []
    for py, aliases in profile.words.items():
        if keywords_only and py not in KEYWORD_LIKE:
            continue
        words.extend(a for a in aliases if " " not in a)
    for py in SPEC_WORDS:
        if keywords_only and py not in KEYWORD_LIKE:
            continue
        if py not in profile.words:
            words.append(py)
    return words


def _suggest(etype: str, msg: str, src_line: str, col, profile: Profile, source: str):
    if etype in ("NameError", "UnboundLocalError"):
        m = re.search(r"name '([^']+)' is not defined", msg)
        if not m:
            return None
        name = m.group(1)
        names = {t.text for t in lex(source, profile) if t.kind == "word" and not t.target}
        names.discard(name)
        pool = list(names) + _vocabulary(profile)
        hits = difflib.get_close_matches(name, pool, n=1, cutoff=0.6)
        return hits[0] if hits else None
    if etype == "SyntaxError":
        toks = [t for t in lex(src_line, profile) if t.kind == "word"]
        pool = _vocabulary(profile, keywords_only=True)
        for idx, t in enumerate(toks):
            at_error = col is not None and t.col <= col <= t.col + len(t.text)
            if t.target or t.text in SPEC_WORDS or len(t.text) < 3 or not (idx == 0 or at_error):
                continue
            hits = difflib.get_close_matches(profile.key(t.text), pool, n=1, cutoff=0.74)
            if hits:
                return hits[0]
    return None


def friendly(raw: dict, result: Result | None, profile: Profile, source: str) -> dict:
    """Build the user-facing error from a raw Python-side error."""
    etype = raw.get("etype") or "Error"
    msg = str(raw.get("msg") or "")
    lines = source.replace("\r\n", "\n").split("\n")

    line = col = end_col = None
    py_line, py_col = raw.get("line"), raw.get("col")
    if py_line and result is not None:
        line, col, end_col = result.source_pos(py_line, py_col)
    elif py_line:
        line = py_line
    stack = []
    for frame in raw.get("stack") or []:
        src = result.source_line(frame["line"]) if result is not None else frame["line"]
        func = frame.get("func") or ""
        stack.append({"line": src, "func": "" if func == "<module>" else _w(profile, func)})
    if line is None and stack:
        line = stack[-1]["line"]
    if line is not None:
        line = max(1, min(line, len(lines)))
    src_line = lines[line - 1] if line else ""

    # Python's own "Did you mean" is in Python words; keep ours instead.
    py_suggestion = None
    m = re.search(r"\.? Did you mean:? '([^']+)'\?", msg)
    if m:
        py_suggestion = _w(profile, m.group(1))
        msg = msg[:m.start()] + msg[m.end():]

    title, hint = _title_hint(etype, msg)
    if profile.delimited and etype == "SyntaxError" and re.search(r"expected ':'", msg):
        title = "A block start is missing"
        hint = (f"After {{w:if}}, {{w:for}}, {{w:while}}, {{w:def}}… start the block with "
                f" {profile.options['block_open']}  and end it with  {profile.options['block_close']}")
    if profile.delimited and etype == "IndentationError":
        title = "This block has no start"
        hint = (f"In this language blocks go between  {profile.options['block_open']}  and  "
                f"{profile.options['block_close']}")
    suggestion = _suggest(etype, msg, src_line, col, profile, source) or py_suggestion

    return {
        "kind": "error", "type": etype, "title": title,
        "message": localise(msg, profile), "hint": _fill(hint, profile),
        "line": line, "col": col, "end_col": end_col,
        "source_line": src_line, "suggestion": suggestion, "stack": stack[-8:],
    }


def from_translation_error(exc: TranslationError, source: str) -> dict:
    lines = source.replace("\r\n", "\n").split("\n")
    line = max(1, min(exc.line, len(lines)))
    return {
        "kind": "error", "type": "BlockError", "title": exc.message, "message": "",
        "hint": exc.hint, "line": line, "col": exc.col, "end_col": exc.end_col,
        "source_line": lines[line - 1], "suggestion": None, "stack": [],
    }


# ---------------------------------------------------------------------------
# static checks on the generated Python
# ---------------------------------------------------------------------------

def compile_check(python: str):
    """(tree, None) if the Python compiles, else (None, raw_error)."""
    if len(python) > MAX_CODE_CHARS:
        return None, {"etype": "SyntaxError", "msg": "The program is too long.", "line": 1}
    try:
        tree = ast.parse(python, FILENAME)
        compile(tree, FILENAME, "exec")
        return tree, None
    except SyntaxError as exc:
        return None, {
            "etype": type(exc).__name__, "msg": exc.msg or "invalid syntax",
            "line": exc.lineno or 1, "col": max(0, (exc.offset or 1) - 1),
        }
    except (ValueError, RecursionError, MemoryError) as exc:
        return None, {"etype": "SyntaxError", "msg": str(exc) or "The code is too deeply nested.",
                      "line": 1}


def safety_check(tree: ast.AST):
    """Reject obvious attempts to reach Python's internals. Returns raw error or None."""
    for node in ast.walk(tree):
        name = None
        if isinstance(node, ast.Attribute):
            name = node.attr
            if (name.startswith("__") and name not in _ALLOWED_DUNDER_ATTRS) \
                    or name in _BLOCKED_ATTRS:
                pass
            else:
                name = None
        elif isinstance(node, ast.Name):
            name = node.id
            if not (name.startswith("__") and name not in _ALLOWED_DUNDER_NAMES):
                name = None
        if name:
            return {"etype": "SecurityError", "msg": f"'{name}' can't be used here",
                    "line": node.lineno, "col": node.col_offset}
    return None


def lint(source: str, profile: Profile) -> list[dict]:
    """Warn when a built-in word of the profile is reused as a variable name."""
    warnings = []
    toks = lex(source.replace("\r\n", "\n"), profile)
    sig = [t for t in toks if t.kind not in ("ws", "cont", "com")]
    seen = set()
    for i, t in enumerate(sig):
        target = t.target if t.kind in ("word", "sym") else None
        if not target or target[0] == "@" or t.kind != "word":
            continue
        if SPEC_INDEX[target][0] not in ("builtin", "module", "drawing") or target == "self":
            continue
        starts_line = i == 0 or sig[i - 1].kind == "nl"
        nxt = sig[i + 1] if i + 1 < len(sig) else None
        after = sig[i + 2] if i + 2 < len(sig) else None
        assigns = (nxt is not None and nxt.kind == "op" and nxt.out == "="
                   and not (after is not None and after.kind == "op" and after.out == "="))
        if starts_line and assigns and t.text not in seen:
            seen.add(t.text)
            warnings.append({
                "kind": "warning", "type": "Shadow",
                "title": f"“{t.text}” is one of your built-in words",
                "message": "",
                "hint": f"It means {target}. If you store a value in it, {t.text}( ) will stop "
                        "working. Choose a different name for your variable.",
                "line": t.line, "col": t.col, "end_col": t.col + len(t.text),
                "source_line": "", "suggestion": None, "stack": [],
            })
    return warnings
