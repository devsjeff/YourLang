# YourLang

Write real programs in **your own words** — any language, any alphabet, even emoji.
YourLang maps your words to Python, runs the result in a sandbox, and explains
errors pointing at *your* code in *your* words.

```
agar umar < 13:                 如果 年龄 < 13：               🤔 age < 13 👉
    likho("bachcha")                打印（"小孩"）                  📢("kid")
warna:                          否则：                         👈 🙃 👉
    likho("bada")                   打印（"大人"）                  📢("grown-up") 👈
```

## Browser edition

[Learn Python with YourLang](https://yourlang.vercel.app) offers 42 free exercises in ten topics.
Choose English, Hindi or Chinese lesson instructions in the profile menu. In the Playground,
pick a coding language to try an example in that vocabulary and see its Python translation.
Progress and drafts are stored in the current browser. The Playground supports the built-in
drawing commands and the Python math module. Long runs stop after four seconds.

Use Node.js 24 or newer to build and test the frontend.

```bash
npm ci
npm run build
npm test
```

Serve `dist/` over HTTP. Vercel builds this folder from the repository root using
`vercel.json`. A Web Worker runs Python with Pyodide on the learner's device.
The browser edition shares lesson content and language tools with the local edition below.

## Run the original local edition

Needs Python 3.10+ and nothing else (no `pip install`, no build step).

```bash
python run.py
```

Your browser opens **YourLang Play** at `http://127.0.0.1:8765` (the phone-style learning app).
The full IDE is at `http://127.0.0.1:8765/studio`. Options: `--port 9000`, `--no-browser`, `--verbose`.

Run the tests:

```bash
python -m unittest discover -s tests
```

## YourLang Play: the phone-first app (`/`)

Built for a child on a phone, in their own language. It talks to the same engine as the Studio.

- **Starts with the learner's language.** The first screen shows each language in its own script
  (English, हिन्दी, Hinglish, 中文, Español, Français, العربية, Русский). One tap switches the whole
  app, including right-to-left layout for Arabic. The second screen shows what their code will look like,
  for example `छापो("नमस्ते!")` next to `print("नमस्ते!")`, and lets them choose.
- **Lessons in their language.** All 40 levels, the topic names, the checklist, the hints, the mistakes
  feedback, the starter comments and the Make ideas are translated into **Hindi and Chinese**. The words
  of the language they code in (`[[print]]` → `छापो`, `打印`) are filled in automatically. Other languages
  show the translated app around English lessons until their pack is added (see below).
- **One task at a time.** Story with Pip → the job and a checklist that ticks itself → build → Run → Check →
  stars. No side panels, no scrolling between editor and output.
- **Tap to build.** A key row above the keyboard offers the words this level needs, written in the
  learner's language, plus digits, quotes and brackets. Quotes and brackets pair themselves, Enter keeps
  the indent. On touch screens the on-screen keyboard stays hidden until the keyboard key is pressed, so a
  child can build many levels with taps alone.
- **Read aloud** in the learner's language, using voices already on the device (the button says so when
  a device has none).
- **Keeps them coming back.** Daily goal ring, streak, XP and levels, eight badges, a weekly calendar.
- **Parent corner** behind a "grown-ups only" sum: levels, stars, best streak, minutes this week, the
  topic being learnt, and a printable certificate.

### Free and Plus (demo)

The first four worlds (12 levels) are free. **YourLang Plus** unlocks the other six worlds, every Make
idea, the parent report and the certificate. Prices are placeholders in `web/play/js/state.js`
(for example ₹999/year in India, ¥128/year in China, $34.99/year elsewhere, with the saving computed).

**This is a demo, not a payment system.** "Start free trial" asks the grown-up gate, then only sets a flag
in this browser's storage; it takes no money and asks for no card. Anyone can edit that flag, so before
charging real money you must add: accounts, a payment provider with server-side receipts
(UPI/Razorpay in India, Alipay and WeChat Pay in China, Stripe or an app store elsewhere), and
server-checked entitlements. Nothing in the repo collects payment details.

### Add a language to Play

1. **App text**: copy the `en` block in `web/play/js/strings.js`, translate it, add the language to
   `LANGS` (its name in its own script, the coding words to start with, a speech language, a price region).
   A test fails if any language is missing a key.
2. **Lessons** (optional, English is the fallback): copy `yourlang/lessons_i18n/hi.json` to
   `<code>.json` and translate it. Keep the `[[word]]` markers exactly as they are: tests check that every
   level keeps the same ones as the English text. Then set `lesson: "<code>"` for that language in `LANGS`.

## For children and first-time coders (the Studio)

- **Learn** — 10 topics, 40 levels: talking, boxes (variables), numbers, questions, decisions, loops,
  drawing, lists, own commands and a final quest. Each level has a short story, a job, goals that tick
  themselves off, hints and the answer. 3 stars without help, 2 with a hint, 1 after seeing the answer.
  The parrot Pip can read the story aloud (when the browser has a voice for it).
- **Building blocks** — click or drag ready-made pieces into your code, already in your words.
- **Drawing** — `forward(100)`, `turn_right(90)`, `pen_color("red")`, `circle(40)` … paint on squared paper.
  Choose the pen speed, draw again, or save the picture as a PNG.
- **Step by step** — run one line at a time: the current line lights up, the variable boxes update,
  and you can play, pause or slide back and forth.
- **Sound effects** for running, finishing, mistakes and winning (one click turns them off).
- **Look** (*Aa*) — Paper, Night or Chalkboard colours; three code fonts; text size and line spacing.

## What else you can do

