const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { fork } = require("node:child_process");
const { debugCommand } = require("../desktop/debug.cjs");
const { Workspace } = require("../desktop/workspace.cjs");

test(
  "Node debug uses a separate argv slot for the saved script and stops on entry",
  { timeout: 25000 },
  async (t) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "vcode-debug-"));
    const ws = new Workspace(root, ":memory:");
    t.after(() => {
      ws.db.close();
      fs.rmSync(root, { recursive: true, force: true, maxRetries: 4 });
    });
    const file = "example with spaces & symbols.cjs";
    fs.writeFileSync(
      path.join(root, file),
      "const total = 6 * 7;\nconsole.log('calculated', total);\n",
    );
    assert.throws(() => debugCommand(ws, "../escape.js"));
    assert.throws(() => debugCommand(ws, "file.txt"));
    const args = debugCommand(ws, file);
    assert.deepEqual(args.slice(1), [
      "inspect",
      "--port=0",
      path.join(root, file),
    ]);
    const helper = fork(
      require.resolve("../desktop/pty-host.cjs"),
      ["Node Debug", ...args],
      {
        cwd: root,
        execArgv: [],
        windowsHide: true,
        stdio: ["ignore", "ignore", "ignore", "ipc"],
      },
    );
    let output = "";
    let paused = false;
    let stopping = false;
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => helper.kill(), 19000);
      helper.on("error", reject);
      helper.on("message", ({ text }) => {
        output += text;
        if (!paused && /Break on start/.test(output)) {
          paused = true;
          helper.send({ action: "input", data: "cont\r" });
        }
        if (!stopping && helper.connected && /calculated 42/.test(output)) {
          stopping = true;
          helper.send({ action: "shutdown" });
        }
      });
      helper.on("exit", () => {
        clearTimeout(timer);
        resolve();
      });
    });
    assert.ok(paused, output);
    assert.match(output, /calculated 42/);
  },
);
