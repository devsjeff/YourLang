# YourLang

**Play with Pip the parrot and learn Python.** The front page is a game for a child of about five who
has never heard of coding: one big Play button, Pip speaks every instruction aloud, a pointing hand
shows where to tap, and there are **160 tiny levels** that start with a single arrow and end with the
child making small games in real Python. Along the way animals talk when the code says `print("moo")`.
Beside the levels are a Puzzle Gym that never runs out, an Animal Band for making songs and a Code
Studio for drawing. English, हिन्दी, বাংলা, मराठी, தமிழ், తెలుగు and Español.

It is a **static web app**: plain HTML, CSS and JavaScript modules. No server, no database and no
account. It sends nothing anywhere; the only thing it ever asks for is its own files.

## The 160 levels

Every level is real Python, run by the interpreter in `src/engine`. One new idea per world of ten.
Before it is used, its card **runs a live example**: each line lights up, a caption says what it does,
and Pip does it. The map is a trail through sixteen lands, each with its own picture, and Pip stands
on the next stepping stone.

| Levels | World | What the child learns |
| --- | --- | --- |
| 1–10 | 🏖️ Pip's Beach | tap a word and Pip does it: `right()`, `up()`, `jump()` |
| 11–20 | 🌴 Jungle Plans | put steps in order, press GO, fix a bug |
| 21–30 | 🐮 Animal Friends | the first `print`: `print("moo")` makes the cow moo; copy an animal song |
| 31–40 | 🎤 Talking Town | `print("hi")`: any words, and why words need quotes |
| 41–50 | 🎡 Fun Fair | `for i in range(3):` |
| 51–60 | 🍎 Apple Farm | numbers, `+` and `-`, counting |
| 61–70 | 🧸 Toy Room | variables, as boxes with names |
| 71–80 | 🌦️ Rainy Hill | `if` and `else` |
| 81–90 | 🚂 Animal Train | lists, counting from zero, `len`, `append` |
| 91–100 | 🪄 Magic School | `def`: the child's own words |
| 101–110 | 🚀 Rocket Sky | typing the code letter by letter, then a certificate |
| 111–120 | 🎨 Rangoli Art | drawing with `forward` and `turn_right`, loops inside loops |
| 121–130 | 🐞 Bug Hospital | debugging: find the wrong line and pick the right one |
| 131–140 | 🏏 Cricket Ground | `while`, comparing, `and` and `or` |
| 141–150 | 🌍 World Tour | dictionaries |
| 151–160 | 🎮 Game Maker | parameters, `return`, `elif`, `random`, `input`, and a second certificate |

For a young child:

- **Nothing has to be read.** Instructions and what Pip prints are spoken with the device's own voice.
- **Nothing is lost.** A wrong try gets a gentle "try again"; after two, the hand shows the next tap.
- **Mistakes in pictures.** "Pip wants 🐮 moo / you made 🐱 meow", the same line with and without its
  quotes, a red line where Pip bumped, and the goal waving when Pip stops short.
- **The turtle.** 🐢 runs the child's own code one line at a time, and Pip says what each line does.
- **Buttons with names.** Every round button has its name written under its picture.
- **Code in pictures.** Every line of code has a small picture button. Tapping it says in plain words
  what that line does: `range(3)` is "Do it 3 times".
- **Animals that talk.** The animals are drawn in the app, open their mouths when they call, and can
  be tapped to hear them. The calls are made by the browser as they play; there are no sound files.
- **Something to collect.** Up to three stars and one sticker for every level, and a **Word Book** of
  every Python word met so far, each with its picture and its live example.
- **No end.** The **Puzzle Gym** makes new puzzles (paths, loop counts, bugs, variables, times
  tables, animal songs) that grow as more are solved. In the **Animal Band** each tap on an animal adds
  a `print` line, and repeats turn a few lines into a song. The **Code Studio** draws whatever the
  child builds from buttons or types. There is also a playground with no task at all.
- **For grown-ups** (behind a sum): progress, what the child is learning, voice and sound switches,
  open every level, erase progress, and the older game below.

### Languages

The 🌐 picker changes everything Pip says. The first visit follows the device's language, and the
English voice follows its accent (so a phone set to English (India) hears Indian English). Python's own
words stay in English, because that is what the child is learning.

English and Hindi sit beside each other in the level data. The other languages are one file each in
`src/kids/lang/`, keyed by the English sentence, and loaded only when chosen. **The Bengali, Marathi,
Tamil, Telugu and Spanish texts are machine-drafted and have not been checked by native speakers**;
corrections are very welcome. To add a language, add a file there, list it in `KID_LANGS` in
`src/kids/text.js`, and `npm test` will name every sentence that is missing.

How well Pip speaks a language depends on the voices installed on the device; if there is none,
the grown-ups' page says so.

### With no internet

After one visit to the built site (`npm run build`, which is what Vercel runs), the game opens and
plays with no connection, and can be added to the home screen like an app. `sw.js` stores the game's
own files and answers only for those. Served straight from the source folder it does nothing, so edits
show up on a normal reload.

| Path | Role |
| --- | --- |
| `src/kids/levels.js`, `levels_more.js`, `make.js` | The sixteen worlds, the 160 levels, the stickers |
| `src/kids/run.js` | Turns the child's pieces into Python, runs it, decides if it won. No screen code |
| `src/kids/play.js`, `stage.js` | The level screen, and what Pip does on it |
| `src/kids/scenes.js` | The picture of each world, drawn in SVG |
| `src/kids/lines.js`, `demo.js`, `wordbook.js` | Lines of code that light up and explain themselves; the idea cards; the Word Book |
| `src/kids/gym.js` | Puzzles made on the spot, built backwards from their answers |
| `src/kids/studio.js`, `code.js` | The Code Studio screen, and the program the buttons build |
| `src/kids/band.js` | The Animal Band screen |
| `src/kids/animals.js`, `hints.js` | The drawn animals; what each line of code means in plain words |
| `src/lib/animal_sounds.js` | The animal calls, built with Web Audio |
| `src/kids/menu.js`, `trail.js`, `progress.js` | Welcome, map and its trail, stickers, grown-ups; saved stars |
| `src/kids/voice.js`, `text.js`, `lang/`, `src/styles/kids.css` | Pip's voice, the words in each language, the look |

`tests/kids.test.mjs` plays every level and checks that each answer wins and each wrong choice does
not, solves hundreds of gym puzzles, and checks that no language is missing a sentence.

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
translations keep their `{placeholders}`, and the source contains no network calls (the one file that
fetches, `sw.js`, is tested to answer only for the game's own files).

## How it works

```
your words ──▶ words.js ──▶ Python text ──▶ pyparse.js ──▶ pyrun.js ──▶ output + pen strokes
   ▲            (lexer, translator)          (parser)       (interpreter)        │
   └────────── friendly.js: errors in your words, with “did you mean…?” ◀────────┘
```

| Path | Role |
| --- | --- |
| `index.html` | The only page. Its Content-Security-Policy sets `connect-src 'none'`, so the page **cannot** send anything anywhere |
| `sw.js`, `manifest.webmanifest` | Playing with no internet, and the home-screen icon |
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

- **Languages**: this bullet is about the older game. It is complete in English, हिन्दी, Hinglish and 中文. Español, Français,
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
