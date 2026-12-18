// Is this a good word for a command? Used by the Word Workshop and the words editor.
import { clean, entryKind, isPythonWord } from "../engine/words.js";
import { t } from "../lib/strings.js";

const FORBIDDEN = /["'#\\\u201c\u201d\u2018\u2019]/;
const KEYWORDS = new Set(["if", "elif", "else", "for", "while", "break", "continue", "pass", "def", "return", "lambda", "class", "import",
  "from", "as", "try", "except", "finally", "raise", "and", "or", "not", "in", "is", "global", "nonlocal", "del", "assert", "with", "True", "False", "None"]);
const ASCII_SYMBOL = /^[!$%&()*+,\-./:;<=>?@[\]^`{|}~]$/;

/**
 * Check one word for the command `py`. `taken` maps other words (in their lookup form) to the command
 * that owns them. Returns "" when fine, otherwise a message in the learner's language.
 */
export function checkWord(py, raw, taken, ci = false) {
  const word = clean(raw);
  if (!word) return t("errEmpty");
  if (FORBIDDEN.test(word)) return t("errBad");
  if (/^\p{Nd}/u.test(word)) return t("errDigit");
  const kind = entryKind(word);
  if (kind === "invalid") return t("errSpaces");
  if (kind === "symbol" && ASCII_SYMBOL.test(word)) return t("errSym", { w: word });
  const key = ci ? word.toLowerCase() : word;
  if (kind !== "symbol" && key !== py && (isPythonWord(key) || KEYWORDS.has(key))) return t("errPy", { w: word });
  const owner = taken.get(key);
  if (owner && owner !== py) return t("errClash", { w: word });
  return "";
}

/** Every word already used by commands other than `except`, as lookup form -> command. */
export function takenWords(words, ci, except = []) {
  const taken = new Map();
  for (const [py, list] of Object.entries(words)) {
    if (except.includes(py)) continue;
    for (const alias of list) taken.set(ci ? alias.toLowerCase() : alias, py);
  }
  return taken;
}
