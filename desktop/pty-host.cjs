const path = require("node:path");
const system = path.join(process.env.SystemRoot || "C:\\Windows", "System32");
const choices = {
  PowerShell: [
    path.join(system, "WindowsPowerShell", "v1.0", "powershell.exe"),
    ["-NoLogo", "-NoProfile"],
  ],
  "Command Prompt": [path.join(system, "cmd.exe"), ["/d"]],
  Bash: ["/bin/bash", ["--noprofile", "--norc"]],
};
let terminal;
function shutdown() {
  if (terminal) {
    const child = terminal;
    terminal = null;
    child.kill();
  }
  process.exit(0);
}
process.once("disconnect", shutdown);
try {
  const [program, args] = ["Node Debug", "GitHub Copilot"].includes(
    process.argv[2],
  )
    ? [process.argv[3], process.argv.slice(4)]
    : choices[process.argv[2]];
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  terminal = require("node-pty").spawn(program, args, {
    cwd: process.cwd(),
    env,
    name: "xterm-256color",
    cols: 90,
    rows: 16,
    useConptyDll: process.platform === "win32",
  });
  let buffered = 0;
  terminal.onData((text) => {
    if (!process.connected) return;
    buffered += text.length;
    if (buffered > 128000) terminal?.pause();
    process.send({ text }, (error) => {
      if (error) return shutdown();
      buffered -= text.length;
      if (buffered < 32000) terminal?.resume();
    });
  });
  terminal.onExit(({ exitCode }) => {
    terminal = null;
    if (process.connected)
      process.send({ text: "" }, () => process.exit(exitCode));
    else process.exit(exitCode);
  });
  process.on("message", ({ action, data }) => {
    if (action === "shutdown") return shutdown();
    if (action === "input") terminal?.write(data);
    if (action === "resize") terminal?.resize(data.cols, data.rows);
  });
} catch (error) {
  if (process.connected)
    process.send({ text: "Cannot start shell: " + error.message }, () =>
      process.exit(1),
    );
  else process.exit(1);
}
