# YourLang

**Play with Pip the parrot and learn Python.** The front page is a game for a child of about five who
has never heard of coding: one big Play button, Pip speaks every instruction aloud, a pointing hand
shows where to tap, and there are **100 tiny levels** that start with a single arrow and end with the
child typing real Python. English and हिन्दी.

It is a **static web app**: plain HTML, CSS and JavaScript modules. No server, no database, no
account, no build step, and it makes no network requests at all.

## The 100 levels

Every level is real Python, run by the interpreter in `src/engine`. One new idea per world of ten,
shown once on a picture card before it is used:

| Levels | World | What the child learns |
| --- | --- | --- |
| 1–10 | 🏖️ Pip's Beach | tap a word and Pip does it: `right()`, `up()`, `jump()` |
| 11–20 | 🌴 Jungle Plans | put steps in order, press GO, fix a bug |
| 21–30 | 🎤 Talking Town | `print("hi")` and why words need quotes |
| 31–40 | 🎡 Fun Fair | `for i in range(3):` |
| 41–50 | 🍎 Apple Farm | numbers, `+` and `-`, counting |
| 51–60 | 🧸 Toy Room | variables, as boxes with names |
| 61–70 | 🌦️ Rainy Hill | `if` and `else` |
| 71–80 | 🚂 Animal Train | lists, counting from zero, `len`, `append` |
| 81–90 | 🪄 Magic School | `def`: the child's own words |
| 91–100 | 🚀 Rocket Sky | typing the code letter by letter, then a certificate |

For a young child:

- **Nothing has to be read.** Instructions and what Pip prints are spoken with the device's own voice.
- **Nothing is lost.** A wrong try gets a gentle "try again"; after two, the hand shows the next tap.
- **Something to collect.** Up to three stars and one sticker for every level, and a playground with
  no task at all.
- **For grown-ups** (behind a sum): progress, what the child is learning, voice and sound switches,
  open every level, erase progress, and the older game below.

Levels are data in `src/kids/levels.js`; `tests/kids.test.mjs` plays all of them and checks that each
answer wins and each wrong choice does not.

| Path | Role |
| --- | --- |
| `src/kids/levels.js` | The ten worlds, the 100 levels, the stickers |
| `src/kids/run.js` | Turns the child's pieces into Python, runs it, decides if it won. No screen code |
| `src/kids/play.js`, `stage.js` | The level screen, and what Pip does on it |
| `src/kids/menu.js`, `progress.js` | Welcome, map, stickers, grown-ups; saved stars |
| `src/kids/voice.js`, `text.js`, `src/styles/kids.css` | Pip's voice, English and Hindi words, the look |

## The older game, for bigger kids

Reached from *For grown-ups → For bigger kids*. It lets a child **invent their own coding words** in
their own language, then climbs to **real Python**.

```
 🏝  Robot Beach        →   🛠  Word Workshop        →   ⛰  Python Peak
 tap arrows, no typing      make your own coding words     40 levels in YOUR words,
 Pip the parrot walks       up → "ऊपर" or "उड़ो"           then flip to real Python
```

```
 your words        real Python            what the computer runs
 ऊपर()         →    up()           →      (a Python interpreter written in JavaScript)
 दिखाओ("नमस्ते")  →    print("नमस्ते")
```

### Its journey

Every screen aims to ask for one thing at a time, under one short headline, with a
**हिन्दी | English** switch at the top (the globe next to it has the other languages).

This game starts on Pip’s island. Two block puzzles teach instructions and order.
Then choose a word such as `show` or `दिखाओ` and try a message with Python’s `print`.
The first word carries over to Word Workshop. The opening missions can be replayed from **More**.

The home screen has one big **Play** button that goes to the next thing to do, the three places
below it, and **More** (stars, ideas to make, settings, replay, the classroom).

1. **Robot Beach** (8 levels, no typing). The child taps or drags arrow blocks (*up*, *down*,
   *left*, *right*, and *say*) and presses Go. An arrow moves Pip one square that way on the
   screen, so there is no turning to work out. No level needs more than five blocks. This is what
   coding is: a list of exact steps that a computer follows. After a win the blocks are shown as
   lines of code.
2. **Word Workshop**. One screen per command: pick a word for it (three ideas in the child's
   language, or type your own, with live checks for clashes). Then solve a puzzle using those words,
   and name and colour **their own programming language**.
3. **Python Peak** (40 levels, 10 worlds). Talking, boxes, numbers, questions, decisions, loops,
   drawing, lists, own commands and big missions. Each lesson is the program with a few holes, and the
   child taps pieces into them: no typing. A hint makes the right piece glow, wrong pieces turn red,
   and questions are answered for the child so they can watch the program talk. The keyboard button
   switches to typing for those who want it. After three levels a **My words | Python** switch
   rewrites the same program in standard Python, and the win screen shows *your code in real Python*.

