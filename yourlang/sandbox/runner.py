"""Runs one user program inside the sandbox child process.

This file is executed as a script in a separate, isolated Python process
(`python -I -S -B`). It must stay self-contained: standard library only.

Protocol (one JSON object per line):
  parent -> child  first line:  {"code": ..., "modules": [...], "trace": bool}
                   later lines: raw text answers for input()
  child -> parent  {"t": "ready"}, {"t": "out"|"err", "d": text}, {"t": "input"},
                   {"t": "draw", ...} (pen strokes), {"t": "step", ...} and
                   {"t": "step_limit"} (only when tracing),
                   {"t": "error", ...}, {"t": "done"}

Layers of protection, from the outside in:
  1. the parent puts this process in a Windows Job (memory/CPU caps, no child
     processes) or applies POSIX rlimits, and enforces wall-clock time;
  2. on Windows the process drops itself to Low integrity, so the OS refuses
     writes to the user's files;
  3. an audit hook (cannot be removed once installed) denies writing files,
     starting programs, networking, ctypes and tampering with the hook;
  4. user code gets a reduced set of builtins and an import allow-list.
"""

import builtins
import io
import json
import math
import os
import reprlib
import sys

FILENAME = "<yourlang>"
MAX_STROKES = 3000
MAX_STEPS = 400


def _lower_integrity() -> bool:
    """Windows: drop this process to Low integrity (OS-enforced no-write-up)."""
    if os.name != "nt":
        return False
    try:
        import ctypes
        from ctypes import wintypes

        advapi = ctypes.WinDLL("advapi32", use_last_error=True)
        kernel = ctypes.WinDLL("kernel32", use_last_error=True)

        class SID_AND_ATTRIBUTES(ctypes.Structure):
            _fields_ = [("Sid", ctypes.c_void_p), ("Attributes", wintypes.DWORD)]

        class TOKEN_MANDATORY_LABEL(ctypes.Structure):
            _fields_ = [("Label", SID_AND_ATTRIBUTES)]

        advapi.ConvertStringSidToSidW.argtypes = [wintypes.LPCWSTR, ctypes.POINTER(ctypes.c_void_p)]
        advapi.ConvertStringSidToSidW.restype = wintypes.BOOL
        advapi.OpenProcessToken.argtypes = [wintypes.HANDLE, wintypes.DWORD,
                                            ctypes.POINTER(wintypes.HANDLE)]
        advapi.OpenProcessToken.restype = wintypes.BOOL
        advapi.GetLengthSid.argtypes = [ctypes.c_void_p]
        advapi.GetLengthSid.restype = wintypes.DWORD
        advapi.SetTokenInformation.argtypes = [wintypes.HANDLE, ctypes.c_int,
                                               ctypes.c_void_p, wintypes.DWORD]
        advapi.SetTokenInformation.restype = wintypes.BOOL
        kernel.GetCurrentProcess.restype = wintypes.HANDLE
        kernel.CloseHandle.argtypes = [wintypes.HANDLE]

        sid = ctypes.c_void_p()
        if not advapi.ConvertStringSidToSidW("S-1-16-4096", ctypes.byref(sid)):
            return False
        token = wintypes.HANDLE()
        # TOKEN_ADJUST_DEFAULT | TOKEN_QUERY
        if not advapi.OpenProcessToken(kernel.GetCurrentProcess(), 0x0080 | 0x0008,
                                       ctypes.byref(token)):
            return False
        label = TOKEN_MANDATORY_LABEL()
        label.Label.Sid = sid
        label.Label.Attributes = 0x20  # SE_GROUP_INTEGRITY
        size = ctypes.sizeof(label) + advapi.GetLengthSid(sid)
        ok = advapi.SetTokenInformation(token, 25, ctypes.byref(label), size)  # TokenIntegrityLevel
        kernel.CloseHandle(token)
        return bool(ok)
    except Exception:
        return False
    finally:
        for name in [m for m in sys.modules if m == "ctypes" or m.startswith(("ctypes.", "_ctypes"))]:
            sys.modules.pop(name, None)


