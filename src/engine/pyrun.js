// Runs Python (the subset in pyparse.js) inside the browser: no server, no network.
// The program is interpreted from its own syntax tree, so it can never touch the page,
// the files or the internet. Infinite loops are stopped by a step budget.
//
//   const result = await runProgram(pythonSource, { onOutput, onDraw, onInput, shouldStop, builtins, onStep })
//   result = { status: "ok" | "error" | "stopped" | "timeout" | "output_limit", error?, steps }

import { parse, PySyntaxError } from "./pyparse.js";

export class PyFloat { constructor(v) { this.v = v; } }
export class PyError extends Error {
  constructor(type, message, extra = {}) {
    super(message);
    this.type = type;
    this.line = extra.line ?? curLine;
    this.exc = extra.exc || null;
    this.name_ = extra.name || null;
  }
}
class PyDict { constructor() { this.m = new Map(); } }
class PyRange { constructor(a, b, c) { this.start = a; this.stop = b; this.step = c; } get length() { return Math.max(0, Math.ceil((this.stop - this.start) / this.step)); } }
class PyFunc { constructor(name, params, body, env, isLambda = false) { Object.assign(this, { name, params, body, env, isLambda }); } }
class PyClass { constructor(name, base, attrs) { Object.assign(this, { name, base, attrs }); } }
class PyInstance { constructor(cls) { this.cls = cls; this.attrs = new Map(); } }
class Bound { constructor(self, fn) { this.self = self; this.fn = fn; } }
class Native { constructor(name, fn) { this.name = name; this.fn = fn; } }
class Module { constructor(name, attrs) { this.name = name; this.attrs = attrs; } }
class ExcType { constructor(name, parent) { this.name = name; this.parent = parent; } }

let curLine = 0;
const BREAK = { k: "break" }, CONTINUE = { k: "continue" };

// ---------------------------------------------------------------- values
const isNum = (v) => typeof v === "number" || v instanceof PyFloat || typeof v === "boolean";
const numOf = (v) => (v instanceof PyFloat ? v.v : typeof v === "boolean" ? (v ? 1 : 0) : v);
const isInt = (v) => typeof v === "number" || typeof v === "boolean";
const mkFloat = (v) => new PyFloat(v);

export function typeName(v) {
  if (v === null) return "NoneType";
  if (typeof v === "boolean") return "bool";
  if (typeof v === "number") return "int";
  if (v instanceof PyFloat) return "float";
  if (typeof v === "string") return "str";
  if (Array.isArray(v)) return v.tuple ? "tuple" : "list";
  if (v instanceof PyDict) return "dict";
  if (v instanceof PyRange) return "range";
  if (v instanceof PyFunc || v instanceof Native || v instanceof Bound) return "function";
  if (v instanceof PyInstance) return v.cls.name;
  if (v instanceof Module) return "module";
  return "object";
}

export function fmtFloat(x) {
  if (Number.isNaN(x)) return "nan";
  if (!Number.isFinite(x)) return x < 0 ? "-inf" : "inf";
  if (Number.isInteger(x) && Math.abs(x) < 1e16) return Object.is(x, -0) ? "-0.0" : x.toFixed(1);
  let s = String(x);
  if (s.includes("e")) s = s.replace(/e([+-])(\d)$/, "e$10$2");
  return s;
}

const reprStr = (s) => {
  const q = s.includes("'") && !s.includes('"') ? '"' : "'";
  return q + s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/\t/g, "\\t").split(q).join("\\" + q) + q;
};

export function* pyRepr(v) {
  if (typeof v === "string") return reprStr(v);
  if (Array.isArray(v)) {
    const parts = [];
    for (const x of v) parts.push(yield* pyRepr(x));
    return v.tuple ? (parts.length === 1 ? `(${parts[0]},)` : `(${parts.join(", ")})`) : `[${parts.join(", ")}]`;
  }
  if (v instanceof PyDict) {
    const parts = [];
    for (const [k, x] of v.m.values()) parts.push(`${yield* pyRepr(k)}: ${yield* pyRepr(x)}`);
    return `{${parts.join(", ")}}`;
  }
  return yield* pyStr(v);
}

export function* pyStr(v) {
  if (v === null) return "None";
  if (typeof v === "boolean") return v ? "True" : "False";
  if (typeof v === "number") return String(v);
  if (v instanceof PyFloat) return fmtFloat(v.v);
  if (typeof v === "string") return v;
  if (v instanceof PyInstance) {
    const m = findAttr(v.cls, "__str__");
    if (m) return yield* callValue(new Bound(v, m), [], []);
    return `<__main__.${v.cls.name} object>`;
  }
  if (v instanceof PyRange) return `range(${v.start}, ${v.stop})`;
  if (v instanceof PyFunc) return `<function ${v.name}>`;
  if (v instanceof Native) return `<built-in function ${v.name}>`;
  if (v instanceof Module) return `<module '${v.name}'>`;
  if (v instanceof ExcType) return `<class '${v.name}'>`;
  if (v && v.excType) return v.args.length ? (v.args.length === 1 ? yield* pyStr(v.args[0]) : yield* pyRepr(Object.assign([...v.args], { tuple: true }))) : "";
  return yield* pyRepr(v);
}

export function truthy(v) {
  if (v === null || v === false || v === 0 || v === "") return false;
  if (v instanceof PyFloat) return v.v !== 0;
  if (Array.isArray(v)) return v.length > 0;
  if (v instanceof PyDict) return v.m.size > 0;
  if (v instanceof PyRange) return v.length > 0;
  return true;
}

function eq(a, b) {
  if (isNum(a) && isNum(b)) return numOf(a) === numOf(b);
  if (typeof a === "string" || typeof b === "string") return a === b;
  if (a === null || b === null) return a === b;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => eq(x, b[i]));
  if (a instanceof PyDict && b instanceof PyDict) return a.m.size === b.m.size && [...a.m].every(([k, [, v]]) => b.m.has(k) && eq(v, b.m.get(k)[1]));
  return a === b;
}

function cmpVals(a, b, op) {
  let x, y;
  if (isNum(a) && isNum(b)) { x = numOf(a); y = numOf(b); }
  else if (typeof a === "string" && typeof b === "string") { x = a; y = b; }
  else if (Array.isArray(a) && Array.isArray(b)) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) if (!eq(a[i], b[i])) return cmpVals(a[i], b[i], op);
    x = a.length; y = b.length;
  } else throw new PyError("TypeError", `'${op}' not supported between instances of '${typeName(a)}' and '${typeName(b)}'`);
  return op === "<" ? x < y : op === ">" ? x > y : op === "<=" ? x <= y : x >= y;
}

