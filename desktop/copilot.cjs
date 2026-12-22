const path = require("node:path");
const fs = require("node:fs");

// Resolve from user installations only. A project may contain its own copilot.exe.
function executable() {
  const platform = process.platform;
  const binary = platform === "win32" ? "copilot.exe" : "copilot";
  const roots = [
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "VcodeTools"),
    process.env.APPDATA && path.join(process.env.APPDATA, "npm"),
  ];
  for (const root of roots.filter(Boolean)) {
    if (!path.isAbsolute(root)) continue;
    const file = path.join(root, "node_modules", "@github", "copilot-" + platform + "-" + process.arch, binary);
    if (fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return file;
  }
  throw Error("GitHub Copilot CLI is missing. See README.md for setup.");
}
function available() {
  try { return Boolean(executable()); } catch { return false; }
}
const { spawn } = require("node:child_process");
let runtime, loginProcess;
function options() {
  const workingDirectory = path.join(process.env.LOCALAPPDATA, "VcodeTools", "runtime");
  fs.mkdirSync(workingDirectory, { recursive: true });
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    !/TOKEN|PASSWORD|SECRET|CREDENTIAL|API_KEY|NODE_OPTIONS|NODE_PATH|ELECTRON_RUN_AS_NODE/i.test(key)));
  return { workingDirectory, env, path: executable() };
}
function client() {
  if (runtime) return runtime;
  const opts = options();
  const { CopilotClient, RuntimeConnection } = require(path.join(process.env.LOCALAPPDATA,
    "VcodeTools", "node_modules", "@microsoft", "copilot-sdk"));
  runtime = new CopilotClient({
    mode: "coding-agent",
    runtime: RuntimeConnection.forSpawnedStdio(opts),
    github: { useLoggedInUser: true },
  });
  return runtime;
}
async function stop() {
  loginProcess?.kill();
  const old = runtime;
  runtime = undefined;
  await old?.stop().catch(() => {});
}
async function login() {
  if (loginProcess) throw Error("GitHub sign-in is already running.");
  const opts = options();
  await new Promise((resolve, reject) => {
    const child = spawn(opts.path, ["login", "--web-flow"], {
      windowsHide: true, cwd: opts.workingDirectory, env: opts.env,
      stdio: "ignore", timeout: 180000,
    });
    loginProcess = child;
    child.once("error", () => reject(Error("Could not start GitHub sign-in.")));
    child.once("close", code => code === 0 ? resolve() :
      reject(Error("GitHub sign-in was cancelled or expired. Try again.")));
  }).finally(() => { loginProcess = undefined; });
  await stop();
}
async function catalog(sdk = client()) {
  const auth = await sdk.getAuthStatus();
  if (!auth.isAuthenticated) return { signedIn:false, models:[] };
  const models = await sdk.listModels();
  return { signedIn:true, login:auth.login, models:models.map(m => ({
    id:"Copilot/" + m.id, name:m.name || m.id, policy:m.policy?.state,
  })) };
}
async function infer(run, model, messages, sdk = client()) {
  const { signal, config } = run;
  signal.throwIfAborted();
  const stream = config.stream && !!run.onDelta;
  const system = messages.filter(m => m.role === "system").map(m => m.content).join("\n");
  const conversation = messages.filter(m => m.role !== "system");
  const limit = run.mode === "Complete" ? config.length : config.output;
  const session = await sdk.createSession({
    model, enableConfigDiscovery:false, tools:{availableTools:[]},
    systemMessage:{mode:"replace", content:system + "\nKeep the response within " + limit + " tokens."},
    events:{streaming:stream},
    state:{infiniteSessions:{enabled:false}, memory:{enabled:false},
      enableCrossSessionStore:false, skipEmbeddingRetrieval:true},
  });
  const cancel = () => session.abort().catch(() => {});
  signal.addEventListener("abort", cancel, {once:true});
  let usage;
  try {
    signal.throwIfAborted();
    if (stream) session.on("assistant.message_delta", e => {
      if (!signal.aborted && e.data.deltaContent) run.onDelta(e.data.deltaContent);
    });
    session.on("assistant.usage", ({data}) => {
      usage = { prompt_tokens:data.inputTokens, completion_tokens:data.outputTokens };
    });
    const prompt = conversation.length === 1 ? conversation[0].content :
      "Continue this conversation. Respond to the last message.\n" + JSON.stringify(conversation);
    const response = await session.sendAndWait({prompt}, run.mode === "Complete" ? 20000 : config.minutes * 60000);
    signal.throwIfAborted();
    return { choices:[{message:{content:response?.data.content}}], usage };
  } finally {
    signal.removeEventListener("abort", cancel);
    await session.disconnect().catch(() => {});
    await sdk.deleteSession(session.sessionId).catch(() => {});
  }
}
module.exports = { executable, available, client, login, stop, catalog, infer };