_DENY_EVENTS = frozenset((
    "os.system", "os.startfile", "os.startfile/2", "os.remove", "os.rename", "os.rmdir",
    "os.mkdir", "os.chmod", "os.chown", "os.kill", "os.killpg", "os.putenv", "os.unsetenv",
    "os.symlink", "os.link", "os.truncate", "os.utime", "os.chdir", "os.fork", "os.forkpty",
    "os.exec", "os.posix_spawn", "os.spawn", "os.add_dll_directory", "os.chflags",
    "os.lockf", "os.setxattr", "os.removexattr", "os.mkfifo", "os.mknod",
    "gc.get_objects", "gc.get_referrers", "gc.get_referents",
    "code.__new__", "function.__new__",
    "_thread.start_new_thread", "sys.setprofile", "sys.settrace", "cpython.run_command",
    "cpython.run_file", "cpython.run_interactivehook", "cpython.run_module",
    "sqlite3.connect", "pty.spawn", "fcntl.fcntl", "fcntl.ioctl", "fcntl.flock",
    "setopencodehook", "sys.addaudithook",
    "pickle.find_class", "builtins.breakpoint", "pdb.Pdb", "syslog.syslog",
))
_DENY_PREFIXES = (
    "subprocess.", "socket.", "ctypes.", "winreg.", "shutil.", "_winapi.", "msvcrt.",
    "mmap.", "webbrowser.", "urllib.", "http.", "ftplib.", "smtplib.", "poplib.",
    "imaplib.", "nntplib.", "telnetlib.", "tempfile.", "signal.", "resource.",
    "ensurepip.", "glob.",
)
_DENY_IMPORTS = frozenset((
    "ctypes", "_ctypes", "subprocess", "socket", "_socket", "multiprocessing",
    "_multiprocessing", "winreg", "msvcrt", "mmap", "sqlite3", "_sqlite3", "asyncio",
    "_asyncio", "ssl", "_ssl", "select", "selectors", "_overlapped", "webbrowser", "http",
    "urllib", "ftplib", "smtplib", "poplib", "imaplib", "xmlrpc", "socketserver",
    "pip", "ensurepip", "venv", "idlelib", "tkinter", "_tkinter", "turtle", "pty", "pdb",
    "code", "codeop", "runpy", "concurrent", "shutil", "tempfile", "zipimport",
))
_WRITE_FLAGS = (os.O_WRONLY | os.O_RDWR | os.O_APPEND | os.O_CREAT | os.O_TRUNC
                | getattr(os, "O_TEMPORARY", 0))


def _read_roots() -> tuple:
    roots = set()
    for base in (sys.base_prefix, sys.prefix, sys.base_exec_prefix,
                 os.path.dirname(os.path.dirname(os.__file__))):
        if base:
            roots.add(os.path.normcase(os.path.realpath(base)) + os.sep)
    return tuple(roots)


def _make_hook():
    # Everything the hook needs is bound as a default argument so user code
    # cannot swap it out through module globals; changing a function's defaults
    # or code is itself an audited (and denied) event.
    holder = []

    def hook(event, args, _deny=_DENY_EVENTS, _prefixes=_DENY_PREFIXES,
             _imports=_DENY_IMPORTS, _flags=_WRITE_FLAGS, _roots=_read_roots(),
             _type=type, _str=str, _int=int, _bytes=bytes, _none=type(None),
             _abspath=os.path.abspath, _normcase=os.path.normcase, _fsdecode=os.fsdecode,
             _me=holder):
        if event == "open":
            path, mode, flags = args[0], args[1], args[2]
            mode_type = _type(mode)
            if mode_type is _str:
                if "w" in mode or "a" in mode or "x" in mode or "+" in mode:
                    raise PermissionError("Programs here cannot write files")
            elif mode_type is not _none:
                raise PermissionError("Programs here cannot open files that way")
            if _type(flags) is _int and flags & _flags:
                raise PermissionError("Programs here cannot write files")
            path_type = _type(path)
            if path_type is _int:
                return
            if path_type is not _str and path_type is not _bytes:
                raise PermissionError("Programs here cannot open files")
            full = _normcase(_abspath(_fsdecode(path)))
            if not full.startswith(_roots):
                raise PermissionError("Programs here cannot open files")
            return
        if event == "import":
            name = args[0]
            if _type(name) is not _str:
                raise ImportError("That toolbox is not available here")
            root = name.partition(".")[0]
            if root in _imports:
                raise ImportError("The toolbox '" + root + "' is not available here")
            return
        if event in _deny or event.startswith(_prefixes):
            raise PermissionError("That is not allowed here (" + event + ")")
        if event.startswith("object.__") and args[0] is _me[0]:
            raise PermissionError("That is not allowed here")

    holder.append(hook)  # lets the hook refuse changes to itself
    return hook