function dictKey(k) {
  if (isNum(k)) return `n${numOf(k)}`;
  if (typeof k === "string") return `s${k}`;
  if (k === null) return "N";
  if (Array.isArray(k) && k.tuple) return `t(${k.map(dictKey).join(",")})`;
  throw new PyError("TypeError", `unhashable type: '${typeName(k)}'`);
}

// ---------------------------------------------------------------- arithmetic
function floorDiv(a, b) { return Math.floor(a / b); }
function binop(op, a, b) {
  if (isNum(a) && isNum(b)) {
    const x = numOf(a), y = numOf(b);
    const f = a instanceof PyFloat || b instanceof PyFloat;
    switch (op) {
      case "+": return f ? mkFloat(x + y) : x + y;
      case "-": return f ? mkFloat(x - y) : x - y;
      case "*": return f ? mkFloat(x * y) : x * y;
      case "/": if (y === 0) throw new PyError("ZeroDivisionError", "division by zero"); return mkFloat(x / y);
      case "//": if (y === 0) throw new PyError("ZeroDivisionError", f ? "float floor division by zero" : "integer division or modulo by zero"); return f ? mkFloat(floorDiv(x, y)) : floorDiv(x, y);
      case "%": if (y === 0) throw new PyError("ZeroDivisionError", f ? "float modulo" : "integer division or modulo by zero"); { const r = x - y * floorDiv(x, y); return f ? mkFloat(r) : r; }
      case "**": { const r = x ** y; return f || y < 0 ? mkFloat(r) : r; }
      default: break;
    }
  }
  if (op === "+") {
    if (typeof a === "string" && typeof b === "string") return a + b;
    if (Array.isArray(a) && Array.isArray(b)) { const r = [...a, ...b]; if (a.tuple) r.tuple = true; return r; }
    if (typeof a === "string") throw new PyError("TypeError", `can only concatenate str (not "${typeName(b)}") to str`);
  }
  if (op === "*") {
    const rep = (s, n) => { if (!isInt(n)) throw new PyError("TypeError", "can't multiply sequence by non-int of type '" + typeName(n) + "'"); return numOf(n) <= 0 ? (typeof s === "string" ? "" : []) : typeof s === "string" ? s.repeat(numOf(n)) : Array.from({ length: numOf(n) }, () => s).flat(); };
    if (typeof a === "string" || Array.isArray(a)) return rep(a, b);
    if (typeof b === "string" || Array.isArray(b)) return rep(b, a);
  }
  if (op === "%" && typeof a === "string") return formatPercent(a, b);
  throw new PyError("TypeError", `unsupported operand type(s) for ${op}: '${typeName(a)}' and '${typeName(b)}'`);
}

function formatPercent(fmt, arg) {
  const args = Array.isArray(arg) ? arg : [arg];
  let i = 0;
  return fmt.replace(/%([sdif%])/g, (m, c) => {
    if (c === "%") return "%";
    const v = args[i++];
    if (c === "s") return syncStr(v);
    if (c === "d" || c === "i") return String(Math.trunc(numOf(v)));
    return fmtFloat(numOf(v)).replace(/\.0$/, ".000000");
  });
}
function syncStr(v) { const g = pyStr(v); let r = g.next(); while (!r.done) r = g.next(); return r.value; }

// ---------------------------------------------------------------- sequences
function normIndex(i, len, what) {
  const k = numOf(i);
  if (!isInt(i)) throw new PyError("TypeError", `${what} indices must be integers or slices, not ${typeName(i)}`);
  const j = k < 0 ? k + len : k;
  if (j < 0 || j >= len) throw new PyError("IndexError", `${what} index out of range`);
  return j;
}
function sliceBounds(len, lo, hi, st) {
  const step = st === null ? 1 : numOf(st);
  if (step === 0) throw new PyError("ValueError", "slice step cannot be zero");
  const clampIdx = (v, dflt, lowB, highB) => { if (v === null) return dflt; let k = numOf(v); if (k < 0) k += len; return Math.max(lowB, Math.min(highB, k)); };
  let a, b;
  if (step > 0) { a = clampIdx(lo, 0, 0, len); b = clampIdx(hi, len, 0, len); }
  else { a = clampIdx(lo, len - 1, -1, len - 1); b = clampIdx(hi, -1, -1, len - 1); }
  const idx = [];
  for (let k = a; step > 0 ? k < b : k > b; k += step) idx.push(k);
  return idx;
}
function getItem(o, i) {
  if (typeof o === "string" || Array.isArray(o)) {
    if (i && i.slice) {
      const idx = sliceBounds(o.length, i.lo, i.hi, i.st);
      if (typeof o === "string") return idx.map((k) => o[k]).join("");
      const r = idx.map((k) => o[k]); if (o.tuple) r.tuple = true; return r;
    }
    return o[normIndex(i, o.length, typeof o === "string" ? "string" : o.tuple ? "tuple" : "list")];
  }
  if (o instanceof PyDict) {
    const e = o.m.get(dictKey(i));
    if (!e) throw new PyError("KeyError", syncRepr(i));
    return e[1];
  }
  if (o instanceof PyRange) return o.start + o.step * normIndex(i, o.length, "range");
  throw new PyError("TypeError", `'${typeName(o)}' object is not subscriptable`);
}
function syncRepr(v) { const g = pyRepr(v); let r = g.next(); while (!r.done) r = g.next(); return r.value; }

function toArray(v) {
  if (Array.isArray(v)) return v;
  if (typeof v === "string") return [...v];
  if (v instanceof PyRange) return Array.from({ length: v.length }, (_, k) => v.start + v.step * k);
  if (v instanceof PyDict) return [...v.m.values()].map((e) => e[0]);
  throw new PyError("TypeError", `'${typeName(v)}' object is not iterable`);
}

// ---------------------------------------------------------------- the interpreter
class Env {
  constructor(parent = null) { this.vars = new Map(); this.parent = parent; this.globals = null; }
  lookup(name) { for (let e = this; e; e = e.parent) if (e.vars.has(name)) return e; return null; }
}