Wherever pieces go into boxes, the tapped word visibly flies into its box, and **Back** (last piece)
and **Start again** (all pieces) undo mistakes.

Around the journey: stars, XP, streak, badges, ideas for free play, read-aloud in the child's
language, dark mode, and a grown-ups' corner with a printable certificate.

## Run it

Any static file server works. The page uses ES modules, so open it over `http://` (double-clicking
`index.html` from the disk will not work).

```bash
npm start            # or: python tools/serve.py        → http://127.0.0.1:8765
```

Needs only Node (for the tests) or Python 3 (for the tiny server). **No `npm install`.**

### Put it online

On Vercel it is already wired up: the game opens at `/` and `/play/` (see the classroom section below).
Elsewhere, upload the folder to any static host. On GitHub Pages: *Settings → Pages → Deploy from a branch →
`main` / root*. All paths are relative, so it also works from a sub-folder such as
`https://you.github.io/YourLang/`.

### Test it

```bash
npm test             # both games: Node 20+, a few seconds (no install needed)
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
| `src/game/kit.js`, `scene.js`, `beach.js` | Tap-or-drag blocks with Back and Start again, the language switch, the grid scene with Pip, the level screen |
| `src/game/puzzles.js`, `tapboard.js` | The tap-to-build version of all 40 Python lessons: the holes, the pieces, and the board |
| `src/game/intro.js`, `firstSteps.js` | The four opening missions |
| `src/game/workshop.js`, `peak.js`, `editor.js`, `screens.js`, `sheets.js` | Word Workshop, Python Peak lessons and their code box, home and the pages under More, Plus and parents' sheets |
| `src/lib/store.js` | Progress, words, streaks, badges. Saved in this browser's `localStorage` (`ylp.v2`) |
| `src/lib/strings.js`, `strings_game.js`, `strings_island.js` | Every word the app shows, per language |
| `src/data/*.js` | Generated from the lesson and language-pack sources by `tools/export_data.py`. Do not edit by hand |
| `assets/fonts/` | Bricolage Grotesque, Atkinson Hyperlegible Next and Mono (SIL Open Font License, texts alongside) |

### Add a language

1. **App text**: add it to `LANGS` and a block of strings in `src/lib/strings.js`, and the game
   strings in `src/lib/strings_game.js` and `strings_island.js` (anything missing falls back to English, and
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
resets it, and *More → Me → Erase my progress* does the same). Read-aloud uses the voices already on the device.

## Known limits

- **Languages**: the whole app is complete in English, हिन्दी, Hinglish and 中文. Español, Français,
  العربية and Русский have the older screens (menus, Plus, parents) translated, while the newer game
  screens after the four introductory missions sometimes fall back to English. Lessons are translated into
  Hindi and Chinese; other languages show English lessons with the learner's own coding words.
- The Python in the browser is a **subset**: no list comprehensions, generators or `import` of anything
  beyond `math`, `random` and `time`.
- Progress is per device. There is no sync and no real payment (see above).
- Bundled fonts cover Latin letters; other scripts use the device's own fonts.
- Words must be separated by spaces, also in Chinese (`如果 x > 5`, not `如果x>5`).

## The browser Python classroom (`learn/`)

A second, separate frontend: [Learn Python with YourLang](https://yourlang.vercel.app/classroom.html) has 42 free
exercises in ten topics, a playground that shows any coding language as real Python, and runs real
CPython on the learner's device with Pyodide in a Web Worker. Lesson instructions come in English,
Hindi and Chinese. Progress and drafts stay in the browser, and long runs stop after four seconds.

```bash
npm ci               # installs Pyodide, CodeMirror and esbuild (Node 24+)
npm run build        # builds dist/ from learn/ and the lessons in legacy/yourlang
npm run test:learn   # checks the built course
```

`vercel.json` builds and serves `dist/`. The game opens at `/` and `/play/`. The CPython classroom is available at
`/classroom.html`. To check the real Vercel setup locally, run `npm run build` and then
`node tools/preview_dist.mjs`, which serves `dist/` with the redirects and headers from `vercel.json`.
The game also runs from the repository root with `npm start` or on any static host such as GitHub Pages.

## The old Studio

The first version was a Python server with a full IDE (step-by-step debugger, drawing paper, custom
block delimiters, a sandboxed process). It is kept, working, in [`legacy/`](legacy/README.md). The game
reuses its language packs and lessons through `tools/export_data.py`, and the classroom's build reads
`legacy/yourlang` directly.
