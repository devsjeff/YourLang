// Small playable steps before Robot Beach. Use the same interpreter as the larger puzzles.
import { clean, compileProfile, fromPython, toPython } from "../engine/words.js";
import { mergeWords } from "../lib/store.js";
import { t } from "../lib/strings.js";
import { checkWord, takenWords } from "./wordcheck.js";
import { blocksToPython, playProgram } from "./world.js";

export const SHOW = { en: "show", hi: "दिखाओ", hn: "dikhao", zh: "显示", es: "mostrar", fr: "afficher", ar: "اعرض", ru: "показать" };

export const firstLevels = [
  { grid: ["P.*"], dir: "E", goal: { stars: true } },
  { grid: ["P*"], dir: "E", goal: { stars: true, say: true } },
  { grid: ["P"], dir: "E", goal: { say: true } },
];

export async function runSteps(step, commands, greeting) {
  const blocks = commands.map(k => k === "say" ? { k, text: greeting } : { k });
  return playProgram(firstLevels[step], blocksToPython(blocks));
}

// Never interpolate a learner's word into the program we execute. Verify that the
// two spellings round-trip, including quotes, before enabling the run button.
export function greetingCode(base, raw, message) {
  const word = clean(raw);
  const ci = !!base.options.case_insensitive;
  const error = checkWord("print", word, takenWords(base.words, ci, ["print"]), ci);
  if (error) return { error };
  const words = { ...base.words, ...mergeWords(base.words, { print: word }) };
  const profile = compileProfile({ ...base, words });
  const python = blocksToPython([{ k: "say", text: message }]);
  const mine = fromPython(python, profile);
  if (toPython(mine, profile) !== python) return { error: t("errSpaces") };
  return { word, mine, python };
}
