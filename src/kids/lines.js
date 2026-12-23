// A line of Python on the screen: coloured, with a little picture that says what it does, and
// lit up as it runs so that a child can follow along.
import { h } from "../lib/dom.js";
import { animalArt } from "./animals.js";
import { explain } from "./hints.js";
import { PIECES } from "./levels.js";
import { sing } from "./stage.js";
import { L, w } from "./text.js";
import { hush, say } from "./voice.js";

const PYTHON = /("[^"]*"|"|\b\d+\b|\b(?:for|in|if|elif|else|while|def|return|import)\b|\b[A-Za-z_]\w*(?=\())/g;
const KEYWORDS = /^(for|in|if|elif|else|while|def|return|import)$/;

/** Colour a piece of Python so words, numbers and commands look different. */
export function paint(text) {
  return text.split(PYTHON).filter(Boolean).map((part) => {
    const kind = /^"/.test(part) ? "str" : /^\d+$/.test(part) ? "num" : KEYWORDS.test(part) ? "key" : /^[A-Za-z_]\w*$/.test(part) ? "fn" : "";
    // split() hands back the names before "(" too; anything else is punctuation and spaces
    return kind ? h("span", { class: `tk-${kind}`, text: part }) : document.createTextNode(part);
  });
}

/** What a line does, in pictures and words: { mark, words, animal }, or null. */
export function meaning(line) {
  const what = explain(line);
  return what && { mark: what.mark, animal: what.animal, words: what.key ? w(what.key, what.n) : L(PIECES[what.piece].name) };
}

/** A small picture beside a line of code; tapping it says what the line does. */
export function hint(line) {
  const what = meaning(line);
  if (!what) return null;
  return h("button", {
    class: "k-hint", type: "button", "aria-label": what.words,
    onclick: () => {
      hush();
      const ms = what.animal ? sing(null, what.animal) : 0;
      setTimeout(() => say(what.words), ms * .8);
    },
  }, h("span", { text: what.mark }), what.animal ? h("span", { class: "k-mini", html: animalArt(what.animal) }) : null);
}

/**
 * Show a run that was traced (see run.js): as each line starts, `light(i)` marks it and
 * `tell(meaning, again)` says what it does, then the stage acts it out. A line that has been said
 * twice comes with `again` set, to be shown without saying it, or a long loop would never end.
 * `code` is the lines on screen, and line 1 of the program is `code[first]`. Returns false if
 * `alive()` stopped it.
 */
export async function follow(events, { stage, code, first = 0, light, tell, alive }) {
  const heard = new Map(); // how often each line has come round
  for (const event of events) {
    if (!alive()) return false;
    const i = event.line - 1 + first;
    if (event.k !== "step") {
      light(i);
      await stage.apply(event);
      continue;
    }
    if (i < 0 || !code[i]?.trim()) continue; // a helper line that is not on screen
    light(i);
    const what = meaning(code[i].trim());
    if (!what) continue;
    const before = heard.get(i) || 0;
    heard.set(i, before + 1);
    // the words say the number already: "3 times" needs no 3 in its picture
    await tell({ ...what, mark: what.mark.replace(/\d+$/, "") }, before >= 2);
  }
  return alive();
}
