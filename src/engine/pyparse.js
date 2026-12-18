// A small Python parser: the part of Python a learner meets first.
// Supports: numbers, strings, f-strings, lists, tuples, dicts, if/elif/else, for, while, def, lambda,
// return, break, continue, pass, import, try/except/finally, raise, class (simple), global,
// comparisons, boolean logic, slices, method calls, augmented assignment, tuple unpacking.

export class PySyntaxError extends Error {
  constructor(message, line, hint = "") {
    super(message);
    this.type = "SyntaxError";
    this.line = line;
    this.hint = hint;
  }
}

const KEYWORDS = new Set(["if", "elif", "else", "for", "while", "break", "continue", "pass", "def", "return",
  "lambda", "class", "import", "from", "as", "try", "except", "finally", "raise", "and", "or", "not", "in",
  "is", "global", "nonlocal", "del", "assert", "with", "True", "False", "None"]);
const OPS3 = ["**=", "//=", "..."];
const OPS2 = ["**", "//", "==", "!=", "<=", ">=", "+=", "-=", "*=", "/=", "%=", "->"];
const ESC = { n: "\n", t: "\t", r: "\r", "\\": "\\", "'": "'", '"': '"', 0: "\0", a: "\x07", b: "\b" };

const isNameStart = (c) => /[\p{L}_]/u.test(c);
const isNameChar = (c) => /[\p{L}\p{M}\p{N}_\u200c\u200d]/u.test(c);

function unescape(body, line) {
  let out = "";
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c !== "\\") { out += c; continue; }
    const d = body[++i];
    if (d === "\n") continue;
    out += d in ESC ? ESC[d] : `\\${d ?? ""}`;
  }
  return out;
}

export function tokenize(src) {
  const toks = [];
  const n = src.length;
  let i = 0, line = 1, depth = 0, atLineStart = true;
  const indents = [0];
  const push = (t, v, extra = {}) => toks.push({ t, v, line, ...extra });

  while (i < n) {
    if (atLineStart && depth === 0) {
      let col = 0, j = i;
      while (j < n && (src[j] === " " || src[j] === "\t")) { col += src[j] === "\t" ? 4 : 1; j++; }
      if (src[j] === "\n" || src[j] === "#" || j >= n || (src[j] === "\r")) {
        // blank or comment-only line
        while (j < n && src[j] !== "\n") j++;
        i = j + 1; line++; continue;
      }
      i = j;
      if (col > indents[indents.length - 1]) { indents.push(col); push("INDENT", col); }
      else {
        while (col < indents[indents.length - 1]) { indents.pop(); push("DEDENT", col); }
        if (col !== indents[indents.length - 1]) throw new PySyntaxError("unindent does not match any outer indentation level", line, "indent");
      }
      atLineStart = false;
    }
    const c = src[i];
    if (c === "\n") {
      if (depth === 0) { push("NEWLINE", "\n"); atLineStart = true; }
      i++; line++; continue;
    }
    if (c === " " || c === "\t" || c === "\r" || c === "\f") { i++; continue; }
    if (c === "#") { while (i < n && src[i] !== "\n") i++; continue; }
    if (c === "\\" && src[i + 1] === "\n") { i += 2; line++; continue; }
    // strings (with optional prefix)
    let prefix = "";
    let k = i;
    while (k < n && /[rRfFbBuU]/.test(src[k]) && k - i < 2) k++;
    if ((src[k] === '"' || src[k] === "'") && k > i) prefix = src.slice(i, k).toLowerCase();
    else k = i;
    if (src[k] === '"' || src[k] === "'") {
      const q = src[k];
      const triple = src.startsWith(q.repeat(3), k);
      let j = k + (triple ? 3 : 1);
      let body = "";
      let closed = false;
      while (j < n) {
        if (src[j] === "\\" && j + 1 < n) { body += src[j] + src[j + 1]; j += 2; continue; }
        if (triple ? src.startsWith(q.repeat(3), j) : src[j] === q) { closed = true; j += triple ? 3 : 1; break; }
        if (!triple && src[j] === "\n") break;
        body += src[j]; j++;
      }
      if (!closed) throw new PySyntaxError("unterminated string literal", line, "quote");
      const startLine = line;
      line += (body.match(/\n/g) || []).length;
      toks.push({ t: "STR", v: prefix.includes("r") ? body : unescape(body, line), raw: body, f: prefix.includes("f"), line: startLine });
      i = j; continue;
    }
    if (/\d/.test(c) || (c === "." && /\d/.test(src[i + 1] || ""))) {
      let j = i;
      let isFloat = false;
      if (src.slice(i, i + 2).toLowerCase() === "0x") { j = i + 2; while (/[0-9a-fA-F_]/.test(src[j] || "")) j++; push("NUM", parseInt(src.slice(i + 2, j).replace(/_/g, ""), 16)); i = j; continue; }
      while (/[\d_]/.test(src[j] || "")) j++;
      if (src[j] === "." ) { isFloat = true; j++; while (/[\d_]/.test(src[j] || "")) j++; }
      if (/[eE]/.test(src[j] || "") && /[\d+-]/.test(src[j + 1] || "")) { isFloat = true; j += 2; while (/\d/.test(src[j] || "")) j++; }
      if (isNameStart(src[j] || " ")) throw new PySyntaxError("invalid decimal literal", line, "number");
      push("NUM", Number(src.slice(i, j).replace(/_/g, "")), { float: isFloat });
      i = j; continue;
    }
    if (isNameStart(c)) {
      let j = i + 1;
      while (j < n && isNameChar(src[j])) j++;
      const word = src.slice(i, j);
      push(KEYWORDS.has(word) ? "KW" : "NAME", word);
      i = j; continue;
    }
    const three = src.slice(i, i + 3);
    const two = src.slice(i, i + 2);
    if (OPS3.includes(three)) { push("OP", three); i += 3; continue; }
    if (OPS2.includes(two)) { push("OP", two); i += 2; continue; }
    if ("+-*/%<>=()[]{},:.;@&|^~".includes(c)) {
      if ("([{".includes(c)) depth++;
      if (")]}".includes(c)) depth = Math.max(0, depth - 1);
      push("OP", c); i++; continue;
    }
    throw new PySyntaxError(`invalid character '${c}'`, line, "char");
  }
  if (toks.length && toks[toks.length - 1].t !== "NEWLINE") push("NEWLINE", "\n");
  while (indents.length > 1) { indents.pop(); push("DEDENT", 0); }
  push("EOF", "");
  return toks;
}

