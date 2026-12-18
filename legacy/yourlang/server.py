"""HTTP server: JSON API, live run stream (Server-Sent Events) and static files.

Standard library only. It listens on localhost and refuses requests that come
from other websites (Origin / Host checks), because the API can run code.
"""

from __future__ import annotations

import json
import mimetypes
import os
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

from .app import ApiError, App

WEB_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
MAX_BODY = 2 * 1024 * 1024
_LOCAL_HOSTS = ("127.0.0.1", "localhost", "[::1]")

mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("font/woff2", ".woff2")


def _coalesce(events: list[dict]) -> list[dict]:
    """Merge neighbouring output chunks so a chatty program stays cheap to stream."""
    out: list[dict] = []
    for ev in events:
        if out and ev["type"] in ("stdout", "stderr") and out[-1]["type"] == ev["type"]:
            out[-1] = {"type": ev["type"], "text": out[-1]["text"] + ev["text"]}
        else:
            out.append(ev)
    return out


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "YourLang"
    app: App = None  # set by make_server

    # -- plumbing --------------------------------------------------------
    def log_message(self, fmt, *args):  # quiet by default
        if self.server.verbose:
            super().log_message(fmt, *args)

    def _local(self) -> bool:
        """Only our own page may talk to us (blocks other sites and DNS rebinding)."""
        port = self.server.server_address[1]
        allowed = {f"{h}:{port}" for h in _LOCAL_HOSTS}
        if self.headers.get("Host", "") not in allowed:
            return False
        origin = self.headers.get("Origin")
        if origin and origin not in {f"http://{h}" for h in allowed}:
            return False
        return True

    def _send(self, status: int, body: bytes, content_type: str, extra=None):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        for key, value in (extra or {}).items():
            self.send_header(key, value)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _json(self, data, status: int = 200):
        self._send(status, json.dumps(data, ensure_ascii=False).encode("utf-8"),
                   "application/json; charset=utf-8")

    def _body(self) -> dict:
        if "application/json" not in self.headers.get("Content-Type", ""):
            raise ApiError("Send JSON", 415)
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            raise ApiError("Bad request") from None
        if length > MAX_BODY:
            raise ApiError("Request too large", 413)
        try:
            data = json.loads(self.rfile.read(length) or b"{}")
        except ValueError:
            raise ApiError("Bad JSON") from None
        if not isinstance(data, dict):
            raise ApiError("Bad JSON")
        return data

    def _dispatch(self):
        if not self._local():
            self._json({"error": "Forbidden"}, 403)
            return
        url = urlsplit(self.path)
        path = url.path
        try:
            if path.startswith("/api/"):
                self._api(path[5:].strip("/"), parse_qs(url.query))
            elif self.command in ("GET", "HEAD"):
                self._static(path)
            else:
                self._json({"error": "Not found"}, 404)
        except ApiError as exc:
            self._json({"error": exc.message, **exc.extra}, exc.status)
        except (BrokenPipeError, ConnectionError):
            pass
        except Exception as exc:  # noqa: BLE001 - keep the server alive, report the bug
            if self.server.verbose:
                import traceback
                traceback.print_exc()
            try:
                self._json({"error": f"Server error: {type(exc).__name__}: {exc}"}, 500)
            except OSError:
                pass

    do_GET = do_POST = do_DELETE = do_HEAD = _dispatch

    # -- static files ----------------------------------------------------
    def _static(self, path: str):
        if path in ("", "/"):
            rel = "play/index.html"
        elif path in ("/studio", "/studio/"):
            rel = "index.html"
        elif path in ("/play", "/play/"):
            rel = "play/index.html"
        else:
            rel = path.lstrip("/")
        full = os.path.realpath(os.path.join(WEB_DIR, rel))
        root = os.path.realpath(WEB_DIR)
        if not full.startswith(root + os.sep) or not os.path.isfile(full):
            self._send(404, b"Not found", "text/plain; charset=utf-8")
            return
        ctype = mimetypes.guess_type(full)[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype == "application/json":
            ctype += "; charset=utf-8"
        with open(full, "rb") as fh:
            body = fh.read()
        extra = {}
        if rel.endswith(".html"):
            extra["Content-Security-Policy"] = (
                "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; "
                "connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self._send(200, body, ctype, extra)

    # -- API -------------------------------------------------------------
    def _api(self, route: str, query: dict):
        app, method = self.app, self.command
        parts = route.split("/")

        if route == "bootstrap" and method == "GET":
            return self._json(app.bootstrap((query.get("lang") or [None])[0]))

        if parts[0] == "profiles":
            if len(parts) == 1 and method == "GET":
                return self._json({"profiles": app.list_profiles()})
            if len(parts) == 1 and method == "POST":
                return self._json({"profile": app.save_profile(self._body())})
            if parts[1:] == ["validate"] and method == "POST":
                return self._json({"issues": app.profile(self._body()).validate()})
            if len(parts) == 2 and method == "DELETE":
                app.delete_profile(parts[1])
                return self._json({"ok": True})

        if method == "POST" and route == "translate":
            body = self._body()
            return self._json(app.translate(body.get("code"), body.get("profile")))
        if method == "POST" and route == "convert":
            body = self._body()
            return self._json(app.convert(body.get("code"), body.get("from"), body.get("to")))
        if method == "POST" and route == "blocks":
            return self._json({"blocks": app.blocks(self._body().get("profile"))})
        if method == "POST" and route == "lesson":
            body = self._body()
            return self._json({"lesson": app.lesson(body.get("id"), body.get("profile"),
                                                    body.get("lang"))})
        if method == "POST" and route == "check":
            body = self._body()
            return self._json(app.check(body.get("id"), body.get("code"), body.get("profile"),
                                        body.get("help"), body.get("lang")))
        if route == "progress":
            if method == "GET":
                return self._json({"progress": app.store.progress()})
            if method == "DELETE":
                app.store.clear_progress()
                return self._json({"ok": True})

        if method == "POST" and route == "examples":
            body_ = self._body()
            return self._json({"examples": app.examples(body_.get("profile"), body_.get("lang"))})

        if parts[0] == "files":
            if len(parts) == 1 and method == "GET":
                return self._json({"files": app.store.list_files()})
            if len(parts) == 1 and method == "POST":
                return self._json({"file": app.save_file(self._body())})
            if len(parts) == 2 and re.fullmatch(r"\d{1,12}", parts[1]):
                if method == "GET":
                    return self._json({"file": app.get_file(int(parts[1]))})
                if method == "DELETE":
                    app.delete_file(int(parts[1]))
                    return self._json({"ok": True})

        if parts[0] == "run":
            if len(parts) == 1 and method == "POST":
                body = self._body()
                return self._json(app.run(body.get("code"), body.get("profile"),
                                          trace=body.get("trace") is True))
            if len(parts) == 3:
                run = app.get_run(parts[1])
                if parts[2] == "stream" and method == "GET":
                    return self._stream(run)
                if parts[2] == "input" and method == "POST":
                    return self._json({"ok": run.send_input(str(self._body().get("text", "")))})
                if parts[2] == "stop" and method == "POST":
                    self._body()
                    run.stop()
                    return self._json({"ok": True})

        raise ApiError("Not found", 404)

    def _stream(self, run):
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "close")
        self.send_header("X-Accel-Buffering", "no")
        self.end_headers()
        self.close_connection = True
        cursor = 0
        try:
            while True:
                with run.cond:
                    if len(run.events) <= cursor:
                        run.cond.wait(10)
                    batch = run.events[cursor:]
                if not batch:
                    self.wfile.write(b": keep-alive\n\n")
                    self.wfile.flush()
                    continue
                cursor += len(batch)
                payload = "".join(
                    f"data: {json.dumps(ev, ensure_ascii=False)}\n\n" for ev in _coalesce(batch))
                self.wfile.write(payload.encode("utf-8"))
                self.wfile.flush()
                if batch[-1]["type"] == "exit":
                    return
        except (BrokenPipeError, ConnectionError, OSError):
            run.stop()  # the page went away: don't leave the program running


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = False
    verbose = False


def make_server(app: App, host: str = "127.0.0.1", port: int = 8765,
                verbose: bool = False) -> Server:
    handler = type("BoundHandler", (Handler,), {"app": app})
    server = Server((host, port), handler)
    server.verbose = verbose
    return server
