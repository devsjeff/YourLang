"""Translate between a profile's language and real Python, both ways.

``to_python`` keeps a source map so that any Python error position can be
pointed back at the exact place in the user's own code.
"""

from __future__ import annotations

import io
import tokenize

from .lexer import Tok, lex
from .profile import CLOSE, OPEN, Profile
from .spec import BARE_BLOCK_KEYWORDS, BLOCK_KEYWORDS, KEYWORD_LIKE

_TRIVIA = ("ws", "nl", "cont", "com")
_WORDY = ("word", "num", "str", "sym")
_VALUE_WORDS = ("True", "False", "None")
INDENT = "    "


class TranslationError(Exception):
    """The code cannot be turned into Python (block delimiter problems)."""

    def __init__(self, code: str, message: str, tok: Tok | None = None, hint: str = ""):
        super().__init__(message)
        self.code = code
        self.message = message
        self.hint = hint
        self.line = tok.line if tok else 1
        self.col = tok.col if tok else 0
        self.end_col = self.col + (len(tok.text.split("\n", 1)[0]) if tok else 1)


class Result:
    def __init__(self, python: str, line_map: list[int], spans: list[tuple]):
        self.python = python
        self.line_map = line_map      # line_map[i] -> source line of Python line i+1
        self.spans = spans            # (py_line, py_col, py_end, src_line, src_col, src_end)
        self._by_line = None

    def source_line(self, py_line: int) -> int:
        if not self.line_map:
            return 1
        return self.line_map[max(0, min(py_line, len(self.line_map)) - 1)]

    def source_pos(self, py_line: int, py_col: int | None = None):
        """(line, col, end_col) in the user's code; col is None if unknown."""
        if self._by_line is None:
            self._by_line = {}
            for s in self.spans:
                self._by_line.setdefault(s[0], []).append(s)
        spans = self._by_line.get(py_line)
        if not spans or py_col is None:
            return self.source_line(py_line), None, None
        best = spans[0]
        for s in spans:
            if s[1] <= py_col:
                best = s
            if s[1] <= py_col < s[2]:
                break
        return best[3], best[4], best[5]


class _Emitter:
    def __init__(self):
        self.parts: list[str] = []
        self.line = 1
        self.col = 0
        self.line_map = [1]
        self._firm = False
        self.spans: list[tuple] = []

    def write(self, text: str, tok: Tok | None = None, sig: bool = False) -> None:
        if not text:
            return
        if tok is not None and sig:
            if not self._firm:
                self.line_map[-1] = tok.line
                self._firm = True
            first = text.split("\n", 1)[0]
            src_first = tok.text.split("\n", 1)[0]
            self.spans.append((self.line, self.col, self.col + len(first),
                               tok.line, tok.col, tok.col + len(src_first)))
        self.parts.append(text)
        nl = text.count("\n")
        if nl:
            base = tok.line if tok is not None else self.line_map[-1]
            for k in range(1, nl + 1):
                self.line_map.append(base + k)
            self._firm = tok is not None and tok.kind == "str"
            self.line += nl
            self.col = len(text) - text.rfind("\n") - 1
        else:
            self.col += len(text)

    def result(self) -> Result:
        return Result("".join(self.parts), self.line_map, self.spans)


# ---------------------------------------------------------------------------
# f-strings: the code inside {...} needs translating too
# ---------------------------------------------------------------------------

def translate_fstring(text: str, expr_fn) -> str:
    p = 0
    while p < len(text) and text[p] not in "\"'":
        p += 1
    prefix, rest = text[:p], text[p:]
    q = rest[:3] if rest[:3] in ('"""', "'''") else rest[:1]
    if len(rest) < 2 * len(q) or not rest.endswith(q):
        return text  # unterminated: let Python complain
    return prefix + q + _fstring_body(rest[len(q):-len(q)], expr_fn) + q