let CTX = null; // the running program's services (output, drawing, input, counters)

function* tick() {
  CTX.steps += 1;
  if (CTX.steps > CTX.maxSteps) throw new PyError("TimeoutError", "The program took too long");
  if (CTX.steps % 4000 === 0) yield { tick: true };
}

function findAttr(cls, name) {
  for (let c = cls; c; c = c.base) if (c.attrs.has(name)) return c.attrs.get(name);
  return undefined;
}

function* callValue(f, args, kw = []) {
  if (f instanceof Bound) return yield* callValue(f.fn, [f.self, ...args], kw);
  if (f instanceof Native) {
    let r = f.fn(args, new Map(kw));
    if (r && typeof r.next === "function") r = yield* r;
    return r;
  }
  if (f instanceof PyFunc) {
    const env = new Env(f.env);
    const { params } = f;
    let pi = 0;
    for (const p of params) {
      if (p.star) { env.vars.set(p.name, Object.assign(args.slice(pi), { tuple: true })); pi = args.length; continue; }
      if (pi < args.length) env.vars.set(p.name, args[pi++]);
    }
    const given = new Map(kw);
    for (const p of params) {
      if (p.star || env.vars.has(p.name)) continue;
      if (given.has(p.name)) { env.vars.set(p.name, given.get(p.name)); given.delete(p.name); }
      else if (p.dflt) env.vars.set(p.name, p.dfltValue);
      else throw new PyError("TypeError", `${f.name}() missing 1 required positional argument: '${p.name}'`);
    }
    if (pi < args.length) throw new PyError("TypeError", `${f.name}() takes ${params.length} positional argument${params.length === 1 ? "" : "s"} but ${args.length} were given`);
    if (given.size) throw new PyError("TypeError", `${f.name}() got an unexpected keyword argument '${[...given.keys()][0]}'`);
    if (f.isLambda) return yield* ev(f.body, env);
    CTX.depth += 1;
    if (CTX.depth > 400) { CTX.depth = 0; throw new PyError("RecursionError", "maximum recursion depth exceeded"); }
    try {
      const r = yield* execBlock(f.body, env);
      return r && r.ret !== undefined ? r.ret : null;
    } finally { CTX.depth = Math.max(0, CTX.depth - 1); }
  }
  if (f instanceof PyClass) {
    const obj = new PyInstance(f);
    const init = findAttr(f, "__init__");
    if (init) yield* callValue(new Bound(obj, init), args, kw);
    else if (args.length) throw new PyError("TypeError", `${f.name}() takes no arguments`);
    return obj;
  }
  if (f instanceof ExcType) return { excType: f, args };
  throw new PyError("TypeError", `'${typeName(f)}' object is not callable`);
}

function* execBlock(stmts, env) {
  for (const s of stmts) {
    const r = yield* ex(s, env);
    if (r) return r;
  }
  return undefined;
}

function* assign(target, value, env) {
  switch (target.t) {
    case "Name": {
      const owner = env.globals && env.globals.has(target.id) ? CTX.globalEnv : env;
      owner.vars.set(target.id, value);
      return;
    }
    case "Tuple": case "List": {
      const items = toArray(value);
      if (items.length !== target.el.length) throw new PyError("ValueError", items.length > target.el.length ? `too many values to unpack (expected ${target.el.length})` : `not enough values to unpack (expected ${target.el.length}, got ${items.length})`);
      for (let k = 0; k < items.length; k++) yield* assign(target.el[k], items[k], env);
      return;
    }
    case "Sub": {
      const o = yield* ev(target.e, env);
      const i = yield* evIndex(target.i, env);
      if (Array.isArray(o) && !o.tuple) o[normIndex(i, o.length, "list assignment")] = value;
      else if (o instanceof PyDict) o.m.set(dictKey(i), [i, value]);
      else throw new PyError("TypeError", `'${typeName(o)}' object does not support item assignment`);
      return;
    }
    case "Attr": {
      const o = yield* ev(target.e, env);
      if (o instanceof PyInstance) { o.attrs.set(target.name, value); return; }
      throw new PyError("AttributeError", `'${typeName(o)}' object has no attribute '${target.name}'`);
    }
    default: throw new PyError("SyntaxError", "cannot assign here");
  }
}

function* evIndex(i, env) {
  if (i.t === "Slice") {
    return { slice: true, lo: i.lo ? yield* ev(i.lo, env) : null, hi: i.hi ? yield* ev(i.hi, env) : null, st: i.st ? yield* ev(i.st, env) : null };
  }
  return yield* ev(i, env);
}

