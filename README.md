# YourLang

**Learn to code in your own words.** A game for children (and anyone new to code) that starts with
*what coding is*, lets you **invent your own coding words** in your own language, and then climbs
to **real Python**, with your words on the screen and the real Python one tap away.

It is a **static web app**: plain HTML, CSS and JavaScript modules. No server, no database, no
account, no build step, and it makes no network requests at all.

```
 🏝  Robot Beach        →   🛠  Word Workshop        →   ⛰  Python Peak
 drag blocks, no typing     make your own coding words     40 levels in YOUR words,
 Pip the parrot walks       forward → "आगे बढ़ो" or "उड़ो"    then flip to real Python
```

```
 your words        real Python            what the computer runs
 आगे बढ़ो()    →    forward()      →      (a Python interpreter written in JavaScript)
 छापो("नमस्ते")  →    print("नमस्ते")
```

## The journey

1. **Robot Beach** (8 levels, no typing). Pip the robot parrot walks a grid. The child drags
   blocks (*walk*, *turn left*, *turn right*, *repeat*, *say*) and presses Go. This is what
   coding is: a list of exact steps that a computer follows. *Peek at the code* shows the blocks
   as text.
2. **Word Workshop** (4 steps). The blocks were Python all along: *decode* them. Then the child
   chooses their own word for each command (with ideas in their language and live checks for
   clashes), tests it by writing a tiny program in it, and names and colours **their own
   programming language**.
3. **Python Peak** (40 levels, 10 worlds). Talking, boxes, numbers, questions, decisions, loops,
   drawing, lists, own commands and big missions. Lessons, hints and errors use the child's own
   words. A **My words | Python** switch rewrites the same program in standard Python, and the
   win screen shows *your code in real Python*.

Around the journey: stars, XP, streak, a daily goal ring, badges, a **Make** tab of free-play ideas,
read-aloud in the child's language, dark mode, and a grown-ups' corner with a printable certificate.

## Run it

Any static file server works. The page uses ES modules, so open it over `http://` (double-clicking
`index.html` from the disk will not work).

```bash
npm start            # or: python tools/serve.py        → http://127.0.0.1:8765
```

Needs only Node (for the tests) or Python 3 (for the tiny server). **No `npm install`.**

### Put it online

On Vercel it is already wired up: the game is published at `/play/` (see the classroom section below).
Elsewhere, upload the folder to any static host. On GitHub Pages: *Settings → Pages → Deploy from a branch →
`main` / root*. All paths are relative, so it also works from a sub-folder such as
`https://you.github.io/YourLang/`.

### Test it

```bash
npm test             # the game: Node 20+, 69 tests, about 2 seconds (no install needed)
```

The tests run the real engine: every lesson's solution passes and every starter fails in **all
nine coding-word presets**, words survive a round trip through Python, the interpreter handles
functions, classes, loops that never end and runaway output, every Robot Beach level can be won,
translations keep their `{placeholders}`, and the source contains no network calls.

## How it works

```
your words ──▶ words.js ──▶ Python text ──▶ pyparse.js ──▶ pyrun.js ──▶ output + pen strokes
   ▲            (lexer, translator)          (parser)       (interpreter)        │
   └────────── friendly.js: errors in your words, with “did you mean…?” ◀────────┘
```

| Path | Role |
| --- | --- |
| `index.html` | The only page. Its Content-Security-Policy sets `connect-src 'none'`, so the app **cannot** make a network request |
| `src/engine/words.js` | Lexer and translator: your words ⇄ Python, line numbers kept, phrases, symbols, native digits |
| `src/engine/pyparse.js`, `pyrun.js` | A Python subset (def, class, try, lambda, f-strings, slices, dicts, turtle pen, math/random/time) that runs in the browser, step-limited so a loop that never ends stops |
| `src/engine/course.js` | The 40 levels and the grader (goals tick themselves off) |
| `src/engine/friendly.js` | Friendly error messages (English, Hindi, Chinese) |
| `src/game/world.js` | Robot Beach levels, blocks → Python, and replaying the real run as Pip's steps |
| `src/game/blocks.js`, `scene.js`, `beach.js` | Drag-and-drop block editor, the grid scene with Pip, the level screen |
| `src/game/intro.js`, `workshop.js`, `peak.js`, `screens.js`, `sheets.js` | The intro, Word Workshop, Python Peak lessons, home/Make/Stars/Me tabs, Plus and parents' sheets |
| `src/lib/store.js` | Progress, words, streaks, badges. Saved in this browser's `localStorage` (`ylp.v2`) |
| `src/lib/strings.js`, `strings_game.js` | Every word the app shows, per language |
| `src/data/*.js` | Generated from the lesson and language-pack sources by `tools/export_data.py`. Do not edit by hand |
| `assets/fonts/` | Bricolage Grotesque, Atkinson Hyperlegible Next and Mono (SIL Open Font License, texts alongside) |

