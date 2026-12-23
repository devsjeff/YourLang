// What a line of Python does, as a picture and a few spoken words, for a child who cannot read yet.
// No screen code here, so the tests can check every line of every level.
import { animalIn } from "./animals.js";

const MOVES = { right: "➡️", left: "⬅️", up: "⬆️", down: "⬇️", jump: "🦘", clap: "👏", spin: "🌀" };
const DRAW = {
  forward: ["✏️", null, "fd"], turn_right: ["↪️", null, "rt"], turn_left: ["↩️", null, "rt"], backward: ["🔙", "hBack"],
  pen_color: ["🖍️", "hColour"], circle: ["⭕", "hCircle"], dot: ["⚫", "hDot"],
};

/**
 * { mark, key, n, piece, animal } for one line, or null if there is nothing to say about it.
 * `key` names a sentence in WORDS ({n} filled with `n`); otherwise `piece` names one in PIECES.
 */
export function explain(line) {
  const code = String(line).trim();
  const as = (mark, key, n = "", more) => ({ mark, key, n, ...more });
  let m;
  if (!code) return null;
  if ((m = /^print\((.*)\)$/.exec(code))) {
    const word = /^"([^"]*)"$/.exec(m[1])?.[1];
    return word ? as("📣", "hSay", word, { animal: animalIn(word) }) : as("📣", "hSayIt");
  }
  if ((m = /^for \w+ in range\((\d+)\):$/.exec(code))) return as(`🔁${m[1]}`, "hRepeat", m[1]);
  if (/^for \w+ in range\(/.test(code)) return as("🔁", "hAgain");
  if (/^for /.test(code)) return as("🔁", "hEach");
  if (/^while /.test(code)) return as("🔄", "hWhile");
  if (/^if /.test(code)) return as("❓", "hIf");
  if (/^elif |^\? /.test(code)) return as("❓", "hElif");
  if (/^else\b/.test(code)) return as("🔀", "hElse");
  // a name not picked yet shows as "?": the picture is still right, the name is just left out
  if ((m = /^def (\w+|\?)\(/.exec(code))) return as("✨", "hDef", m[1].replace("?", ""));
  if (/^return\b/.test(code)) return as("📤", "hReturn");
  if (/^import /.test(code)) return as("🧰", "hImport");
  if ((m = /^(\w+)\.append\(/.exec(code))) return as("➕", "hAdd");
  if ((m = /^(\w+)(\[[^\]]*\])?\s*=(?!=)\s*(.*)$/.exec(code))) {
    return /\binput\(/.test(m[3]) ? as("🎤", "hAsk") : as("📦", "hBox", m[1]);
  }
  if ((m = /^(\w+|\?)\((.*)\)$/.exec(code))) {
    if (MOVES[m[1]]) return { mark: MOVES[m[1]], piece: m[1], n: "" };
    if (DRAW[m[1]]) {
      const [mark, key, piece] = DRAW[m[1]];
      return key ? as(mark, key) : { mark, piece, n: "" };
    }
    return as("▶️", "hCall", m[1].replace("?", ""));
  }
  return null;
}
