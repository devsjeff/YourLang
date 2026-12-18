"""Parent side of the sandbox: starts runs, enforces limits, collects events."""

from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import threading
import time
import uuid
from dataclasses import dataclass

RUNNER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "runner.py")

ALLOWED_MODULES = (
    "math", "random", "time", "datetime", "string", "itertools", "functools",
    "collections", "json", "re", "statistics", "fractions", "decimal", "copy", "enum",
    "dataclasses", "typing", "textwrap", "heapq", "bisect", "operator", "calendar",
    "cmath", "abc", "unicodedata",
)


@dataclass
class Limits:
    run_seconds: float = 15.0        # time spent running (waiting for input doesn't count)
    total_seconds: float = 900.0     # hard cap including time waiting for input
    cpu_seconds: int = 20
    memory_mb: int = 256
    output_chars: int = 200_000
    input_chars: int = 10_000
    max_concurrent: int = 4


MAX_STROKE_EVENTS = 3000
MAX_STEP_EVENTS = 400
_STROKES = {"line": ("x1", "y1", "x2", "y2", "a", "w"), "move": ("x", "y", "a"),
            "turn": ("a",), "circle": ("x", "y", "r", "w"), "dot": ("x", "y", "r")}


def _clean_stroke(msg: dict) -> dict | None:
    """The child is untrusted: pass on only well-formed pen strokes."""
    op = msg.get("op")
    fields = _STROKES.get(op) if isinstance(op, str) else None
    if fields is None:
        return None
    out = {"op": op}
    for key in fields:
        value = msg.get(key)
        if not isinstance(value, (int, float)) or not -1e6 <= value <= 1e6:
            return None
        out[key] = value
    if "c" in msg:
        out["c"] = str(msg["c"])[:32]
    return out


# ---------------------------------------------------------------------------
# OS-level containment
# ---------------------------------------------------------------------------

def _windows_job(limits: Limits):
    """Create a Job object: memory + CPU caps, no child processes, die with us."""
    import ctypes
    from ctypes import wintypes

    k32 = ctypes.WinDLL("kernel32", use_last_error=True)

    class BASIC(ctypes.Structure):
        _fields_ = [("PerProcessUserTimeLimit", ctypes.c_int64),
                    ("PerJobUserTimeLimit", ctypes.c_int64),
                    ("LimitFlags", wintypes.DWORD),
                    ("MinimumWorkingSetSize", ctypes.c_size_t),
                    ("MaximumWorkingSetSize", ctypes.c_size_t),
                    ("ActiveProcessLimit", wintypes.DWORD),
                    ("Affinity", ctypes.c_size_t),
                    ("PriorityClass", wintypes.DWORD),
                    ("SchedulingClass", wintypes.DWORD)]

    class IO_COUNTERS(ctypes.Structure):
        _fields_ = [(n, ctypes.c_uint64) for n in (
            "ReadOperationCount", "WriteOperationCount", "OtherOperationCount",
            "ReadTransferCount", "WriteTransferCount", "OtherTransferCount")]

    class EXTENDED(ctypes.Structure):
        _fields_ = [("BasicLimitInformation", BASIC), ("IoInfo", IO_COUNTERS),
                    ("ProcessMemoryLimit", ctypes.c_size_t),
                    ("JobMemoryLimit", ctypes.c_size_t),
                    ("PeakProcessMemoryUsed", ctypes.c_size_t),
                    ("PeakJobMemoryUsed", ctypes.c_size_t)]

    class UI(ctypes.Structure):
        _fields_ = [("UIRestrictionsClass", wintypes.DWORD)]

    k32.CreateJobObjectW.argtypes = [ctypes.c_void_p, wintypes.LPCWSTR]
    k32.CreateJobObjectW.restype = wintypes.HANDLE
    k32.SetInformationJobObject.argtypes = [wintypes.HANDLE, ctypes.c_int,
                                            ctypes.c_void_p, wintypes.DWORD]
    k32.SetInformationJobObject.restype = wintypes.BOOL
    k32.AssignProcessToJobObject.argtypes = [wintypes.HANDLE, wintypes.HANDLE]
    k32.AssignProcessToJobObject.restype = wintypes.BOOL
    k32.CloseHandle.argtypes = [wintypes.HANDLE]

    job = k32.CreateJobObjectW(None, None)
    if not job:
        raise OSError(ctypes.get_last_error(), "CreateJobObject failed")
    info = EXTENDED()
    # KILL_ON_JOB_CLOSE | DIE_ON_UNHANDLED_EXCEPTION | PROCESS_MEMORY | ACTIVE_PROCESS | PROCESS_TIME
    info.BasicLimitInformation.LimitFlags = 0x2000 | 0x400 | 0x100 | 0x8 | 0x2
    info.BasicLimitInformation.ActiveProcessLimit = 1
    info.BasicLimitInformation.PerProcessUserTimeLimit = limits.cpu_seconds * 10_000_000
    info.ProcessMemoryLimit = limits.memory_mb * 1024 * 1024
    if not k32.SetInformationJobObject(job, 9, ctypes.byref(info), ctypes.sizeof(info)):
        err = ctypes.get_last_error()
        k32.CloseHandle(job)
        raise OSError(err, "SetInformationJobObject failed")
    ui = UI(0xFF)  # no clipboard, no desktop switching, no system settings…
    k32.SetInformationJobObject(job, 4, ctypes.byref(ui), ctypes.sizeof(ui))

    def assign(proc):
        if not k32.AssignProcessToJobObject(job, wintypes.HANDLE(int(proc._handle))):
            raise OSError(ctypes.get_last_error(), "AssignProcessToJobObject failed")

    def close():
        k32.CloseHandle(job)

    return assign, close


