// Thin wrapper around the JSON API.

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data || {};
  }
}

async function call(method, path, body) {
  const init = { method, headers: {} };
  if (body !== undefined) {
    init.headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(`/api/${path}`, init);
  } catch {
    throw new ApiError("Can't reach YourLang. Is  python run.py  still running?", 0);
  }
  let data = {};
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) throw new ApiError(data.error || `Request failed (${res.status})`, res.status, data);
  return data;
}

export const api = {
  bootstrap: (lang) => call("GET", lang ? `bootstrap?lang=${encodeURIComponent(lang)}` : "bootstrap"),
  profiles: () => call("GET", "profiles"),
  saveProfile: (profile) => call("POST", "profiles", profile),
  validateProfile: (profile) => call("POST", "profiles/validate", profile),
  deleteProfile: (id) => call("DELETE", `profiles/${encodeURIComponent(id)}`),
  translate: (code, profile) => call("POST", "translate", { code, profile }),
  convert: (code, from, to) => call("POST", "convert", { code, from, to }),
  examples: (profile, lang) => call("POST", "examples", { profile, lang }),
  files: () => call("GET", "files"),
  file: (id) => call("GET", `files/${id}`),
  saveFile: (file) => call("POST", "files", file),
  deleteFile: (id) => call("DELETE", `files/${id}`),
  run: (code, profile, trace = false) => call("POST", "run", { code, profile, trace }),
  blocks: (profile) => call("POST", "blocks", { profile }),
  lesson: (id, profile, lang) => call("POST", "lesson", { id, profile, lang }),
  check: (id, code, profile, help, lang) => call("POST", "check", { id, code, profile, help, lang }),
  clearProgress: () => call("DELETE", "progress"),
  sendInput: (id, text) => call("POST", `run/${id}/input`, { text }),
  stop: (id) => call("POST", `run/${id}/stop`, {}),
  streamUrl: (id) => `/api/run/${id}/stream`,
};
