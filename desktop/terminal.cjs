const path = require("node:path");
function createTerminal(emit, load = () => require("node-pty")) {
  let child;
  function close() {
    const old = child;
    child = null;
    if (old) old.kill();
  }
  function handle(action, data, cwd) {
    if (action === "close") return close();
    if (action === "open") {
      if (child) return;
      const win = process.platform === "win32";
      const shell = win
        ? path.join(
            process.env.SystemRoot || "C:\\Windows",
            "System32",
            "WindowsPowerShell",
            "v1.0",
            "powershell.exe",
          )
        : "/bin/bash";
      const env = Object.fromEntries(
        Object.entries(process.env).filter(
          ([k]) =>
            !/KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL|ELECTRON_RUN_AS_NODE|NODE_OPTIONS/i.test(
              k,
            ),
        ),
      );
      const proc = load().spawn(
        shell,
        win ? ["-NoLogo", "-NoProfile"] : ["--noprofile", "--norc"],
        { name: "xterm-256color", cols: 90, rows: 16, cwd, env },
      );
      child = proc;
      proc.onData((text) => {
        if (child === proc) emit({ text });
      });
      proc.onExit(({ exitCode }) => {
        if (child === proc) {
          child = null;
          emit({ exitCode });
        }
      });
      return;
    }
    if (!child) return;
    if (
      action === "input" &&
      typeof data === "string" &&
      data.length <= 1048576
    )
      child.write(data);
    if (
      action === "resize" &&
      [data.cols, data.rows].every(
        (n) => Number.isInteger(n) && n >= 2 && n <= 1000,
      )
    )
      child.resize(data.cols, data.rows);
  }
  return { handle, close };
}
module.exports = { createTerminal };