export function parse(src) {
  const toks = tokenize(src);
  let p = 0;
  const peek = (o = 0) => toks[p + o];
  const next = () => toks[p++];
  const isOp = (v, o = 0) => peek(o).t === "OP" && peek(o).v === v;
  const isKw = (v, o = 0) => peek(o).t === "KW" && peek(o).v === v;
  const fail = (msg, hint = "invalid", tok = peek()) => { throw new PySyntaxError(msg, tok.line, hint); };
  const eatOp = (v, hint) => { if (!isOp(v)) fail(`expected '${v}'`, hint || v); return next(); };
  const eatKw = (v) => { if (!isKw(v)) fail(`expected '${v}'`, v); return next(); };
  const node = (t, line, props) => ({ t, line, ...props });

  // ------------------------------------------------------------ expressions
  function parseExprList(allowStar = false) {
    const first = parseExpr();
    if (!isOp(",")) return first;
    const el = [first];
    while (isOp(",")) {
      next();
      if (["NEWLINE", "EOF"].includes(peek().t) || isOp("=") || isOp(")") || isOp(":")) break;
      el.push(parseExpr());
    }
    return node("Tuple", first.line, { el });
  }

  function parseExpr() {
    if (isKw("lambda")) {
      const line = next().line;
      const params = [];
      while (!isOp(":")) {
        const name = next();
        if (name.t !== "NAME") fail("invalid syntax", "lambda", name);
        let dflt = null;
        if (isOp("=")) { next(); dflt = parseExpr(); }
        params.push({ name: name.v, dflt });
        if (isOp(",")) next();
      }
      eatOp(":");
      return node("Lambda", line, { params, body: parseExpr() });
    }
    const a = parseOr();
    if (isKw("if")) {
      const line = next().line;
      const c = parseOr();
      eatKw("else");
      return node("IfExp", line, { c, a, b: parseExpr() });
    }
    return a;
  }
  function parseOr() {
    let l = parseAnd();
    while (isKw("or")) { const line = next().line; l = node("Bool", line, { op: "or", l, r: parseAnd() }); }
    return l;
  }
  function parseAnd() {
    let l = parseNot();
    while (isKw("and")) { const line = next().line; l = node("Bool", line, { op: "and", l, r: parseNot() }); }
    return l;
  }
  function parseNot() {
    if (isKw("not")) { const line = next().line; return node("Un", line, { op: "not", e: parseNot() }); }
    return parseCmp();
  }
  function parseCmp() {
    const l = parseArith();
    const ops = [], rs = [];
    for (;;) {
      let op = null;
      const t = peek();
      if (t.t === "OP" && ["<", ">", "==", "!=", "<=", ">="].includes(t.v)) { op = t.v; next(); }
      else if (isKw("in")) { op = "in"; next(); }
      else if (isKw("not") && isKw("in", 1)) { op = "not in"; next(); next(); }
      else if (isKw("is")) { next(); if (isKw("not")) { next(); op = "is not"; } else op = "is"; }
      if (!op) break;
      ops.push(op); rs.push(parseArith());
    }
    return ops.length ? node("Cmp", l.line, { l, ops, rs }) : l;
  }
  function parseArith() {
    let l = parseTerm();
    while (isOp("+") || isOp("-")) { const t = next(); l = node("Bin", t.line, { op: t.v, l, r: parseTerm() }); }
    return l;
  }
  function parseTerm() {
    let l = parseUnary();
    while (isOp("*") || isOp("/") || isOp("//") || isOp("%")) { const t = next(); l = node("Bin", t.line, { op: t.v, l, r: parseUnary() }); }
    return l;
  }
  function parseUnary() {
    if (isOp("-") || isOp("+")) { const t = next(); return node("Un", t.line, { op: t.v, e: parseUnary() }); }
    return parsePower();
  }
  function parsePower() {
    const base = parsePostfix();
    if (isOp("**")) { const t = next(); return node("Bin", t.line, { op: "**", l: base, r: parseUnary() }); }
    return base;
  }
  function parsePostfix() {
    let e = parseAtom();
    for (;;) {
      if (isOp("(")) {
        const line = next().line;
        const args = [], kw = [];
        while (!isOp(")")) {
          if (peek().t === "NAME" && isOp("=", 1)) { const k = next().v; next(); kw.push([k, parseExpr()]); }
          else if (isOp("*")) { next(); args.push(node("Star", line, { e: parseExpr() })); }
          else {
            const a = parseExpr();
            if (isKw("for")) fail("generator expressions are not supported yet", "genexp");
            args.push(a);
          }
          if (isOp(",")) next(); else if (!isOp(")")) fail("expected ')'", "paren");
        }
        next();
        e = node("Call", line, { f: e, args, kw });
      } else if (isOp("[")) {
        const line = next().line;
        const idx = parseSubscript();
        eatOp("]");
        e = node("Sub", line, { e, i: idx });
      } else if (isOp(".")) {
        const line = next().line;
        const name = next();
        if (name.t !== "NAME" && name.t !== "KW") fail("invalid syntax", "attr", name);
        e = node("Attr", line, { e, name: name.v });
      } else break;
    }
    return e;
  }
  function parseSubscript() {
    const line = peek().line;
    let lo = null, hi = null, st = null;
    if (!isOp(":")) { lo = parseExpr(); if (!isOp(":")) return lo; }
    next();
    if (!isOp(":") && !isOp("]")) hi = parseExpr();
    if (isOp(":")) { next(); if (!isOp("]")) st = parseExpr(); }
    return node("Slice", line, { lo, hi, st });
  }
  function parseFString(tok) {
    const body = tok.raw;
    const parts = [];
    let lit = "";
    for (let i = 0; i < body.length; i++) {
      const c = body[i];
      if (c === "{" && body[i + 1] === "{") { lit += "{"; i++; continue; }
      if (c === "}" && body[i + 1] === "}") { lit += "}"; i++; continue; }
      if (c === "{") {
        let depth = 1, j = i + 1;
        while (j < body.length && depth) { if (body[j] === "{") depth++; else if (body[j] === "}") depth--; j++; }
        if (depth) throw new PySyntaxError("f-string: expecting '}'", tok.line, "fstring");
        let inner = body.slice(i + 1, j - 1);
        let spec = "";
        const colon = inner.search(/:(?![^\[(]*[\])])/);
        if (colon >= 0) { spec = inner.slice(colon + 1); inner = inner.slice(0, colon); }
        if (lit) { parts.push(unescape(lit, tok.line)); lit = ""; }
        parts.push({ e: parseExprOnly(inner, tok.line), spec });
        i = j - 1;
      } else lit += c;
    }
    if (lit) parts.push(unescape(lit, tok.line));
    return node("FStr", tok.line, { parts });
  }
  function parseAtom() {
    const t = next();
    if (t.t === "NUM") return node("Num", t.line, { v: t.v, float: !!t.float });
    if (t.t === "STR") {
      if (t.f) return parseFString(t);
      let s = t.v;
      while (peek().t === "STR" && !peek().f) s += next().v;
      return node("Str", t.line, { v: s });
    }
    if (t.t === "NAME") return node("Name", t.line, { id: t.v });
    if (t.t === "KW") {
      if (t.v === "True") return node("Const", t.line, { v: true });
      if (t.v === "False") return node("Const", t.line, { v: false });
      if (t.v === "None") return node("Const", t.line, { v: null });
      fail(`invalid syntax`, "keyword", t);
    }
    if (t.t === "OP") {
      if (t.v === "(") {
        if (isOp(")")) { next(); return node("Tuple", t.line, { el: [] }); }
        const first = parseExpr();
        if (isOp(",")) {
          const el = [first];
          while (isOp(",")) { next(); if (isOp(")")) break; el.push(parseExpr()); }
          eatOp(")", "paren");
          return node("Tuple", t.line, { el });
        }
        eatOp(")", "paren");
        return first;
      }
      if (t.v === "[") {
        const el = [];
        while (!isOp("]")) {
          el.push(parseExpr());
          if (isKw("for")) fail("list comprehensions are not supported yet", "genexp");
          if (isOp(",")) next(); else if (!isOp("]")) fail("expected ']'", "bracket");
        }
        next();
        return node("List", t.line, { el });
      }
      if (t.v === "{") {
        const k = [], v = [];
        while (!isOp("}")) {
          k.push(parseExpr()); eatOp(":", "colon"); v.push(parseExpr());
          if (isOp(",")) next(); else if (!isOp("}")) fail("expected '}'", "brace");
        }
        next();
        return node("Dict", t.line, { k, v });
      }
    }
    if (t.t === "NEWLINE" || t.t === "EOF") fail("invalid syntax", "incomplete", t);
    fail("invalid syntax", "invalid", t);
  }
  function parseExprOnly(text, line) {
    const sub = parse(`${text}\n`);
    const first = sub.body[0];
    if (!first || first.t !== "Expr") throw new PySyntaxError("invalid expression in f-string", line, "fstring");
    return first.e;
  }

  // ------------------------------------------------------------ statements
  const TARGETS = new Set(["Name", "Sub", "Attr", "Tuple", "List"]);
  const checkTarget = (e) => { if (!TARGETS.has(e.t)) throw new PySyntaxError("cannot assign to expression", e.line, "assign"); if (e.el) e.el.forEach(checkTarget); };

  function parseBlock() {
    // after ':'
    if (peek().t !== "NEWLINE") { const s = parseSimple(); return [s]; } // one-line suite
    next();
    if (peek().t !== "INDENT") fail("expected an indented block", "indent");
    next();
    const body = [];
    while (peek().t !== "DEDENT" && peek().t !== "EOF") body.push(parseStatement());
    if (peek().t === "DEDENT") next();
    return body;
  }
  function endSimple() {
    if (peek().t === "NEWLINE") next();
    else if (peek().t !== "EOF" && peek().t !== "DEDENT") fail("invalid syntax", "extra");
  }
  function parseSimple() {
    const t = peek();
    let s;
    if (t.t === "KW") {
      switch (t.v) {
        case "pass": next(); s = node("Pass", t.line, {}); break;
        case "break": next(); s = node("Break", t.line, {}); break;
        case "continue": next(); s = node("Continue", t.line, {}); break;
        case "return": {
          next();
          const e = ["NEWLINE", "EOF"].includes(peek().t) ? null : parseExprList();
          s = node("Return", t.line, { e }); break;
        }
        case "global": case "nonlocal": {
          next(); const names = [next().v];
          while (isOp(",")) { next(); names.push(next().v); }
          s = node("Global", t.line, { names }); break;
        }
        case "raise": {
          next();
          const e = ["NEWLINE", "EOF"].includes(peek().t) ? null : parseExpr();
          s = node("Raise", t.line, { e }); break;
        }
        case "import": {
          next(); const names = [];
          do { if (isOp(",")) next(); const nm = next(); let as = nm.v; if (isKw("as")) { next(); as = next().v; } names.push([nm.v, as]); } while (isOp(","));
          s = node("Import", t.line, { names }); break;
        }
        case "from": {
          next(); const mod = next().v; eatKw("import");
          const names = [];
          do { if (isOp(",")) next(); const nm = isOp("*") ? next() : next(); let as = nm.v; if (isKw("as")) { next(); as = next().v; } names.push([nm.v, as]); } while (isOp(","));
          s = node("ImportFrom", t.line, { mod, names }); break;
        }
        case "del": { next(); s = node("Del", t.line, { e: parseExprList() }); break; }
        case "assert": { next(); const e = parseExpr(); let m = null; if (isOp(",")) { next(); m = parseExpr(); } s = node("Assert", t.line, { e, m }); break; }
        case "not": case "lambda": case "True": case "False": case "None": s = parseExprStmt(); break;
        default: fail("invalid syntax", "keyword");
      }
    } else s = parseExprStmt();
    endSimple();
    return s;
  }
  function parseExprStmt() {
    const line = peek().line;
    const first = parseExprList();
    if (isOp("=")) {
      const targets = [first];
      let value;
      while (isOp("=")) { next(); value = parseExprList(); if (isOp("=")) targets.push(value); }
      targets.forEach(checkTarget);
      return node("Assign", line, { targets, value });
    }
    const t = peek();
    if (t.t === "OP" && ["+=", "-=", "*=", "/=", "//=", "%=", "**="].includes(t.v)) {
      next(); checkTarget(first);
      return node("AugAssign", line, { target: first, op: t.v.slice(0, -1), value: parseExprList() });
    }
    return node("Expr", line, { e: first });
  }
  function parseParams() {
    const params = [];
    eatOp("(");
    while (!isOp(")")) {
      let star = false;
      if (isOp("*")) { next(); star = true; }
      const name = next();
      if (name.t !== "NAME") fail("invalid syntax", "param", name);
      let dflt = null;
      if (isOp("=")) { next(); dflt = parseExpr(); }
      params.push({ name: name.v, dflt, star });
      if (isOp(",")) next(); else if (!isOp(")")) fail("expected ')'", "paren");
    }
    next();
    return params;
  }
  function parseStatement() {
    const t = peek();
    if (t.t === "INDENT") fail("unexpected indent", "indent");
    if (t.t === "KW") {
      switch (t.v) {
        case "if": {
          next();
          const test = parseExpr(); eatOp(":", "colon");
          const body = parseBlock();
          let orelse = [];
          if (isKw("elif")) { toks[p] = { ...peek(), v: "if" }; orelse = [parseStatement()]; }
          else if (isKw("else")) { next(); eatOp(":", "colon"); orelse = parseBlock(); }
          return node("If", t.line, { test, body, orelse });
        }
        case "while": {
          next(); const test = parseExpr(); eatOp(":", "colon");
          const body = parseBlock();
          return node("While", t.line, { test, body });
        }
        case "for": {
          next();
          const target = parseTargetList(); eatKw("in");
          const iter = parseExprList(); eatOp(":", "colon");
          const body = parseBlock();
          return node("For", t.line, { target, iter, body });
        }
        case "def": {
          next(); const name = next();
          if (name.t !== "NAME") fail("invalid syntax", "name", name);
          const params = parseParams(); eatOp(":", "colon");
          return node("Def", t.line, { name: name.v, params, body: parseBlock() });
        }
        case "class": {
          next(); const name = next().v;
          let base = null;
          if (isOp("(")) { next(); if (!isOp(")")) base = parseExpr(); eatOp(")"); }
          eatOp(":", "colon");
          return node("Class", t.line, { name, base, body: parseBlock() });
        }
        case "try": {
          next(); eatOp(":", "colon");
          const body = parseBlock();
          const handlers = [];
          let final = [], orelse = [];
          while (isKw("except")) {
            const ln = next().line;
            let type = null, as = null;
            if (!isOp(":")) { type = parseExpr(); if (isKw("as")) { next(); as = next().v; } }
            eatOp(":", "colon");
            handlers.push({ type, as, body: parseBlock(), line: ln });
          }
          if (isKw("else")) { next(); eatOp(":"); orelse = parseBlock(); }
          if (isKw("finally")) { next(); eatOp(":"); final = parseBlock(); }
          if (!handlers.length && !final.length) fail("expected 'except' or 'finally' block", "try");
          return node("Try", t.line, { body, handlers, orelse, final });
        }
        case "elif": case "else": fail(`'${t.v}' needs an 'if' right before it`, t.v);
        // fallthrough not reached
        default: return parseSimple();
      }
    }
    return parseSimple();
  }
  function parseTargetList() {
    const first = parseTargetAtom();
    if (!isOp(",")) return first;
    const el = [first];
    while (isOp(",")) { next(); if (isKw("in")) break; el.push(parseTargetAtom()); }
    return node("Tuple", first.line, { el });
  }
  function parseTargetAtom() {
    const e = parsePostfix();
    checkTarget(e);
    return e;
  }

  const body = [];
  while (peek().t !== "EOF") {
    if (peek().t === "NEWLINE") { next(); continue; }
    body.push(parseStatement());
  }
  return node("Module", 1, { body });
}