function* ex(s, env) {
  yield* tick();
  curLine = s.line;
  CTX.onStep?.(s.line, CTX.globalEnv.vars);
  switch (s.t) {
    case "Expr": yield* ev(s.e, env); return undefined;
    case "Pass": return undefined;
    case "Assign": {
      const v = yield* ev(s.value, env);
      for (const t of s.targets) yield* assign(t, v, env);
      return undefined;
    }
    case "AugAssign": {
      const cur = yield* ev(s.target, env);
      const v = yield* ev(s.value, env);
      let res;
      if (Array.isArray(cur) && s.op === "+" && !cur.tuple) { cur.push(...toArray(v)); res = cur; }
      else res = binop(s.op, cur, v);
      yield* assign(s.target, res, env);
      return undefined;
    }
    case "If": {
      const c = yield* ev(s.test, env);
      return yield* execBlock(truthy(c) ? s.body : s.orelse, env);
    }
    case "While": {
      while (truthy(yield* ev(s.test, env))) {
        yield* tick();
        const r = yield* execBlock(s.body, env);
        if (r === BREAK) break;
        if (r && r !== CONTINUE) return r;
      }
      return undefined;
    }
    case "For": {
      const it = yield* ev(s.iter, env);
      const run = function* (item) {
        yield* assign(s.target, item, env);
        yield* tick();
        return yield* execBlock(s.body, env);
      };
      if (it instanceof PyRange) {
        for (let k = 0, n = it.length; k < n; k++) {
          const r = yield* run(it.start + it.step * k);
          if (r === BREAK) break;
          if (r && r !== CONTINUE) return r;
        }
        return undefined;
      }
      const items = Array.isArray(it) ? it : toArray(it);
      for (let k = 0; k < items.length; k++) {
        const r = yield* run(items[k]);
        if (r === BREAK) break;
        if (r && r !== CONTINUE) return r;
      }
      return undefined;
    }
    case "Break": return BREAK;
    case "Continue": return CONTINUE;
    case "Return": return { ret: s.e ? yield* ev(s.e, env) : null };
    case "Def": {
      for (const p of s.params) if (p.dflt) p.dfltValue = yield* ev(p.dflt, env);
      env.vars.set(s.name, new PyFunc(s.name, s.params, s.body, env));
      return undefined;
    }
    case "Class": {
      const base = s.base ? yield* ev(s.base, env) : null;
      const cenv = new Env(env);
      yield* execBlock(s.body, cenv);
      for (const v of cenv.vars.values()) if (v instanceof PyFunc) v.env = env;
      env.vars.set(s.name, new PyClass(s.name, base instanceof PyClass ? base : null, cenv.vars));
      return undefined;
    }
    case "Global": { env.globals = env.globals || new Set(); s.names.forEach((n) => env.globals.add(n)); return undefined; }
    case "Import": {
      for (const [name, as] of s.names) env.vars.set(as, getModule(name));
      return undefined;
    }
    case "ImportFrom": {
      const m = getModule(s.mod);
      for (const [name, as] of s.names) {
        if (name === "*") { for (const [k, v] of Object.entries(m.attrs)) env.vars.set(k, v); continue; }
        if (!(name in m.attrs)) throw new PyError("ImportError", `cannot import name '${name}' from '${s.mod}'`);
        env.vars.set(as, m.attrs[name]);
      }
      return undefined;
    }
    case "Del": { const t = s.e; if (t.t === "Name") env.vars.delete(t.id); else if (t.t === "Sub") { const o = yield* ev(t.e, env); const i = yield* ev(t.i, env); if (Array.isArray(o)) o.splice(normIndex(i, o.length, "list"), 1); else if (o instanceof PyDict) o.m.delete(dictKey(i)); } return undefined; }
    case "Assert": { if (!truthy(yield* ev(s.e, env))) throw new PyError("AssertionError", s.m ? yield* pyStr(yield* ev(s.m, env)) : ""); return undefined; }
    case "Raise": {
      if (!s.e) throw new PyError("RuntimeError", "No active exception to reraise");
      let v = yield* ev(s.e, env);
      if (v instanceof ExcType) v = { excType: v, args: [] };
      if (!v || !v.excType) throw new PyError("TypeError", "exceptions must derive from BaseException");
      throw new PyError(v.excType.name, yield* pyStr(v), { exc: v });
    }
    case "Try": {
      let result;
      try {
        try {
          result = yield* execBlock(s.body, env);
        } catch (err) {
          if (!(err instanceof PyError) || ["TimeoutError", "StopRun"].includes(err.type)) throw err;
          const h = yield* findHandler(s.handlers, err, env);
          if (!h) throw err;
          if (h.as) env.vars.set(h.as, err.exc || { excType: excTypes.get(err.type) || new ExcType(err.type, excTypes.get("Exception")), args: [err.message] });
          result = yield* execBlock(h.body, env);
          return result;
        }
        if (!result && s.orelse.length) result = yield* execBlock(s.orelse, env);
      } finally {
        if (s.final.length) { const r = yield* execBlock(s.final, env); if (r) result = r; }
      }
      return result;
    }
    default: throw new PyError("SyntaxError", `unsupported statement ${s.t}`);
  }
}

function* findHandler(handlers, err, env) {
  for (const h of handlers) {
    if (!h.type) return h;
    const t = yield* ev(h.type, env);
    const list = Array.isArray(t) ? t : [t];
    for (const x of list) {
      for (let c = excTypes.get(err.type); c; c = c.parent) if (c === x) return h;
      if (x instanceof ExcType && x.name === err.type) return h;
    }
  }
  return null;
}

function* ev(e, env) {
  switch (e.t) {
    case "Num": return e.float ? mkFloat(e.v) : e.v;
    case "Str": return e.v;
    case "Const": return e.v;
    case "Name": {
      const owner = env.lookup(e.id);
      if (owner) return owner.vars.get(e.id);
      if (CTX.builtins.has(e.id)) return CTX.builtins.get(e.id);
      throw new PyError("NameError", `name '${e.id}' is not defined`, { line: e.line, name: e.id });
    }
    case "FStr": {
      let out = "";
      for (const part of e.parts) {
        if (typeof part === "string") { out += part; continue; }
        const v = yield* ev(part.e, env);
        out += part.spec ? formatSpec(v, part.spec) : yield* pyStr(v);
      }
      return out;
    }
    case "List": { const r = []; for (const x of e.el) r.push(x.t === "Star" ? yield* ev(x.e, env) : yield* ev(x, env)); return r; }
    case "Tuple": { const r = []; for (const x of e.el) r.push(yield* ev(x, env)); r.tuple = true; return r; }
    case "Dict": {
      const d = new PyDict();
      for (let k = 0; k < e.k.length; k++) { const key = yield* ev(e.k[k], env); d.m.set(dictKey(key), [key, yield* ev(e.v[k], env)]); }
      return d;
    }
    case "Bin": { const a = yield* ev(e.l, env); const b = yield* ev(e.r, env); curLine = e.line; return binop(e.op, a, b); }
    case "Un": {
      const v = yield* ev(e.e, env);
      if (e.op === "not") return !truthy(v);
      if (!isNum(v)) throw new PyError("TypeError", `bad operand type for unary ${e.op}: '${typeName(v)}'`, { line: e.line });
      const x = e.op === "-" ? -numOf(v) : numOf(v);
      return v instanceof PyFloat ? mkFloat(x) : x;
    }
    case "Bool": {
      const l = yield* ev(e.l, env);
      if (e.op === "and") return truthy(l) ? yield* ev(e.r, env) : l;
      return truthy(l) ? l : yield* ev(e.r, env);
    }
    case "IfExp": return truthy(yield* ev(e.c, env)) ? yield* ev(e.a, env) : yield* ev(e.b, env);
    case "Cmp": {
      let l = yield* ev(e.l, env);
      for (let k = 0; k < e.ops.length; k++) {
        const r = yield* ev(e.rs[k], env);
        curLine = e.line;
        if (!compare(e.ops[k], l, r)) return false;
        l = r;
      }
      return true;
    }
    case "Lambda": {
      for (const p of e.params) if (p.dflt) p.dfltValue = yield* ev(p.dflt, env);
      return new PyFunc("<lambda>", e.params, e.body, env, true);
    }
    case "Sub": { const o = yield* ev(e.e, env); const i = yield* evIndex(e.i, env); curLine = e.line; return getItem(o, i); }
    case "Attr": {
      const o = yield* ev(e.e, env);
      curLine = e.line;
      return getAttr(o, e.name);
    }
    case "Call": {
      const f = yield* ev(e.f, env);
      const args = [];
      for (const a of e.args) { if (a.t === "Star") args.push(...toArray(yield* ev(a.e, env))); else args.push(yield* ev(a, env)); }
      const kw = [];
      for (const [k, v] of e.kw) kw.push([k, yield* ev(v, env)]);
      curLine = e.line;
      if (f === undefined) throw new PyError("NameError", "unknown function", { line: e.line });
      return yield* callValue(f, args, kw);
    }
    default: throw new PyError("SyntaxError", `unsupported expression ${e.t}`);
  }
}