def _posix_preexec(limits: Limits):
    def apply():  # pragma: no cover - runs in the child on POSIX only
        import resource
        mem = limits.memory_mb * 1024 * 1024
        for name, value in (("RLIMIT_AS", mem), ("RLIMIT_CPU", limits.cpu_seconds),
                            ("RLIMIT_FSIZE", 0), ("RLIMIT_NPROC", 0), ("RLIMIT_CORE", 0)):
            res = getattr(resource, name, None)
            if res is not None:
                try:
                    resource.setrlimit(res, (value, value))
                except (ValueError, OSError):
                    pass
        os.setsid()
    return apply


def _python_executable() -> str:
    # A venv's python.exe is a launcher that starts the real interpreter as a
    # child process, which the Job's "one process" rule would forbid.
    return getattr(sys, "_base_executable", None) or sys.executable


# ---------------------------------------------------------------------------
# a single run
# ---------------------------------------------------------------------------

class Run:
    """One execution. Events accumulate in ``events``; wait on ``cond`` for more."""

    def __init__(self, python: str, limits: Limits, map_error=None, *,
                 trace: bool = False, map_line=None):
        self.id = uuid.uuid4().hex
        self.limits = limits
        self.map_error = map_error or (lambda raw: raw)
        self.map_line = map_line or (lambda line: line)
        self.trace = trace
        self._strokes = 0
        self._steps = 0
        self.events: list[dict] = []
        self.cond = threading.Condition()
        self.finished = False
        self.status = None
        self.low_integrity = False
        self.contained = False
        self.finished_at = None
        self._python = python
        self._proc = None
        self._close_job = None
        self._workdir = None
        self._started = time.monotonic()
        self._waiting_since = None
        self._waited = 0.0
        self._out_chars = 0
        self._verdict = None      # status decided by the parent (timeout, stopped…)
        self._reported = False    # child sent "done" or "error"

    # -- lifecycle -------------------------------------------------------
    def start(self) -> None:
        self._workdir = tempfile.mkdtemp(prefix="yourlang-run-")
        env = {"PYTHONIOENCODING": "utf-8"}
        for key in ("SYSTEMROOT", "SystemRoot", "WINDIR"):
            if key in os.environ:
                env[key] = os.environ[key]
        kwargs = {}
        assign = None
        if os.name == "nt":
            kwargs["creationflags"] = subprocess.CREATE_NO_WINDOW
            try:
                assign, self._close_job = _windows_job(self.limits)
            except OSError:
                assign = None
        else:  # pragma: no cover
            kwargs["preexec_fn"] = _posix_preexec(self.limits)
            self.contained = True
        self._proc = subprocess.Popen(
            [_python_executable(), "-I", "-S", "-B", "-u", "-X", "utf8", RUNNER],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
            cwd=self._workdir, env=env, **kwargs)
        if assign is not None:
            try:
                assign(self._proc)
                self.contained = True
            except OSError:
                self.contained = False
        # The child waits for this line, so the Job is in place before user code runs.
        config = {"code": self._python, "modules": ALLOWED_MODULES, "trace": self.trace}
        try:
            self._proc.stdin.write(json.dumps(config).encode("utf-8") + b"\n")
            self._proc.stdin.flush()
        except OSError:
            pass
        threading.Thread(target=self._read_loop, daemon=True).start()
        threading.Thread(target=self._watchdog, daemon=True).start()

    def _emit(self, event: dict) -> None:
        with self.cond:
            self.events.append(event)
            self.cond.notify_all()

    def _emit_step(self, msg: dict) -> None:
        try:
            line = msg.get("line")
            self._emit({
                "type": "step",
                "line": self.map_line(line) if isinstance(line, int) else None,
                "func": str(msg.get("func", ""))[:60],
                "vars": [[str(k)[:40], str(v)[:100]] for k, v in list(msg.get("vars", []))[:24]],
            })
        except (TypeError, ValueError):
            pass

    def _active_seconds(self) -> float:
        now = time.monotonic()
        waited = self._waited + ((now - self._waiting_since) if self._waiting_since else 0.0)
        return now - self._started - waited

    def _kill(self, verdict: str) -> None:
        if self._verdict is None:
            self._verdict = verdict
        try:
            self._proc.kill()
        except OSError:
            pass

    def _watchdog(self) -> None:
        while not self.finished:
            time.sleep(0.05)
            if self._active_seconds() > self.limits.run_seconds:
                self._kill("timeout")
                return
            if time.monotonic() - self._started > self.limits.total_seconds:
                self._kill("timeout")
                return

    def _read_loop(self) -> None:
        proc = self._proc
        error = None
        try:
            for raw in iter(proc.stdout.readline, b""):
                try:
                    msg = json.loads(raw)
                    kind = msg.get("t") if isinstance(msg, dict) else None
                except ValueError:
                    msg, kind = None, None
                if kind is None:  # not our protocol: show it as plain error output
                    msg = {"d": raw.decode("utf-8", "replace")}
                    kind = "err"
                if kind in ("out", "err"):
                    text = str(msg.get("d", ""))
                    self._out_chars += len(text)
                    if self._out_chars > self.limits.output_chars:
                        self._kill("output_limit")
                        break
                    self._emit({"type": "stdout" if kind == "out" else "stderr", "text": text})
                elif kind == "draw":
                    stroke = _clean_stroke(msg)
                    if stroke and self._strokes < MAX_STROKE_EVENTS:
                        self._strokes += 1
                        self._emit({"type": "draw", "cmd": stroke})
                elif kind == "step":
                    if self.trace and self._steps < MAX_STEP_EVENTS:
                        self._steps += 1
                        self._emit_step(msg)
                elif kind == "step_limit":
                    self._emit({"type": "step_limit"})
                elif kind == "input":
                    self._waiting_since = time.monotonic()
                    self._emit({"type": "input"})
                elif kind == "ready":
                    self.low_integrity = bool(msg.get("low_integrity"))
                    self._started = time.monotonic()
                elif kind == "error":
                    self._reported = True
                    error = msg
                elif kind == "done":
                    self._reported = True
        finally:
            try:
                proc.kill()
            except OSError:
                pass
            proc.wait()
            self._finish(error)

    def _finish(self, error) -> None:
        duration = round(self._active_seconds(), 3)
        status = self._verdict
        if status is None:
            if error is not None:
                status = "error"
            elif self._reported:
                status = "ok"
            else:
                status = "crash"
        raw = None
        if status == "timeout":
            raw = {"etype": "TimeoutError",
                   "msg": f"Stopped after {self.limits.run_seconds:g} seconds."}
        elif status == "output_limit":
            raw = {"etype": "OutputLimit", "msg": "Too much output."}
        elif status == "crash":
            raw = {"etype": "Crash", "msg": "It may have run out of memory or time."}
        elif status == "error":
            raw = error
        if raw is not None:
            try:
                self._emit({"type": "error", "error": self.map_error(raw)})
            except Exception as exc:  # noqa: BLE001 - never lose the run over a mapping bug
                self._emit({"type": "error", "error": {
                    "kind": "error", "type": raw.get("etype", "Error"),
                    "title": raw.get("etype", "Error"), "message": raw.get("msg", ""),
                    "hint": f"(could not explain this error: {exc})", "line": None,
                    "col": None, "end_col": None, "source_line": "", "suggestion": None,
                    "stack": []}})
        self.status = status
        self.finished = True
        self.finished_at = time.monotonic()
        self._emit({"type": "exit", "status": status, "duration": duration})
        if self._close_job:
            self._close_job()
        for stream in (self._proc.stdin, self._proc.stdout):
            try:
                stream.close()
            except OSError:
                pass
        try:
            os.rmdir(self._workdir)
        except OSError:
            pass

    # -- control ---------------------------------------------------------
    def send_input(self, text: str) -> bool:
        if self.finished or self._waiting_since is None:
            return False
        text = text.replace("\r", "").split("\n", 1)[0][: self.limits.input_chars]
        self._waited += time.monotonic() - self._waiting_since
        self._waiting_since = None
        try:
            self._proc.stdin.write(text.encode("utf-8") + b"\n")
            self._proc.stdin.flush()
        except OSError:
            return False
        return True

    def stop(self) -> None:
        if not self.finished:
            self._kill("stopped")

    def wait(self, timeout: float | None = None) -> bool:
        """Block until the run is over. Returns False on timeout."""
        deadline = None if timeout is None else time.monotonic() + timeout
        with self.cond:
            while not self.finished:
                remaining = None if deadline is None else deadline - time.monotonic()
                if remaining is not None and remaining <= 0:
                    return False
                self.cond.wait(remaining)
        return True

    def output(self) -> str:
        return "".join(e["text"] for e in self.events if e["type"] in ("stdout", "stderr"))

    def error(self):
        for e in self.events:
            if e["type"] == "error":
                return e["error"]
        return None


class SandboxManager:
    def __init__(self, limits: Limits | None = None):
        self.limits = limits or Limits()
        self._runs: dict[str, Run] = {}
        self._lock = threading.Lock()

    def start(self, python: str, map_error=None, **options) -> Run:
        with self._lock:
            now = time.monotonic()
            for rid, run in list(self._runs.items()):
                if run.finished and now - (run.finished_at or now) > 120:
                    del self._runs[rid]
            active = [r for r in self._runs.values() if not r.finished]
            if len(active) >= self.limits.max_concurrent:
                # Oldest run makes room: a forgotten tab should not block new runs.
                min(active, key=lambda r: r._started).stop()
            run = Run(python, self.limits, map_error, **options)
            self._runs[run.id] = run
        run.start()
        return run

    def get(self, run_id: str) -> Run | None:
        with self._lock:
            return self._runs.get(run_id)

    def stop_all(self) -> None:
        with self._lock:
            runs = list(self._runs.values())
        for run in runs:
            run.stop()