def _drawing_tools(send) -> dict:
    """A tiny turtle: the child works out positions, the page only paints them."""
    pen = {"x": 0.0, "y": 0.0, "a": 90.0, "down": True, "c": "", "w": 4.0}
    strokes = [0]

    def number(value, who):
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            raise TypeError("'" + who + "' needs a number, not " + type(value).__name__)
        if not -100000 <= value <= 100000:
            raise ValueError("'" + who + "' needs a smaller number")
        return float(value)

    def emit(op, **data):
        strokes[0] += 1
        if strokes[0] > MAX_STROKES:
            raise RuntimeError("The picture has too many strokes")
        data.update(t="draw", op=op)
        send(data)

    def move_to(x, y, draw):
        x = max(-100000.0, min(100000.0, x))
        y = max(-100000.0, min(100000.0, y))
        if draw:
            emit("line", x1=round(pen["x"], 2), y1=round(pen["y"], 2), x2=round(x, 2),
                 y2=round(y, 2), a=round(pen["a"], 2), c=pen["c"], w=pen["w"])
        else:
            emit("move", x=round(x, 2), y=round(y, 2), a=round(pen["a"], 2))
        pen["x"], pen["y"] = x, y

    def travel(distance):
        angle = math.radians(pen["a"])
        move_to(pen["x"] + distance * math.cos(angle), pen["y"] + distance * math.sin(angle),
                pen["down"])

    def turn(angle):
        pen["a"] = (pen["a"] + angle) % 360
        emit("turn", a=round(pen["a"], 2))

    def forward(distance=50):
        travel(number(distance, "forward"))

    def backward(distance=50):
        travel(-number(distance, "backward"))

    def turn_right(angle=90):
        turn(-number(angle, "turn_right"))

    def turn_left(angle=90):
        turn(number(angle, "turn_left"))

    def pen_color(name):
        if not isinstance(name, str):
            raise TypeError("'pen_color' needs a colour name in quotes, like \"red\"")
        pen["c"] = name.strip()[:32]

    def pen_width(size):
        pen["w"] = max(1.0, min(40.0, number(size, "pen_width")))

    def pen_up():
        pen["down"] = False

    def pen_down():
        pen["down"] = True

    def circle(radius=40):
        radius = abs(number(radius, "circle"))
        emit("circle", x=round(pen["x"], 2), y=round(pen["y"], 2), r=round(radius, 2),
             c=pen["c"], w=pen["w"])

    def dot(size=14):
        size = abs(number(size, "dot"))
        emit("dot", x=round(pen["x"], 2), y=round(pen["y"], 2), r=round(size / 2, 2), c=pen["c"])

    def jump_to(x, y):
        move_to(number(x, "jump_to"), number(y, "jump_to"), False)

    def go_home():
        pen["a"] = 90.0
        move_to(0.0, 0.0, False)

    tools = (forward, backward, turn_right, turn_left, pen_color, pen_width, pen_up,
             pen_down, circle, dot, jump_to, go_home)
    for tool in tools:
        tool.__qualname__ = tool.__name__  # so Python's messages stay readable
    return {tool.__name__: tool for tool in tools}


def _make_tracer(send):
    """Report each line of the user's program (and its variables) before it runs."""
    brief = reprlib.Repr()
    brief.maxstring = brief.maxother = 48
    brief.maxlist = brief.maxtuple = brief.maxset = brief.maxdict = 8
    hidden = (type(sys), type(_make_tracer), type(len), type)
    count = [0]

    def describe(value):
        try:
            if type(value).__repr__ is object.__repr__:
                return type(value).__name__ + " object"
            return brief.repr(value)[:90]
        except BaseException:  # noqa: BLE001 - a user's __repr__ may do anything
            return "?"

    def snapshot(frame):
        found = []
        for name, value in list(frame.f_locals.items()):
            if name.startswith(("__", ".")) or isinstance(value, hidden):
                continue
            found.append([name[:40], describe(value)])
            if len(found) >= 24:
                break
        return found

    def local(frame, event, arg):
        try:
            name = frame.f_code.co_name
            if event == "line" or (event == "return" and name == "<module>"):
                count[0] += 1
                if count[0] <= MAX_STEPS:
                    send({"t": "step", "line": frame.f_lineno if event == "line" else None,
                          "func": "" if name == "<module>" else name, "vars": snapshot(frame)})
                elif count[0] == MAX_STEPS + 1:
                    send({"t": "step_limit"})
        except BaseException:  # noqa: BLE001 - never let tracing break the program
            pass
        return local

    def start(frame, event, arg):
        code = frame.f_code
        if code.co_filename != FILENAME or (code.co_name[:1] == "<" and code.co_name != "<module>"):
            return None
        return local

    return start


