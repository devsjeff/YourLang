import { EditorState } from "@codemirror/state";
import { EditorView, lineNumbers, keymap, drawSelection, highlightActiveLine } from "@codemirror/view";
import { history, historyKeymap, defaultKeymap, indentWithTab } from "@codemirror/commands";
import { syntaxHighlighting, HighlightStyle, indentUnit, bracketMatching } from "@codemirror/language";
import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { python } from "@codemirror/lang-python";
import { tags } from "@lezer/highlight";
import { esc } from "./ui.js";

const colors = HighlightStyle.define([
  { tag: tags.comment, color: "#9babc5", fontStyle: "italic" },
  { tag: tags.keyword, color: "#c79aff" },
  { tag: [tags.string, tags.special(tags.string)], color: "#75e1bc" },
  { tag: [tags.function(tags.variableName), tags.standard(tags.variableName)], color: "#89c9ff" },
  { tag: [tags.number, tags.bool], color: "#ffba82" },
  { tag: tags.paren, color: "#ffcf71" },
]);

export function mountEditor(parent, source, change, run) {
  return new EditorView({
    parent,
    state: EditorState.create({
      doc: source,
      extensions: [
        lineNumbers(),
        history(),
        drawSelection(),
        highlightActiveLine(),
        bracketMatching(),
        closeBrackets(),
        python(),
        syntaxHighlighting(colors),
        indentUnit.of("    "),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ "aria-label": "Python code", autocapitalize: "off" }),
        EditorView.darkTheme.of(true),
        keymap.of([
          {
            key: "Mod-Enter",
            run: () => {
              run();
              return true;
            },
          },
          ...closeBracketsKeymap,
          ...defaultKeymap,
          ...historyKeymap,
          indentWithTab,
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) change(update.state.doc.toString());
        }),
      ],
    }),
  });
}

// Short guided snippets use a native button for each missing piece.
export function snippet(line, gap) {
  const tokens =
    /#[^\n]*|"[^"]*"|'[^']*'|\b(?:if|for|in|else|elif|while|def|return|break|True)\b|\b\w+(?=\()|[()]|\b\d+\b|⟐/g;
  let result = "";
  let from = 0;
  for (const match of line.matchAll(tokens)) {
    const token = match[0];
    result += esc(line.slice(from, match.index));
    const style = token.startsWith("#")
      ? "comment"
      : /^['"]/.test(token)
        ? "string"
        : /^[()\d]/.test(token)
          ? "number"
          : line[match.index + token.length] === "("
            ? "call"
            : "keyword";
    result += token === "⟐" ? gap : `<span class="${style}">${esc(token)}</span>`;
    from = match.index + token.length;
  }
  return result + esc(line.slice(from));
}
