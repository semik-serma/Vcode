const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawnSync } = require("node:child_process");
const userData = fs.mkdtempSync(path.join(os.tmpdir(), "vcode-cache-"));
try {
  const command = process.argv[2] || require("electron");
  const run = spawnSync(
    command,
    [
      ...(process.argv[2] ? [] : ["."]),
      "--smoke",
      "--user-data-dir=" + userData,
    ],
    { stdio: "inherit", timeout: 65000 },
  );
  if (run.error) throw run.error;
  console.log("Electron exit", run.status, run.signal);
  process.exitCode = run.status ?? 1;
} finally {
  fs.rmSync(userData, { recursive: true, force: true, maxRetries: 4 });
}
