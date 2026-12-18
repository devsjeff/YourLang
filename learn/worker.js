import { loadPyodide } from "./python/pyodide.mjs";

try {
  const [py, files] = await Promise.all([
    loadPyodide({ indexURL: new URL("./python/", self.location.href).href }),
    fetch("./engine.json").then((r) => r.json()),
  ]);
  for (const [name, content] of Object.entries(files)) {
    if (name.includes("/")) py.FS.mkdirTree(name.slice(0, name.lastIndexOf("/")));
    py.FS.writeFile(name, content);
  }
  const run = py.runPython("from engine import run\nrun");
  self.onmessage = ({ data }) => {
    try {
      self.postMessage(JSON.parse(run(JSON.stringify(data))));
    } catch (error) {
      console.error(error);
      self.postMessage({ error: { title: "Python hit a snag", hint: "Try running a shorter program." } });
    }
  };
  self.postMessage({ ready: true });
} catch (error) {
  console.error(error);
  self.postMessage({ failed: true });
}
