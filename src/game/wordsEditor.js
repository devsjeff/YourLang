// "My words": every Python word, with the learner's own word(s) for it.
import { compileProfile, validateProfile, clean, PYTHON_WORDS } from "../engine/words.js";
import { sfx } from "../lib/sound.js";
import { h, ico, sheet, toast } from "../lib/dom.js";
import { t } from "../lib/strings.js";
import { customData, me, presetForLang, save } from "../lib/store.js";
import spec from "../data/spec.js";

export function openWordsEditor(onSave = () => {}) {
  const base = presetForLang();
  const current = customData();
  const inputs = new Map();
  const status = h("p", { class: "note-box", text: t("wordsHelp") });
  const lists = spec.categories.map((cat) => {
    const words = PYTHON_WORDS.filter((w) => w.cat === cat.id);
    return h("details", { class: "wcat", open: cat.id === "drawing" || null },
      h("summary", {}, h("b", { text: cat.label }), h("span", { class: "small muted", text: ` ${words.length}` })),
      words.map((w) => {
        const input = h("input", { class: "wordin small", value: (current.words[w.py] || []).join(", "), placeholder: w.py, "aria-label": w.py, spellcheck: "false", autocomplete: "off", dir: "auto" });
        inputs.set(w.py, input);
        return h("label", { class: "wrow" }, h("code", { class: "pyword", dir: "ltr", text: w.py }), input);
      }));
  });

  const gather = () => {
    const words = {};
    for (const [py, input] of inputs) {
      const list = input.value.split(/[,，、]/).map(clean).filter(Boolean);
      if (list.length) words[py] = [...new Set(list)].slice(0, 6);
    }
    return words;
  };

  const save_ = h("button", { class: "btn go block", type: "button", onclick: () => {
    const words = gather();
    const profile = compileProfile({ ...base, id: "mine", words });
    const issues = validateProfile(profile);
    inputs.forEach((i) => i.classList.remove("bad"));
    if (issues.length) {
      issues.forEach((i) => inputs.get(i.py)?.classList.add("bad"));
      status.textContent = `${t("wordsFix", { n: issues.length })}: ${issues.slice(0, 3).map((i) => `${i.word} (${i.message})`).join(" · ")}`;
      status.classList.add("bad");
      sfx.oops();
      return;
    }
    // keep only what differs from the learner's language pack
    const overrides = {};
    for (const [py, list] of Object.entries(words)) if (JSON.stringify(list) !== JSON.stringify(base.words[py] || [])) overrides[py] = list;
    me.custom = { name: me.custom?.name || base.native || "My language", color: me.custom?.color || "#ff6a55", words: overrides };
    save(); sfx.done(); toast(t("wordsSaved")); s.close(); onSave();
  } }, h("span", { html: ico("check") }), t("done"));

  const s = sheet(h("div", { class: "stack words-editor" },
    h("h2", { class: "display center", text: t("myWords") }), status, h("div", { class: "wlists" }, lists),
    save_, h("button", { class: "btn ghost block", type: "button", onclick: () => s.close() }, t("close"))));
}

