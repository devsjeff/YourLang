import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { loadPyodide } from "pyodide";
import { curriculum } from "./course.js";

for (const dir of ["dist", "dist/play"]) {
  const html = await readFile(dir + "/index.html", "utf8");
  assert.match(html, /data-classroom="\/classroom.html"/);
  assert.match(html, /src="src\/main.js"/);
  for (const file of ["src/main.js", "src/styles/island.css", "assets/island.webp", "assets/pip.webp"]) {
    assert.ok((await readFile(dir + "/" + file)).length > 0);
  }
}
assert.match(await readFile("dist/classroom.html", "utf8"), /src="app.js"/);

const data = JSON.parse(await readFile("dist/course.json", "utf8"));
const files = JSON.parse(await readFile("dist/engine.json", "utf8"));
const py = await loadPyodide();
for (const [name, content] of Object.entries(files)) {
  if (name.includes("/")) py.FS.mkdirTree(name.slice(0, name.lastIndexOf("/")));
  py.FS.writeFile(name, content);
}
const execute = py.runPython("from engine import run\nrun");
function run(source, settings) {
  return JSON.parse(execute(JSON.stringify({ source, ...settings })));
}
for (const lang of ["en", "hi", "zh"]) {
  const levels = curriculum(data, lang).flatMap((topic) => topic.levels);
  assert.equal(levels.length, 42);
  for (const lesson of levels) {
    let answer = lesson.solution;
    if (lesson.parts) {
      assert.equal(lesson.parts.length, 2, lesson.id);
      assert.equal((lesson.parts[0].match(/"/g) || []).length % 2, 0, lesson.id);
      assert.ok(
        lesson.options.some((token) => lesson.parts.join(token) === answer),
        lesson.id,
      );
    }
    if (lesson.kind === "order") answer = lesson.options.join("\n");
    const result = run(answer, { lesson, lang });
    assert.ok(result.passed, lesson.id + " " + JSON.stringify(result).slice(0, 400));
    assert.ok(!run("", { lesson, lang }).passed, lesson.id + " should reject empty code");
  }
  console.log(lang, levels.length, "lesson checks passed");
}
assert.equal(run('print("Hi")').output, "Hi\n");
assert.equal(run('print(input("Name?"))').question, "Name?");
assert.equal(run("print(input())", { answers: ["Pip"] }).output, "Pip\n");
assert.equal(run('छापो("Hi")', { profile: "hindi" }).output, "Hi\n");
assert.equal(run('prnt("Hello")').error.suggestion, "print");
assert.ok(run("import js").error);
assert.ok(run("while True").error);
for (const [profile, examples] of Object.entries(data.examples)) {
  for (const source of examples) {
    const result = run(source, { profile, answers: ["7"] });
    assert.ok(!result.error, profile + " " + JSON.stringify(result.error));
    assert.ok(result.output || result.strokes?.length, profile + " has an empty example");
  }
}
console.log("Playground, translation and error checks passed");