def _fstring_body(body: str, expr_fn) -> str:
    out = []
    i, n = 0, len(body)
    while i < n:
        c = body[i]
        if c == "\\":
            out.append(body[i:i + 2])
            i += 2
        elif c == "{" and body[i + 1:i + 2] == "{":
            out.append("{{")
            i += 2
        elif c == "{":
            j, depth = i + 1, 0
            while j < n:
                ch = body[j]
                if ch in "([{":
                    depth += 1
                elif ch in ")]":
                    depth -= 1
                elif ch == "}":
                    if depth == 0:
                        break
                    depth -= 1
                elif ch in "\"'":
                    k = body.find(ch, j + 1)
                    j = k if k > 0 else n
                elif depth == 0 and (ch == ":" or (ch == "!" and body[j + 1:j + 2] != "=")):
                    break
                j += 1
            out.append("{" + expr_fn(body[i + 1:j]))
            if j < n and body[j] in ":!":
                k, depth = j, 0
                while k < n:
                    if body[k] == "{":
                        depth += 1
                    elif body[k] == "}":
                        if depth == 0:
                            break
                        depth -= 1
                    k += 1
                spec = body[j:k]
                out.append(_fstring_body(spec, expr_fn) if "{" in spec else spec)
                j = k
            if j < n:
                out.append("}")
            i = j + 1
        else:
            out.append(c)
            i += 1
    return "".join(out)


# ---------------------------------------------------------------------------
# user language -> Python
# ---------------------------------------------------------------------------

def _py_text(tok: Tok, prev: Tok | None, profile: Profile) -> str:
    kind = tok.kind
    target = tok.target
    if kind == "word":
        if target and target[0] != "@":
            if target in KEYWORD_LIKE and prev is not None and prev.kind == "op" \
                    and prev.out == ".":
                return tok.out  # an attribute that merely looks like a keyword
            return target
        return tok.out
    if kind == "sym":
        return target if target and target[0] != "@" else tok.text
    if kind == "str" and target == "@fstr":
        return translate_fstring(tok.text, lambda e: _fragment(e, profile))
    return tok.out


def _texts(toks: list[Tok], profile: Profile) -> list[str]:
    """Python text for every token (same length as ``toks``)."""
    out = []
    prev_sig = None
    n = len(toks)
    for i, tok in enumerate(toks):
        if tok.kind in _TRIVIA:
            out.append(tok.out)
            continue
        text = _py_text(tok, prev_sig, profile)
        if tok.kind == "sym" and tok.target and tok.target[0] != "@":
            # An emoji keyword may be typed without spaces around it.
            if i and toks[i - 1].kind in _WORDY and not out[-1].endswith(" "):
                text = " " + text
            if i + 1 < n and toks[i + 1].kind in _WORDY \
                    and toks[i + 1].target not in (OPEN, CLOSE):
                text += " "
        prev_sig = tok
        out.append(text)
    return out


def _fragment(expr: str, profile: Profile) -> str:
    toks = lex(expr, profile)
    return "".join(_texts(toks, profile))


def to_python(code: str, profile: Profile) -> Result:
    code = code.replace("\r\n", "\n").replace("\r", "\n")
    toks = lex(code, profile)
    texts = _texts(toks, profile)
    em = _Emitter()
    if profile.delimited:
        _emit_delimited(toks, texts, profile, em)
    else:
        for tok, text in zip(toks, texts):
            em.write(text, tok, tok.kind not in _TRIVIA)
    return em.result()


def _word_of(tok: Tok) -> str:
    return tok.target if tok.target and tok.target[0] != "@" else tok.text


def _ends_expression(tok: Tok | None) -> bool:
    """Could a `{` right after this token begin a block (rather than a dict)?"""
    if tok is None:
        return False
    kind = tok.kind
    if kind in ("num", "str"):
        return True
    if kind == "op":
        return tok.out in (")", "]", "}", ":")
    if kind == "sym" and tok.target == CLOSE:
        return True
    if kind in ("word", "sym"):
        w = _word_of(tok)
        return w in BARE_BLOCK_KEYWORDS or w in _VALUE_WORDS or w not in KEYWORD_LIKE
    return False


