const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const run = promisify(execFile);

async function status(ws) {
  try {
    const { stdout } = await run(
      "git",
      [
        "--no-optional-locks",
        "-c",
        "core.fsmonitor=false",
        "status",
        "--branch",
        "--porcelain=v1",
        "-z",
        "--no-renames",
        "--untracked-files=all",
        "--",
        ".",
      ],
      { cwd: ws.root, windowsHide: true, timeout: 6000, maxBuffer: 2_000_000 },
    );
    const [head, ...entries] = stdout.split("\0");
    const branch = head
      .slice(3)
      .split("...")[0]
      .replace(/^No commits yet on /, "");
    const changes = [];
    for (const entry of entries) {
      if (!entry) continue;
      const name = entry.slice(3);
      try {
        ws.resolve(name);
      } catch {
        continue;
      }
      changes.push({ name, code: entry.slice(0, 2).trim() });
    }
    return { branch, changes };
  } catch (error) {
    return {
      changes: [],
      error: error.stderr?.includes("not a git repository")
        ? "No Git repository"
        : "Git status unavailable",
    };
  }
}
module.exports = { status };