- **Pick a language pack** — Python, Kids English, Hinglish, हिन्दी, Español, Français, 中文, العربية, Русский, Emoji.
- **Rename anything** (*My words*): keywords, built-in functions, list/text actions, error names, modules.
  Several spellings per word, multi-word phrases (`nahi to`, `as long as`), any script, symbols or emoji.
  Conflicts are flagged as you type. Built-in packs are read-only; saving makes your own copy.
- **Choose how blocks work**: Python-style indentation, or a start/end pair of your choice
  (`{ }`, `begin end`, `शुरू अंत`, `👉 👈`, `((( )))` …).
- **Switch language any time** — the code on screen is rewritten into the new words (Ctrl+Z undoes it).
- **See the real Python** side by side, with the line you're on highlighted. *Paste Python → my language* goes the other way.
- **Friendly errors**: plain-language title, a hint, "did you mean …?", the exact line and column in your code, and the call chain.
- **Interactive console**: `input()` works, with Stop, a time limit and an output limit.
- **Native typing niceties**: native digits (`१२३`, `١٢٣`), full-width punctuation (`（）：，`), curly quotes, `×  ÷  ≠  ≤  ≥`, right-to-left layout.
- **Editor**: colours follow your vocabulary, autocomplete (typing the Python word offers your word),
  auto-indent, bracket pairing, comment toggle (Ctrl+/), Run (Ctrl+Enter), Check a level
  (Ctrl+Shift+Enter), Save (Ctrl+S).
- **Examples** shown in whichever language is active, **saved files**, **import/export** of a language as a JSON file to share.

## How it works

```
your code ──lexer──▶ tokens ──translator──▶ Python + source map ──▶ sandbox process
   ▲                                                                      │
   └────────── friendly error (mapped back through the source map) ◀──────┘
```

| Path | Role |
| --- | --- |
| `yourlang/spec.py` | The Python vocabulary that can be renamed |
| `yourlang/profile.py` | A language profile: words, options, validation |
| `yourlang/lexer.py` | Profile-aware tokenizer (phrases, symbols, native digits…) |
| `yourlang/translator.py` | Your language ⇄ Python, block delimiters, source map |
| `yourlang/diagnostics.py` | Friendly errors, static checks, lint |
| `yourlang/sandbox/` | `manager.py` (limits, events) and `runner.py` (the isolated child) |
| `yourlang/app.py`, `server.py` | API logic and the HTTP server (JSON + Server-Sent Events) |
| `yourlang/presets/*.json` | Language packs |
| `yourlang/lessons.py` | Topics, levels and how answers are graded |
| `yourlang/i18n.py`, `yourlang/lessons_i18n/*.json` | Translated lesson text, goals, feedback and example titles |
| `yourlang/catalog.py` | Examples and building blocks |
| `web/` | The Studio IDE (plain HTML/CSS/JS modules, no build step) |
| `web/play/` | YourLang Play: `strings.js` (8 languages), `lesson.js`, `screens.js`, `sheets.js`, `state.js`, `play.css` |
| `web/js/learn.js`, `stage.js`, `stepper.js`, `sound.js` | Lesson map, drawing paper, step by step, sounds |
| `web/fonts/` | Bricolage Grotesque, Atkinson Hyperlegible Next and Mono, JetBrains Mono (SIL Open Font License, texts alongside) |

Custom languages, files and stars are stored in `~/.yourlang/yourlang.db` (override with the
`YOURLANG_DATA` environment variable). Look settings and unfinished code stay in the browser.

### Add a language pack

Drop a JSON file into `yourlang/presets/`:

```json
{
  "id": "german", "name": "German", "native": "Deutsch", "flag": "De",
  "words": { "if": ["wenn"], "else": ["sonst"], "print": ["drucke", "zeige"] }
}
```

Anything you leave out keeps its Python spelling. `python -m unittest discover -s tests`
checks every pack for conflicts and round-trips all examples through it.

## Safety

Programs run in a separate process with several layers:

1. **OS limits** — on Windows a Job object (256 MB memory, CPU time, no child processes) and
   the process drops itself to *Low integrity* so Windows refuses writes to your files;
   on Linux/macOS, `rlimit`s.
2. **Audit hook** — denies writing or deleting files, starting programs, networking and `ctypes`.
3. **Restricted Python** — reduced built-ins and an allow-list of modules
   (`math`, `random`, `time`, `datetime`, `json`, `re`, `statistics`, `collections`, …).
4. **Time and output limits** — 15 s of running time (waiting for input doesn't count), 200 000 characters,
   3 000 pen strokes. *Step by step* shows the first 400 steps.

The server only listens on `127.0.0.1` and refuses requests from other websites.

This is solid for personal use on your own machine. It is **not** a guarantee against a determined
attacker: before putting YourLang on the public internet, run the sandbox inside a container or VM
(Docker/gVisor/Firecracker) and add accounts and rate limits.

## Known limits

- Hindi and Chinese have fully translated lessons. Spanish, French, Arabic, Russian and Hinglish have a
  translated app but English lesson text for now. The Studio's interface and the Python error explanations
  are still English (the code words are the learner's own).
- Play keeps streaks, XP and badges in the browser's storage, so they are per device and per browser.
- The bundled fonts cover Latin letters; other scripts use your computer's own fonts.
- Words must be separated by spaces, also in Chinese/Japanese (`如果 x > 5`, not `如果x>5`).
- A block-delimiter profile ignores indentation, so Python-style indented blocks need the delimiters.
- Using one of your built-in words as a variable name (e.g. `ginti = 5` when `ginti` means `range`)
  hides the built-in, exactly as in Python; the editor warns about it.