function compare(op, a, b) {
  switch (op) {
    case "==": return eq(a, b);
    case "!=": return !eq(a, b);
    case "<": case ">": case "<=": case ">=": return cmpVals(a, b, op);
    case "in": case "not in": {
      let r;
      if (typeof b === "string") { if (typeof a !== "string") throw new PyError("TypeError", `'in <string>' requires string as left operand, not ${typeName(a)}`); r = b.includes(a); }
      else if (b instanceof PyDict) r = b.m.has(dictKey(a));
      else r = toArray(b).some((x) => eq(x, a));
      return op === "in" ? r : !r;
    }
    case "is": return a === b || (isNum(a) && isNum(b) && numOf(a) === numOf(b) && typeof a === typeof b);
    case "is not": return !compare("is", a, b);
    default: return false;
  }
}

function formatSpec(v, spec) {
  const m = /^([<>^])?(\d+)?(,)?(?:\.(\d+))?([dfsx%])?$/.exec(spec);
  if (!m) return syncStr(v);
  const [, align, width, comma, prec, kind] = m;
  let s;
  if (kind === "f" || (prec !== undefined && isNum(v))) s = numOf(v).toFixed(prec === undefined ? 6 : Number(prec));
  else if (kind === "d") s = String(Math.trunc(numOf(v)));
  else if (kind === "x") s = Math.trunc(numOf(v)).toString(16);
  else if (kind === "%") s = (numOf(v) * 100).toFixed(prec === undefined ? 6 : Number(prec)) + "%";
  else s = syncStr(v);
  if (comma) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (width) {
    const w = Number(width);
    const a = align || (isNum(v) ? ">" : "<");
    s = a === ">" ? s.padStart(w) : a === "^" ? s.padStart(Math.floor((w + s.length) / 2)).padEnd(w) : s.padEnd(w);
  }
  return s;
}

// ---------------------------------------------------------------- attributes and methods
function getAttr(o, name) {
  if (o instanceof PyInstance) {
    if (o.attrs.has(name)) return o.attrs.get(name);
    const m = findAttr(o.cls, name);
    if (m !== undefined) return m instanceof PyFunc ? new Bound(o, m) : m;
    throw new PyError("AttributeError", `'${o.cls.name}' object has no attribute '${name}'`);
  }
  if (o instanceof Module) {
    if (name in o.attrs) return o.attrs[name];
    throw new PyError("AttributeError", `module '${o.name}' has no attribute '${name}'`);
  }
  if (o && o.excType && name === "args") return Object.assign([...o.args], { tuple: true });
  if (o && o.superOf) {
    const m = findAttr(o.superOf, name);
    if (m !== undefined) return new Bound(o.self, m);
    throw new PyError("AttributeError", `'super' object has no attribute '${name}'`);
  }
  const table = typeof o === "string" ? STR_METHODS : Array.isArray(o) ? LIST_METHODS : o instanceof PyDict ? DICT_METHODS : null;
  if (table && table[name]) return new Native(name, (args, kw) => table[name](o, args, kw));
  throw new PyError("AttributeError", `'${typeName(o)}' object has no attribute '${name}'`);
}

