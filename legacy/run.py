"""Start YourLang:  python run.py   (then your browser opens the IDE)."""

from __future__ import annotations

import argparse
import sys
import threading
import webbrowser

if sys.version_info < (3, 10):
    sys.exit("YourLang needs Python 3.10 or newer.")

from yourlang.app import App  # noqa: E402
from yourlang.server import make_server  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="YourLang - write Python in your own words")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--no-browser", action="store_true", help="don't open the browser")
    parser.add_argument("--verbose", action="store_true", help="log every request")
    args = parser.parse_args()

    app = App()
    server = None
    for port in range(args.port, args.port + 20):
        try:
            server = make_server(app, "127.0.0.1", port, args.verbose)
            break
        except OSError:
            continue
    if server is None:
        sys.exit(f"No free port between {args.port} and {args.port + 19}.")

    url = f"http://127.0.0.1:{server.server_address[1]}"
    print(f"YourLang is running at {url}")
    print(f"Your languages and files are saved in {app.store.path}")
    print("Press Ctrl+C to stop.")
    if not args.no_browser:
        threading.Timer(0.4, webbrowser.open, args=(url,)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nBye!")
    finally:
        app.sandbox.stop_all()
        server.server_close()


if __name__ == "__main__":
    main()
