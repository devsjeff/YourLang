import { build } from "esbuild";
import { readFile, writeFile, copyFile, mkdir, readdir, cp } from "node:fs/promises";
import { createHash } from "node:crypto";
import { loadPyodide } from "pyodide";
import { samples } from "./course.js";

await mkdir("dist/python", { recursive: true });
for (const file of ["style.css", "pip.webp", "valley.webp", "worker.js", "logo.svg"]) {
  await copyFile("learn/" + file, "dist/" + file);
}
for (const file of [
  "pyodide.mjs",
  "pyodide.asm.mjs",
  "pyodide.asm.wasm",
  "python_stdlib.zip",
  "pyodide-lock.json",
]) {
  await copyFile("node_modules/pyodide/" + file, "dist/python/" + file);
}
await copyFile(
  "node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
  "dist/jakarta.woff2",
);
await copyFile("node_modules/@fontsource-variable/plus-jakarta-sans/LICENSE", "dist/jakarta-license.txt");
await copyFile("assets/fonts/jetbrains-mono-latin.woff2", "dist/mono.woff2");
await copyFile("assets/fonts/LICENSE-jetbrains-mono.txt", "dist/mono-license.txt");

// Keep the CPython classroom and its worker together. The game is the homepage.
await copyFile("learn/index.html", "dist/classroom.html");
const game = await readFile("index.html", "utf8");
const page = game.replace("<body>", '<body data-classroom="/classroom.html">');

// The offline copy: every file the game can ask for, and a version that changes when any of them does.
// (Licences are not needed to play, and the big icons are only fetched when the game is installed.)
const offline = ["index.html", "manifest.webmanifest"];
for (const folder of ["src", "assets"]) {
  for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
    const path = (entry.parentPath + "/" + entry.name).replaceAll("\\", "/");
    if (entry.isFile() && !/\.(txt|png)$/.test(path)) offline.push(path);
  }
}
offline.sort();
const hash = createHash("sha256");
for (const path of offline) hash.update(path).update(path === "index.html" ? page : await readFile(path));
const worker = (await readFile("sw.js", "utf8"))
  .replace('const VERSION = "dev";', `const VERSION = "${hash.digest("hex").slice(0, 12)}";`)
  .replace("const FILES = [];", `const FILES = ${JSON.stringify(offline)};`);

for (const dir of ["dist", "dist/play"]) {
  await mkdir(dir, { recursive: true });
  await writeFile(dir + "/index.html", page);
  await writeFile(dir + "/sw.js", worker);
  await copyFile("manifest.webmanifest", dir + "/manifest.webmanifest");
  await cp("src", dir + "/src", { recursive: true });
  await cp("assets", dir + "/assets", { recursive: true });
}

// Reuse the same course, drawing commands, translator and grading rules as the local IDE.
// The sources live in legacy/yourlang; inside Pyodide they are mounted as the `yourlang` package.
const SOURCE = "legacy/";
const files = {};
for (const name of [
  "__init__",
  "spec",
  "profile",
  "lexer",
  "translator",
  "diagnostics",
  "i18n",
  "lessons",
  "sandbox/runner",
]) {
  const path = "yourlang/" + name + ".py";
  files[path] = await readFile(SOURCE + path, "utf8");
}
for (const folder of ["yourlang/presets", "yourlang/lessons_i18n"]) {
  for (const name of await readdir(SOURCE + folder)) {
    const path = folder + "/" + name;
    files[path] = await readFile(SOURCE + path, "utf8");
  }
}
files["engine.py"] = await readFile("learn/engine.py", "utf8");
await writeFile("dist/engine.json", JSON.stringify(files));

const py = await loadPyodide();
for (const [name, content] of Object.entries(files)) {
  if (name.includes("/")) py.FS.mkdirTree(name.slice(0, name.lastIndexOf("/")));
  py.FS.writeFile(name, content);
}
const examples = ['# Try changing this message\nprint("Hello, world!")', ...samples.map((item) => item[1])];
py.globals.set("examples", JSON.stringify(examples));
const course = py.runPython(`
import json
from engine import course
json.dumps(course(json.loads(examples)), ensure_ascii=False)
`);
await writeFile("dist/course.json", course);
await build({
  entryPoints: ["learn/main.js"],
  outfile: "dist/app.js",
  bundle: true,
  minify: true,
  format: "esm",
});