const need = (args, n, who) => { if (args.length < n) throw new PyError("TypeError", `${who}() takes at least ${n} argument${n === 1 ? "" : "s"} (${args.length} given)`); };
const STR_METHODS = {
  upper: (s) => s.toUpperCase(), lower: (s) => s.toLowerCase(),
  title: (s) => s.toLowerCase().replace(/(^|[^\p{L}\p{N}'])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()),
  capitalize: (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(),
  strip: (s, a) => (a.length ? s.replace(new RegExp(`^[${escapeRe(a[0])}]+|[${escapeRe(a[0])}]+$`, "g"), "") : s.trim()),
  lstrip: (s) => s.trimStart(), rstrip: (s) => s.trimEnd(),
  split: (s, a) => (a.length && a[0] !== null ? s.split(a[0]) : s.trim().split(/\s+/).filter(Boolean)),
  join: (s, a) => { need(a, 1, "join"); return toArray(a[0]).map((x) => { if (typeof x !== "string") throw new PyError("TypeError", `sequence item: expected str instance, ${typeName(x)} found`); return x; }).join(s); },
  replace: (s, a) => { need(a, 2, "replace"); return s.split(a[0]).join(a[1]); },
  find: (s, a) => s.indexOf(a[0]),
  index: (s, a) => { const k = s.indexOf(a[0]); if (k < 0) throw new PyError("ValueError", "substring not found"); return k; },
  count: (s, a) => (a[0] === "" ? s.length + 1 : s.split(a[0]).length - 1),
  startswith: (s, a) => s.startsWith(a[0]), endswith: (s, a) => s.endsWith(a[0]),
  isdigit: (s) => s.length > 0 && /^\p{Nd}+$/u.test(s), isalpha: (s) => s.length > 0 && /^\p{L}+$/u.test(s),
  isupper: (s) => s !== s.toLowerCase() && s === s.toUpperCase(), islower: (s) => s !== s.toUpperCase() && s === s.toLowerCase(),
  format: (s, a, kw) => { let i = 0; return s.replace(/\{(\w*)(?::([^}]*))?\}/g, (m, k, spec) => { const v = k === "" ? a[i++] : /^\d+$/.test(k) ? a[Number(k)] : kw.get(k); return spec ? formatSpec(v, spec) : syncStr(v); }); },
};
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const LIST_METHODS = {
  append: (l, a) => { need(a, 1, "append"); if (l.tuple) throw new PyError("AttributeError", "'tuple' object has no attribute 'append'"); l.push(a[0]); return null; },
  extend: (l, a) => { l.push(...toArray(a[0])); return null; },
  insert: (l, a) => { l.splice(Math.max(-l.length, Math.min(l.length, numOf(a[0]))) + (numOf(a[0]) < 0 ? l.length : 0), 0, a[1]); return null; },
  remove: (l, a) => { const k = l.findIndex((x) => eq(x, a[0])); if (k < 0) throw new PyError("ValueError", "list.remove(x): x not in list"); l.splice(k, 1); return null; },
  pop: (l, a) => { if (!l.length) throw new PyError("IndexError", "pop from empty list"); return l.splice(a.length ? normIndex(a[0], l.length, "pop") : l.length - 1, 1)[0]; },
  clear: (l) => { l.length = 0; return null; },
  sort: (l, a, kw) => { sortInPlace(l, kw.get("reverse")); return null; },
  reverse: (l) => { l.reverse(); return null; },
  index: (l, a) => { const k = l.findIndex((x) => eq(x, a[0])); if (k < 0) throw new PyError("ValueError", `${syncRepr(a[0])} is not in list`); return k; },
  count: (l, a) => l.filter((x) => eq(x, a[0])).length,
  copy: (l) => [...l],
};
const DICT_METHODS = {
  keys: (d) => [...d.m.values()].map((e) => e[0]),
  values: (d) => [...d.m.values()].map((e) => e[1]),
  items: (d) => [...d.m.values()].map((e) => Object.assign([e[0], e[1]], { tuple: true })),
  get: (d, a) => { const e = d.m.get(dictKey(a[0])); return e ? e[1] : a.length > 1 ? a[1] : null; },
  update: (d, a) => { for (const [k, [kk, v]] of a[0].m) d.m.set(k, [kk, v]); return null; },
  pop: (d, a) => { const k = dictKey(a[0]); const e = d.m.get(k); if (!e) { if (a.length > 1) return a[1]; throw new PyError("KeyError", syncRepr(a[0])); } d.m.delete(k); return e[1]; },
  clear: (d) => { d.m.clear(); return null; },
  copy: (d) => { const n = new PyDict(); for (const [k, v] of d.m) n.m.set(k, [...v]); return n; },
};
function sortInPlace(l, reverse) {
  l.sort((a, b) => (cmpVals(a, b, "<") ? -1 : cmpVals(b, a, "<") ? 1 : 0));
  if (truthy(reverse ?? false)) l.reverse();
}

// ---------------------------------------------------------------- built-in functions
const excTypes = new Map();
function makeExc() {
  const base = new ExcType("Exception", null);
  excTypes.set("Exception", base);
  for (const n of ["ValueError", "TypeError", "ZeroDivisionError", "IndexError", "KeyError", "NameError", "AttributeError", "RuntimeError", "AssertionError", "ImportError", "RecursionError", "TimeoutError", "StopIteration"]) excTypes.set(n, new ExcType(n, base));
  excTypes.set("ArithmeticError", new ExcType("ArithmeticError", base));
  excTypes.get("ZeroDivisionError").parent = excTypes.get("ArithmeticError");
  excTypes.set("LookupError", new ExcType("LookupError", base));
  excTypes.get("IndexError").parent = excTypes.get("LookupError");
  excTypes.get("KeyError").parent = excTypes.get("LookupError");
}
makeExc();

function toInt(v) {
  if (typeof v === "string") {
    const t = v.trim().replace(/_/g, "");
    if (!/^[+-]?\d+$/.test(t)) throw new PyError("ValueError", `invalid literal for int() with base 10: ${reprStr(v)}`);
    return parseInt(t, 10);
  }
  if (isNum(v)) { const x = numOf(v); if (!Number.isFinite(x)) throw new PyError("OverflowError", "cannot convert float infinity to integer"); return Math.trunc(x); }
  throw new PyError("TypeError", `int() argument must be a string or a number, not '${typeName(v)}'`);
}
function toFloat(v) {
  if (typeof v === "string") {
    const t = v.trim();
    if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t)) throw new PyError("ValueError", `could not convert string to float: ${reprStr(v)}`);
    return mkFloat(Number(t));
  }
  if (isNum(v)) return mkFloat(numOf(v));
  throw new PyError("TypeError", `float() argument must be a string or a number, not '${typeName(v)}'`);
}
function roundHalfEven(x) {
  const r = Math.round(x);
  return Math.abs(x % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r;
}

function makeBuiltins(ctx) {
  const b = new Map();
  const def = (name, fn) => b.set(name, new Native(name, fn));
  def("print", function* (args, kw) {
    const sep = kw.has("sep") && kw.get("sep") !== null ? kw.get("sep") : " ";
    const end = kw.has("end") && kw.get("end") !== null ? kw.get("end") : "\n";
    const parts = [];
    for (const a of args) parts.push(yield* pyStr(a));
    ctx.write(parts.join(sep) + end);
    return null;
  });
  def("input", function* (args) {
    const prompt = args.length ? yield* pyStr(args[0]) : "";
    if (prompt) ctx.write(prompt);
    const answer = yield { input: true, prompt };
    return answer ?? "";
  });
  def("len", (a) => { need(a, 1, "len"); const v = a[0]; if (typeof v === "string" || Array.isArray(v)) return v.length; if (v instanceof PyDict) return v.m.size; if (v instanceof PyRange) return v.length; throw new PyError("TypeError", `object of type '${typeName(v)}' has no len()`); });
  def("range", (a) => {
    need(a, 1, "range");
    for (const x of a) if (!isInt(x)) throw new PyError("TypeError", `'${typeName(x)}' object cannot be interpreted as an integer`);
    const [x, y, z] = a.map(numOf);
    const r = a.length === 1 ? new PyRange(0, x, 1) : new PyRange(x, y, a.length > 2 ? z : 1);
    if (r.step === 0) throw new PyError("ValueError", "range() arg 3 must not be zero");
    return r;
  });
  def("int", (a) => (a.length ? toInt(a[0]) : 0));
  def("float", (a) => (a.length ? toFloat(a[0]) : mkFloat(0)));
  def("str", function* (a) { return a.length ? yield* pyStr(a[0]) : ""; });
  def("bool", (a) => (a.length ? truthy(a[0]) : false));
  def("list", (a) => (a.length ? [...toArray(a[0])] : []));
  def("tuple", (a) => Object.assign(a.length ? [...toArray(a[0])] : [], { tuple: true }));
  def("dict", () => new PyDict());
  def("abs", (a) => { const v = a[0]; if (!isNum(v)) throw new PyError("TypeError", `bad operand type for abs(): '${typeName(v)}'`); return v instanceof PyFloat ? mkFloat(Math.abs(v.v)) : Math.abs(numOf(v)); });
  const pick = (name, better) => def(name, function* (a, kw) {
    const items = a.length === 1 ? toArray(a[0]) : a;
    if (!items.length) throw new PyError("ValueError", `${name}() arg is an empty sequence`);
    const key = kw.get("key");
    let best = items[0];
    let bestKey = key ? yield* callValue(key, [best]) : best;
    for (const x of items.slice(1)) { const k = key ? yield* callValue(key, [x]) : x; if (better(cmpVals(k, bestKey, "<"), cmpVals(k, bestKey, ">"))) { best = x; bestKey = k; } }
    return best;
  });
  pick("max", (lt, gt) => gt); pick("min", (lt) => lt);
  def("sum", (a) => { let t = 0; let f = false; for (const x of toArray(a[0])) { if (!isNum(x)) throw new PyError("TypeError", `unsupported operand type(s) for +: 'int' and '${typeName(x)}'`); if (x instanceof PyFloat) f = true; t += numOf(x); } if (a.length > 1) { t += numOf(a[1]); } return f ? mkFloat(t) : t; });
  def("round", (a) => {
    const x = numOf(a[0]);
    if (a.length < 2 || a[1] === null) return roundHalfEven(x);
    const m = 10 ** numOf(a[1]);
    const r = roundHalfEven(x * m) / m;
    return a[0] instanceof PyFloat ? mkFloat(r) : r;
  });
  def("sorted", function* (a, kw) {
    const items = [...toArray(a[0])];
    const key = kw.get("key");
    if (key) {
      const keyed = [];
      for (const x of items) keyed.push([yield* callValue(key, [x]), x]);
      keyed.sort((p, q) => (cmpVals(p[0], q[0], "<") ? -1 : cmpVals(q[0], p[0], "<") ? 1 : 0));
      const r = keyed.map((p) => p[1]);
      return truthy(kw.get("reverse") ?? false) ? r.reverse() : r;
    }
    sortInPlace(items, kw.get("reverse"));
    return items;
  });
  def("reversed", (a) => [...toArray(a[0])].reverse());
  def("enumerate", (a, kw) => { const start = kw.has("start") ? numOf(kw.get("start")) : a.length > 1 ? numOf(a[1]) : 0; return toArray(a[0]).map((x, i) => Object.assign([i + start, x], { tuple: true })); });
  def("zip", (a) => { const lists = a.map(toArray); const n = Math.min(...lists.map((l) => l.length)); return Array.from({ length: n }, (_, i) => Object.assign(lists.map((l) => l[i]), { tuple: true })); });
  def("map", function* (a) { const r = []; for (const x of toArray(a[1])) r.push(yield* callValue(a[0], [x])); return r; });
  def("filter", function* (a) { const r = []; for (const x of toArray(a[1])) if (truthy(a[0] === null ? x : yield* callValue(a[0], [x]))) r.push(x); return r; });
  def("any", (a) => toArray(a[0]).some(truthy));
  def("all", (a) => toArray(a[0]).every(truthy));
  def("chr", (a) => String.fromCodePoint(numOf(a[0])));
  def("ord", (a) => { if (typeof a[0] !== "string" || [...a[0]].length !== 1) throw new PyError("TypeError", "ord() expected a character"); return a[0].codePointAt(0); });
  def("pow", (a) => binop("**", a[0], a[1]));
  def("type", (a) => new Native(typeName(a[0]), () => null));
  def("isinstance", (a) => { const t = a[1]; const name = t instanceof Native ? t.name : t instanceof PyClass ? t.name : ""; const mine = typeName(a[0]); if (a[0] instanceof PyInstance && t instanceof PyClass) { for (let c = a[0].cls; c; c = c.base) if (c === t) return true; return false; } return mine === name || (name === "float" && isInt(a[0]) && false); });
  def("super", function* () { throw new PyError("RuntimeError", "super() needs a class method"); });
  for (const [name, t] of excTypes) b.set(name, t);
  return b;
}

// ---------------------------------------------------------------- modules and the pen
function getModule(name) {
  const ctx = CTX;
  const mods = {
    math: { sqrt: new Native("sqrt", (a) => { if (numOf(a[0]) < 0) throw new PyError("ValueError", "math domain error"); return mkFloat(Math.sqrt(numOf(a[0]))); }), pi: mkFloat(Math.PI), e: mkFloat(Math.E),
      floor: new Native("floor", (a) => Math.floor(numOf(a[0]))), ceil: new Native("ceil", (a) => Math.ceil(numOf(a[0]))), sin: new Native("sin", (a) => mkFloat(Math.sin(numOf(a[0])))), cos: new Native("cos", (a) => mkFloat(Math.cos(numOf(a[0])))), pow: new Native("pow", (a) => mkFloat(numOf(a[0]) ** numOf(a[1]))) },
    random: { randint: new Native("randint", (a) => numOf(a[0]) + Math.floor(ctx.random() * (numOf(a[1]) - numOf(a[0]) + 1))), random: new Native("random", () => mkFloat(ctx.random())),
      choice: new Native("choice", (a) => { const l = toArray(a[0]); if (!l.length) throw new PyError("IndexError", "Cannot choose from an empty sequence"); return l[Math.floor(ctx.random() * l.length)]; }),
      shuffle: new Native("shuffle", (a) => { const l = a[0]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(ctx.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return null; }) },
    time: { sleep: new Native("sleep", function* () { yield { tick: true }; return null; }), time: new Native("time", () => mkFloat(Date.now() / 1000)) },
  };
  if (!mods[name]) throw new PyError("ImportError", `No module named '${name}'`);
  return new Module(name, mods[name]);
}

function addPen(b, ctx) {
  const pen = { x: 0, y: 0, a: 90, down: true, c: "", w: 4 };
  let strokes = 0;
  const num = (v, who) => {
    if (!isNum(v) || typeof v === "boolean") throw new PyError("TypeError", `'${who}' needs a number, not ${typeName(v)}`);
    const x = numOf(v);
    if (Math.abs(x) > 100000) throw new PyError("ValueError", `'${who}' needs a smaller number`);
    return x;
  };
  const r2 = (x) => Math.round(x * 100) / 100;
  const emit = (cmd) => { if (++strokes > 3000) throw new PyError("RuntimeError", "The picture has too many strokes"); ctx.draw(cmd); };
  const moveTo = (x, y, draw) => {
    x = Math.max(-1e5, Math.min(1e5, x)); y = Math.max(-1e5, Math.min(1e5, y));
    if (draw) emit({ op: "line", x1: r2(pen.x), y1: r2(pen.y), x2: r2(x), y2: r2(y), a: r2(pen.a), c: pen.c, w: pen.w });
    else emit({ op: "move", x: r2(x), y: r2(y), a: r2(pen.a) });
    pen.x = x; pen.y = y;
  };
  const travel = (d) => { const t = (pen.a * Math.PI) / 180; moveTo(pen.x + d * Math.cos(t), pen.y + d * Math.sin(t), pen.down); };
  const turn = (d) => { pen.a = (((pen.a + d) % 360) + 360) % 360; emit({ op: "turn", a: r2(pen.a) }); };
  const def = (name, fn) => b.set(name, new Native(name, fn));
  def("forward", (a) => { travel(a.length ? num(a[0], "forward") : 50); return null; });
  def("backward", (a) => { travel(-(a.length ? num(a[0], "backward") : 50)); return null; });
  def("turn_right", (a) => { turn(-(a.length ? num(a[0], "turn_right") : 90)); return null; });
  def("turn_left", (a) => { turn(a.length ? num(a[0], "turn_left") : 90); return null; });
  def("pen_color", (a) => { if (typeof a[0] !== "string") throw new PyError("TypeError", "'pen_color' needs a colour name in quotes, like \"red\""); pen.c = a[0].trim().slice(0, 32); return null; });
  def("pen_width", (a) => { pen.w = Math.max(1, Math.min(40, num(a[0], "pen_width"))); return null; });
  def("pen_up", () => { pen.down = false; return null; });
  def("pen_down", () => { pen.down = true; return null; });
  def("circle", (a) => { emit({ op: "circle", x: r2(pen.x), y: r2(pen.y), r: r2(Math.abs(a.length ? num(a[0], "circle") : 40)), c: pen.c, w: pen.w }); return null; });
  def("dot", (a) => { emit({ op: "dot", x: r2(pen.x), y: r2(pen.y), r: r2(Math.abs(a.length ? num(a[0], "dot") : 14) / 2), c: pen.c }); return null; });
  def("jump_to", (a) => { moveTo(num(a[0], "jump_to"), num(a[1], "jump_to"), false); return null; });
  def("go_home", () => { pen.a = 90; moveTo(0, 0, false); return null; });
  // Robot Beach arrows: one square that way on the screen, however Pip was facing.
  for (const [name, angle] of [["up", 90], ["left", 180], ["down", 270], ["right", 0]]) {
    def(name, () => { pen.a = angle; travel(50); return null; });
  }
}

// ---------------------------------------------------------------- running a program
const tickWait = () => new Promise((r) => setTimeout(r, 0));

export async function runProgram(source, opts = {}) {
  const started = Date.now();
  let tree;
  try { tree = parse(source); } catch (err) {
    if (err instanceof PySyntaxError) return { status: "error", error: errorInfo(err), steps: 0 };
    throw err;
  }
  let written = 0;
  const ctx = {
    steps: 0, depth: 0, maxSteps: opts.maxSteps ?? 1_500_000, random: opts.random || Math.random,
    write: (text) => { written += text.length; if (written > 200000) throw new PyError("OutputLimit", "Too much output"); opts.onOutput?.(text); },
    draw: (cmd) => opts.onDraw?.(cmd),
    onStep: opts.onStep,
  };
  ctx.builtins = makeBuiltins(ctx);
  addPen(ctx.builtins, ctx);
  // The screen running the program may add its own words (jump, clap, …) or replace some.
  for (const [name, fn] of Object.entries(opts.builtins || {})) ctx.builtins.set(name, new Native(name, fn));
  ctx.globalEnv = new Env();
  CTX = ctx;
  curLine = 0;
  const gen = execBlock(tree.body, ctx.globalEnv);
  let status = "ok", error = null;
  try {
    let r = gen.next();
    while (!r.done) {
      CTX = ctx;
      const y = r.value;
      if (opts.shouldStop?.()) { status = "stopped"; break; }
      if (y && y.input) {
        const answer = await (opts.onInput ? opts.onInput(y.prompt) : Promise.resolve(""));
        if (opts.shouldStop?.() || answer === null) { status = "stopped"; break; }
        CTX = ctx;
        r = gen.next(answer);
      } else {
        await tickWait();
        CTX = ctx;
        r = gen.next();
      }
    }
  } catch (err) {
    if (err instanceof PyError) {
      status = err.type === "TimeoutError" ? "timeout" : err.type === "OutputLimit" ? "output_limit" : "error";
      error = errorInfo(err);
    } else if (err instanceof RangeError) {
      status = "error";
      error = { type: "RecursionError", message: "maximum recursion depth exceeded", line: curLine, name: null };
    } else throw err;
  }
  opts.onStep?.(0, ctx.globalEnv.vars); // what the last line changed
  return { status, error, steps: ctx.steps, ms: Date.now() - started };
}

function errorInfo(err) {
  return { type: err.type, message: err.message, line: err.line || 0, name: err.name_ || null, hint: err.hint || "" };
}

/** Run with canned answers and collect everything (used to check lesson answers). */
export async function runWithAnswers(source, answers = [], opts = {}) {
  const out = [];
  const strokes = [];
  const queue = [...answers];
  let asked = 0;
  const result = await runProgram(source, {
    maxSteps: opts.maxSteps ?? 400000,
    onOutput: (t) => out.push(t),
    onDraw: (c) => strokes.push(c),
    onInput: async () => { asked += 1; return queue.length ? queue.shift() : null; },
    random: opts.random,
  });
  return { ...result, output: out.join(""), strokes, asked };
}