def _emit_delimited(toks, texts, profile: Profile, em: _Emitter) -> None:
    open_text = profile.options["block_open"]
    close_text = profile.options["block_close"]
    brackets: list[str] = []
    blocks: list[list] = []        # [opening token, has a statement inside]
    stmt: list[tuple] = []         # (python text, token)
    comments: list[tuple] = []
    stmt_kw = None                 # block keyword this statement starts with
    stmt_sig = 0                   # significant tokens in the statement
    suppress_nl = False
    prev_sig = None
    n = len(toks)

    def flush():
        nonlocal stmt, comments, stmt_kw, stmt_sig
        if stmt_sig or comments:
            while stmt and stmt[-1][1].kind == "ws":
                stmt.pop()
            em.write(INDENT * len(blocks))
            for text, tok in stmt:
                em.write(text, tok, tok.kind not in _TRIVIA)
            for idx, (text, tok) in enumerate(comments):
                em.write(("  " if (stmt_sig or idx) else "") + text, tok, True)
            em.write("\n")
            if stmt_sig and blocks:
                blocks[-1][1] = True
        stmt, comments, stmt_kw, stmt_sig = [], [], None, 0

    def next_is_open(i):
        j = i + 1
        while j < n and toks[j].kind in _TRIVIA:
            j += 1
        return j < n and toks[j].target == OPEN

    for i, tok in enumerate(toks):
        kind = tok.kind
        if kind == "ws":
            if stmt_sig:
                stmt.append((texts[i], tok))
            continue
        if kind == "cont":
            if stmt_sig:
                stmt.append((texts[i], tok))
            continue
        if kind == "com":
            comments.append((texts[i], tok))
            continue
        if kind == "nl":
            if brackets:
                stmt.append(("\n", tok))
            elif not stmt_sig and not comments:
                if suppress_nl:
                    suppress_nl = False
                else:
                    em.write("\n", tok)
            elif stmt_kw and next_is_open(i):
                pass  # the block starts on the next line:  if x  ⏎  {
            else:
                flush()
                suppress_nl = False
            continue

        target = tok.target
        is_open = is_close = False
        if target == OPEN:
            if tok.text == "{":
                is_open = not brackets and stmt_kw is not None and _ends_expression(prev_sig)
            else:
                is_open = True
        elif target == CLOSE:
            is_close = not brackets if tok.text == "}" else True

        if is_open:
            if brackets:
                raise TranslationError(
                    "bracket_open", "A bracket is still open where this block starts.", tok,
                    "Close every ( and [ before starting the block.")
            if stmt_kw is None:
                raise TranslationError(
                    "block_without_header",
                    f"A block starts here ({open_text}) but nothing introduces it.", tok,
                    f"Put {open_text} after a line that starts a block, such as an "
                    "if, a loop or a function.")
            while stmt and stmt[-1][1].kind == "ws":
                stmt.pop()
            if stmt and stmt[-1][0] == ":":
                stmt.pop()
                while stmt and stmt[-1][1].kind == "ws":
                    stmt.pop()
            stmt.append((":", tok))
            flush()
            blocks.append([tok, False])
            suppress_nl = True
            prev_sig = tok
            continue

        if is_close:
            if brackets:
                raise TranslationError(
                    "bracket_open", "A bracket is still open where this block ends.", tok,
                    "Close every ( and [ before ending the block.")
            if not blocks:
                raise TranslationError(
                    "unexpected_close",
                    f"This {close_text} does not close anything.", tok,
                    f"Every {close_text} needs a matching {open_text} before it. "
                    "Remove it, or add the missing block start.")
            flush()
            if not blocks[-1][1]:
                em.write(INDENT * len(blocks))
                em.write("pass", tok, True)
                em.write("\n")
            blocks.pop()
            suppress_nl = True
            prev_sig = tok
            continue

        text = texts[i]
        suppress_nl = False
        if kind in ("op", "sym"):
            ch = text
            if ch in ("(", "[", "{"):
                brackets.append(ch)
            elif ch in (")", "]", "}"):
                if brackets:
                    brackets.pop()
            elif ch == ";" and not brackets:
                flush()
                suppress_nl = True
                prev_sig = tok
                continue
        if not stmt_sig and kind in ("word", "sym"):
            w = _word_of(tok)
            if w in BLOCK_KEYWORDS:
                stmt_kw = w
        stmt.append((text, tok))
        stmt_sig += 1
        prev_sig = tok

    flush()
    if blocks:
        tok = blocks[-1][0]
        count = len(blocks)
        raise TranslationError(
            "unclosed_block",
            "This block is never closed." if count == 1
            else f"{count} blocks are never closed (this is the last one opened).", tok,
            f"Add {close_text} where the block should end.")