def main() -> None:
    raw_in = sys.stdin.buffer
    raw_out = sys.stdout.buffer
    config = json.loads(raw_in.readline().decode("utf-8"))
    code = config["code"]
    allowed_modules = frozenset(config.get("modules", ()))

    def send(obj):
        raw_out.write(json.dumps(obj).encode("ascii") + b"\n")
        raw_out.flush()

    class Stream(io.TextIOBase):
        encoding = "utf-8"

        def __init__(self, kind):
            self._kind = kind

        def writable(self):
            return True

        def write(self, text):
            if not isinstance(text, str):
                raise TypeError("write() argument must be str, not " + type(text).__name__)
            if text:
                send({"t": self._kind, "d": text})
            return len(text)

        def flush(self):
            pass

    def read_line():
        send({"t": "input"})
        line = raw_in.readline()
        if not line:
            raise EOFError("No answer was given")
        return line.decode("utf-8", "replace").rstrip("\r\n")

    class Stdin(io.TextIOBase):
        encoding = "utf-8"

        def readable(self):
            return True

        def readline(self, size=-1):
            return read_line() + "\n"

    def safe_input(prompt=""):
        if prompt != "":
            sys.stdout.write(str(prompt))
        return read_line()

    real_import = builtins.__import__

    def guarded_import(name, globals=None, locals=None, fromlist=(), level=0):
        root = name.partition(".")[0] if isinstance(name, str) else ""
        if level != 0 or root not in allowed_modules:
            raise ImportError("The toolbox '" + str(name) + "' is not available here")
        return real_import(name, globals, locals, fromlist, level)

    real_getattr, real_setattr, real_delattr, real_hasattr = getattr, setattr, delattr, hasattr

    def _check_attr(name):
        if isinstance(name, str) and name.startswith("__") and name not in (
                "__init__", "__str__", "__repr__", "__len__", "__name__", "__doc__"):
            raise AttributeError("'" + name + "' can't be used here")

    def safe_getattr(obj, name, *default):
        _check_attr(name)
        return real_getattr(obj, name, *default)

    def safe_setattr(obj, name, value):
        _check_attr(name)
        return real_setattr(obj, name, value)

    def safe_delattr(obj, name):
        _check_attr(name)
        return real_delattr(obj, name)

    def safe_hasattr(obj, name):
        _check_attr(name)
        return real_hasattr(obj, name)

    safe_builtins = dict(vars(builtins))
    for name in ("open", "exec", "eval", "compile", "breakpoint", "exit", "quit", "help",
                 "copyright", "credits", "license", "memoryview", "__loader__", "__spec__"):
        safe_builtins.pop(name, None)
    safe_builtins.update({
        "input": safe_input, "__import__": guarded_import, "getattr": safe_getattr,
        "setattr": safe_setattr, "delattr": safe_delattr, "hasattr": safe_hasattr,
    })
    safe_builtins.update(_drawing_tools(send))

    low = _lower_integrity()
    sys.stdout = Stream("out")
    sys.stderr = Stream("err")
    sys.stdin = Stdin()
    if config.get("trace"):
        # Installed by us before the audit hook, which then forbids changing it.
        sys.settrace(_make_tracer(send))
    sys.addaudithook(_make_hook())
    send({"t": "ready", "low_integrity": low})

    scope = {"__name__": "__main__", "__builtins__": safe_builtins}
    try:
        exec(compile(code, FILENAME, "exec"), scope)
    except SystemExit:
        pass
    except BaseException as exc:  # noqa: BLE001 - report everything to the parent
        report = {"t": "error", "etype": type(exc).__name__, "msg": "", "line": None,
                  "col": None, "stack": []}
        try:
            report["msg"] = str(exc)[:2000]
            if isinstance(exc, SyntaxError) and exc.filename == FILENAME:
                report["msg"] = exc.msg
                report["line"] = exc.lineno
                report["col"] = max(0, (exc.offset or 1) - 1)
            else:
                tb = exc.__traceback__
                while tb is not None:
                    if tb.tb_frame.f_code.co_filename == FILENAME:
                        frame = {"line": tb.tb_lineno, "func": tb.tb_frame.f_code.co_name}
                        if not report["stack"] or report["stack"][-1] != frame:
                            report["stack"].append(frame)
                    tb = tb.tb_next
                if len(report["stack"]) > 12:
                    report["stack"] = report["stack"][:2] + report["stack"][-10:]
                if report["stack"]:
                    report["line"] = report["stack"][-1]["line"]
        except BaseException:  # noqa: BLE001
            pass
        send(report)
        return
    send({"t": "done"})


if __name__ == "__main__":
    main()
