# YourLang Studio (the original, server version)

This is the first version of YourLang: a Python server with a full browser IDE (the *Studio*) and
the earlier phone-style *Play* app. It is **not** the current app. The current app is the static,
backend-free game in the folder above; it reads its language packs and lessons from here through
`tools/export_data.py`.

```bash
cd legacy
python run.py                      # http://127.0.0.1:8765  (Play) and /studio (the IDE)
python -m unittest discover -s tests    # 66 tests
```

Needs Python 3.10+ and nothing else. Programs run in a separate sandboxed process (OS limits, an
audit hook, restricted built-ins, time and output limits). That is solid for your own machine and not a
guarantee for the public internet: run it in a container or VM and add accounts and rate limits first.

What lives here:

| Path | What it is |
| --- | --- |
| `yourlang/presets/*.json` | Language packs (the source of truth for the coding words) |
| `yourlang/lessons.py`, `yourlang/lessons_i18n/*.json` | The 40 levels and their Hindi and Chinese text |
| `yourlang/` | Lexer, translator, sandbox, HTTP server |
| `web/` | The Studio IDE and the earlier Play app |
| `tests/` | The Python test suite |