# ---------------------------------------------------------------------------
# Python -> user language
# ---------------------------------------------------------------------------

def _reverse_texts(toks: list[Tok], profile: Profile) -> str:
    reverse = profile.reverse
    out = []
    for tok in toks:
        if tok.kind == "word":
            out.append(reverse.get(tok.text, tok.text))
        elif tok.kind == "str" and tok.target == "@fstr":
            out.append(translate_fstring(
                tok.text, lambda e: _reverse_texts(lex(e), profile)))
        else:
            out.append(tok.text)
    return "".join(out)


def _indent_to_delimited(code: str, open_text: str, close_text: str) -> str:
    """Rewrite Python's indentation blocks using explicit delimiters."""
    lines = code.split("\n")
    try:
        toks = list(tokenize.generate_tokens(io.StringIO(code).readline))
    except (tokenize.TokenError, SyntaxError) as exc:  # IndentationError is a SyntaxError
        raise TranslationError(
            "bad_python", "This code has to be valid Python before it can be converted "
                          f"({getattr(exc, 'msg', None) or exc}).") from None
    colons: list[tuple] = []
    closers: dict[int, list[str]] = {}
    stack: list = []
    pending = None
    prev_sig = None
    stmt_indent = ""
    stmt_open = False
    last_row = 0
    T = tokenize
    for t in toks:
        if t.type in (T.COMMENT, T.NL):
            continue
        if t.type == T.NEWLINE:
            pending = None
            if prev_sig is not None:
                if prev_sig.type == T.OP and prev_sig.string == ":":
                    pending = (prev_sig.start, stmt_indent)
                last_row = max(last_row, prev_sig.end[0])
            stmt_open = False
            continue
        if t.type == T.INDENT:
            stack.append(pending[1] if pending else None)
            if pending:
                colons.append(pending[0])
            pending = None
            continue
        if t.type == T.DEDENT:
            ind = stack.pop() if stack else None
            if ind is not None:
                closers.setdefault(last_row, []).append(ind + close_text)
            continue
        if t.type == T.ENDMARKER:
            continue
        if not stmt_open:
            stmt_open = True
            stmt_indent = lines[t.start[0] - 1][:t.start[1]]
        prev_sig = t
    for row, col in colons:
        line = lines[row - 1]
        lines[row - 1] = line[:col].rstrip() + " " + open_text + line[col + 1:]
    out = []
    for idx, line in enumerate(lines, 1):
        out.append(line)
        out.extend(closers.get(idx, ()))
    return "\n".join(out)


def from_python(code: str, profile: Profile) -> str:
    """Rewrite real Python using the profile's primary words."""
    code = code.replace("\r\n", "\n").replace("\r", "\n")
    if profile.delimited:
        code = _indent_to_delimited(
            code, profile.options["block_open"], profile.options["block_close"])
    return _reverse_texts(lex(code), profile)


def convert(code: str, source: Profile, target: Profile) -> str:
    """Rewrite code from one profile's words into another's."""
    return from_python(to_python(code, source).python, target)
