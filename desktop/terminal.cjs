const path = require("node:path");
const { fork } = require("node:child_process");
function createTerminal(emit) {
  const sessions = new Map();
  const closing = new Set();
  function end(id) {
    const child = sessions.get(id);
    sessions.delete(id);
    if (!child) return;
    const done = new Promise((resolve) => {
      const timeout = setTimeout(() => child.kill(), 3000);
      child.once(child.pid ? "exit" : "close", () => {
        clearTimeout(timeout);
        resolve();
      });
      if (child.connected) child.send({ action: "shutdown" });
    });
    closing.add(done);
    done.then(() => closing.delete(done));
  }
  function close() {
    for (const id of sessions.keys()) end(id);
    return Promise.all(closing);
  }
  function handle(action, data, cwd, id = "default", workspace) {
    if (typeof id !== "string" || !/^[a-z0-9-]{1,64}$/i.test(id))
      throw Error("Invalid terminal id");
    const child = sessions.get(id);
    if (action === "close") return end(id);
    if (action === "open") {
      if (child) return;
      if (sessions.size >= 8)
        throw Error("Close a terminal before opening another");
      const win = process.platform === "win32";
      const shell = data?.shell || (win ? "PowerShell" : "Bash");
      const args = [shell];
      const debug = shell === "Node Debug";
      if (debug || shell === "GitHub Copilot") {
        const command = debug
          ? require("./debug.cjs").debugCommand(workspace, data.file)
          : [
              require("./copilot.cjs").executable(),
              ...(data.login === true ? ["login"] : []),
            ];
        if (!path.isAbsolute(command[0]))
          throw Error("Expected absolute executable path");
        const { dialog } = require("electron");
        const answer = dialog.showMessageBoxSync({
          type: "warning",
          message: debug
            ? "Debug this JavaScript file?"
            : "Start GitHub Copilot CLI?",
          detail:
            command.map((arg) => JSON.stringify(arg)).join(" ") +
            "\n\nFolder: " +
            cwd +
            "\n\nOnly proceed if you trust this folder. This process has your OS permissions." +
            (debug
              ? " Node opens a local inspector port."
              : " Copilot uses its own cloud access and approval settings."),
          buttons: ["Cancel", "Start"],
          defaultId: 0,
          cancelId: 0,
        });
        if (answer !== 1) throw Error("Launch cancelled");
        args.push(...command);
      } else if (
        !(win ? ["PowerShell", "Command Prompt"] : ["Bash"]).includes(shell)
      )
        throw Error("Unsupported shell");
      const env = Object.fromEntries(
        Object.entries(process.env).filter(
          ([key]) =>
            !/KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL|NODE_OPTIONS|NODE_PATH/i.test(
              key,
            ),
        ),
      );
      // ConPTY can retain native workers after a shell exits. Bound each to one helper.
      const proc = fork(path.join(__dirname, "pty-host.cjs"), args, {
        cwd,
        stdio: ["ignore", "ignore", "ignore", "ipc"],
        env: { ...env, ELECTRON_RUN_AS_NODE: "1" },
        windowsHide: true,
        execArgv: [],
      });
      sessions.set(id, proc);
      proc.on("message", (event) => {
        if (sessions.get(id) === proc) emit({ id, ...event });
      });
      proc.on("error", (error) => {
        if (sessions.get(id) !== proc) return;
        emit({ id, text: "Terminal error: " + error.message });
        end(id);
      });
      proc.on("exit", (code) => {
        if (sessions.get(id) !== proc) return;
        sessions.delete(id);
        emit({ id, exitCode: code ?? 1 });
      });
      return;
    }
    if (!child?.connected) return;
    const input =
      action === "input" && typeof data === "string" && data.length <= 1048576;
    const resize =
      action === "resize" &&
      [data?.cols, data?.rows].every(
        (n) => Number.isInteger(n) && n >= 2 && n <= 1000,
      );
    if (!input && !resize) throw Error("Invalid terminal operation");
    child.send({ action, data });
  }
  return { handle, close };
}
module.exports = { createTerminal };