### Add a language

1. **App text**: add it to `LANGS` and a block of strings in `src/lib/strings.js`, and the game
   strings in `src/lib/strings_game.js` (anything missing falls back to English, and
   `npm test` lists the gaps).
2. **Coding words** (what a child types): add `legacy/yourlang/presets/<id>.json`, for example
   `{"id": "german", "name": "German", "native": "Deutsch", "flag": "De", "words": {"if": ["wenn"], "print": ["drucke", "zeige"]}}`.
   Anything left out keeps its Python spelling.
3. **Lessons** (optional): translate `legacy/yourlang/lessons_i18n/hi.json` into `<code>.json`.
   Keep the `[[word]]` markers as they are.
4. Run `python tools/export_data.py` to regenerate `src/data/`, then `npm test`.

Only indentation-style profiles are supported (the old emoji/brace presets were dropped).

## Free and Plus (a demo)

The first four Python worlds, the Make ideas marked free, and all of Robot Beach and the Word
Workshop are free. **YourLang Plus** unlocks the rest. **This is a demo, not a payment system:**
the button asks a grown-up sum and then only sets a flag in this browser; it takes no money and
asks for no card. Anyone can flip that flag. Before charging real money you need accounts, a payment
provider with server-side receipts (UPI/Razorpay in India, Alipay and WeChat Pay in China, Stripe or an
app store elsewhere) and server-checked access. That is the one thing a static app cannot do alone.

## Privacy

Nothing a child types or does leaves the device: no accounts, no analytics, no fonts or scripts
from other sites. Progress lives in `localStorage` (per browser and device; clearing site data
resets it, and *Me → Erase my progress* does the same). Read-aloud uses the voices already on the device.

## Known limits

- **Languages**: the whole app is complete in English, हिन्दी, Hinglish and 中文. Español, Français,
  العربية and Русский have the older screens (menus, Plus, parents, tabs) translated, while the newer game
  screens (Robot Beach, Word Workshop, intro) fall back to English for now. Lessons are translated into
  Hindi and Chinese; other languages show English lessons with the learner's own coding words.
- The Python in the browser is a **subset**: no list comprehensions, generators or `import` of anything
  beyond `math`, `random` and `time`.
- Progress is per device. There is no sync and no real payment (see above).
- Bundled fonts cover Latin letters; other scripts use the device's own fonts.
- Words must be separated by spaces, also in Chinese (`如果 x > 5`, not `如果x>5`).

## The browser Python classroom (`learn/`)

A second, separate frontend: [Learn Python with YourLang](https://yourlang.vercel.app) has 42 free
exercises in ten topics, a playground that shows any coding language as real Python, and runs real
CPython on the learner's device with Pyodide in a Web Worker. Lesson instructions come in English,
Hindi and Chinese. Progress and drafts stay in the browser, and long runs stop after four seconds.

```bash
npm ci               # installs Pyodide, CodeMirror and esbuild (Node 24+)
npm run build        # builds dist/ from learn/ and the lessons in legacy/yourlang
npm run test:learn   # checks the built course
```

`vercel.json` builds and serves `dist/`: the classroom at `/`, and the **game at `/play/`**
(`npm run build` copies `index.html`, `src/` and `assets/` there unchanged; `/play` redirects to
`/play/`). To check the real Vercel setup locally, run `npm run build` and then
`node tools/preview_dist.mjs`, which serves `dist/` with the redirects and headers from `vercel.json`.
The game also runs from the repository root with `npm start` or on any static host such as GitHub Pages.

## The old Studio

The first version was a Python server with a full IDE (step-by-step debugger, drawing paper, custom
block delimiters, a sandboxed process). It is kept, working, in [`legacy/`](legacy/README.md). The game
reuses its language packs and lessons through `tools/export_data.py`, and the classroom's build reads
`legacy/yourlang` directly.
