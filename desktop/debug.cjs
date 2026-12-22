const path = require("node:path");
const fs = require("node:fs");

function debugCommand(ws, name) {
  if (typeof name !== "string" || !/\.[cm]?js$/i.test(name))
    throw Error("Select a JavaScript file to debug");
  const script = ws.resolve(name);
  if (!fs.statSync(script).isFile()) throw Error("Select a saved script");
  const win = process.platform === "win32";
  const dirs = (process.env.PATH || "").split(path.delimiter);
  if (win && process.env.ProgramFiles)
    dirs.unshift(path.join(process.env.ProgramFiles, "nodejs"));
  for (const dir of dirs) {
    if (!path.isAbsolute(dir)) continue;
    const candidate = path.join(dir, win ? "node.exe" : "node");
    if (!fs.statSync(candidate, { throwIfNoEntry: false })?.isFile()) continue;
    const exe = fs.realpathSync.native(candidate);
    const rel = path.relative(ws.root, exe);
    if (path.isAbsolute(rel) || rel.startsWith(".." + path.sep))
      return [exe, "inspect", "--port=0", script];
  }
  throw Error("Install Node.js 24 on PATH outside the project to debug");
}

module.exports = { debugCommand };
