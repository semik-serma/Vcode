const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { Workspace } = require("../desktop/workspace.cjs");
const { Engine } = require("../desktop/engine.cjs");
const { defaults, endpoint, Ledger } = require("../desktop/provider.cjs");
function setup(t, options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "vcode-test-"));
  fs.writeFileSync(path.join(root, "demo.js"), "original");
  const ws = new Workspace(root, ":memory:");
  t.after(() => {
    ws.db.close();
    fs.rmSync(root, { recursive: true, force: true });
  });
  const config = { ...defaults, model: "Local/test", ...options };
  const engine = new Engine(
    ws,
    config,
    () => {},
    async () => "once",
  );
  const input = { id: "run", mode: "Agent", text: "edit", files: ["demo.js"] };
  function script(...actions) {
    engine.ledger.complete = async () => JSON.stringify(actions.shift());
  }
  return { ws, engine, input, script, root };
}
const write = { action: "write", path: "demo.js", content: "new" };
const finish = { action: "finish", report: "report" };
test("deny traversal, credentials, ignored paths, hardlinks and Windows streams", (t) => {
  const { ws, root } = setup(t);
  fs.writeFileSync(path.join(root, ".vcodeignore"), "private/\n*.log");
  fs.linkSync(path.join(root, "demo.js"), path.join(root, "alias"));
  for (const name of [
    "../x",
    "/x",
    ".env.dev",
    ".GIT/config",
    "x:y",
    "a\\b",
    "private/data",
    "server.log",
    "alias",
    "con.txt",
    "foo.",
    "a//b",
  ])
    assert.throws(() => ws.read(name), name);
});

test("loopback provider carries an approved write and test command through verification", async (t) => {
  const http = require("node:http");
  const { engine, input, ws } = setup(t, { strict: false });
  const actions = [
    write,
    { action: "verify", command: 'node -e "process.exit(0)"' },
    finish,
  ];
  const requests = [];
  const server = http.createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    requests.push(JSON.parse(body));
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        choices: [{ message: { content: JSON.stringify(actions.shift()) } }],
      }),
    );
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  engine.config.url = "http://127.0.0.1:" + server.address().port + "/v1";
  const approvals = [];
  engine.approve = async (request) => {
    approvals.push(request.operation);
    return "once";
  };
  const result = await engine.start(input);
  assert.equal(result.verified, true);
  assert.equal(ws.read("demo.js"), "new");
  assert.equal(requests.length, 3);
  assert.match(requests[2].messages.at(-1).content, /"code":0/);
  assert.equal(approvals.at(-1), "Run unrestricted shell command");
  assert.equal(ws.list("usage").length, 3);
  assert.equal(ws.list("usage")[0].total, null);
});
test("team merges are one-use operations subject to backend permissions", async (t) => {
  const { engine, input, script, ws } = setup(t);
  script(write, finish);
  const { drafts } = await engine.start({
    ...input,
    team: { name: "Frontend" },
  });
  engine.config.preset = "Read only";
  assert.throws(() => engine.merge(drafts[0].token), /denied/);
  engine.config.preset = "Supervised";
  engine.merge(drafts[0].token);
  assert.equal(ws.read("demo.js"), "new");
  assert.throws(() => engine.merge(drafts[0].token), /denied/);
});
test("checkpoints protect subsequent edits and support recovery without git", (t) => {
  const { ws } = setup(t);
  ws.change("demo.js", "original", "new", { title: "edit" });
  const [row] = ws.list("history");
  assert.equal(row.pending, false);
  assert.throws(() => ws.change("demo.js", "original", "lost", {}), /Conflict/);
  ws.change("demo.js", "new", "developer edit", {});
  assert.throws(() => ws.restore(row.id, "new"), /Refresh/);
  ws.restore(row.id, "developer edit");
  assert.equal(ws.read("demo.js"), "original");
  assert.equal(ws.list("history")[0].before, "developer edit");
  ws.change("src/new.js", null, "file", {});
  ws.restore(ws.list("history")[0].id, "file");
  assert.equal(ws.read("src/new.js"), null);
});
test("read-only paths never dispatch a model-supplied write", async (t) => {
  const { engine, input, ws, script } = setup(t);
  script(write, write, write);
  await engine.start({ ...input, mode: "Ask" });
  await engine.start({ ...input, mode: "Debug" });
  await assert.rejects(
    engine.start({ ...input, mode: "Plan" }),
    /invalid plan/,
  );
  assert.equal(ws.read("demo.js"), "original");
  assert.equal(ws.list("history").length, 0);
});
test("strict context denies reads, writes and execution outside the allowed actions", async (t) => {
  const { engine, input, script } = setup(t);
  for (const action of [
    { action: "read", path: "other.js" },
    { ...write, path: "other.js" },
    { action: "command", command: "echo hello" },
  ]) {
    script(action);
    await assert.rejects(engine.start(input), /denied|outside/);
  }
});
test("supervised denial prevents a write", async (t) => {
  const { engine, input, script, ws } = setup(t);
  engine.approve = async (request) =>
    request.operation.startsWith("Write") ? "deny" : "once";
  script(write);
  await assert.rejects(engine.start(input), /denied/);
  assert.equal(ws.read("demo.js"), "original");
});
test("agent checkpoints edits and distinguishes a write from successful tests", async (t) => {
  const { engine, input, script, ws } = setup(t);
  script(write, finish);
  const result = await engine.start(input);
  assert.equal(result.verified, false);
  assert.equal(ws.read("demo.js"), "new");
  assert.equal(ws.list("history")[0].session, input.id);
});
test("agent stops before acting on a late response", async (t) => {
  const { engine, input, ws } = setup(t);
  engine.ledger.complete = async () => {
    engine.stop();
    return JSON.stringify(write);
  };
  await assert.rejects(engine.start(input), /abort/i);
  assert.equal(ws.read("demo.js"), "original");
});
test("team proposals stay isolated and stale merges fail", async (t) => {
  const { engine, input, script, ws } = setup(t);
  script(write, finish);
  const result = await engine.start({ ...input, team: { name: "Review" } });
  assert.equal(ws.read("demo.js"), "original");
  ws.change("demo.js", "original", "mine", {});
  assert.throws(() => engine.merge(result.drafts[0].token), /Conflict/);
});
test("Local Only rejects cloud endpoints, redirects to nonloopback hosts and URL credentials", () => {
  for (const url of [
    "http://localhost.example.com",
    "https://localhost@remote.test",
    "http://user@localhost",
    "file:///etc",
  ])
    assert.throws(() => endpoint({ url }, "Local"));
  assert.throws(() => endpoint(defaults, "OpenAI"), /Local Only/);
});
test("reservations prevent concurrent overspend and usage records reflect response", async (t) => {
  const { ws, engine } = setup(t, {
    daily: 0.003,
    prices: { "Local/test": { input: 1, output: 1 } },
  });
  const ledger = new Ledger(ws);
  let resolve;
  t.mock.method(global, "fetch", () => new Promise((r) => (resolve = r)));
  const run = {
    config: engine.config,
    id: "1",
    signal: new AbortController().signal,
    tokens: 50000,
    used: 0,
    mode: "Ask",
  };
  const first = ledger.complete(run, []);
  await assert.rejects(ledger.complete({ ...run, id: "2" }, []), /budget/);
  resolve({
    ok: true,
    json: async () => ({
      choices: [{ message: { content: "ok" } }],
      usage: { prompt_tokens: 3, completion_tokens: 2 },
    }),
  });
  await first;
  assert.equal(ws.list("usage")[0].total, 5);
  assert.equal(ws.list("usage")[0].cost, 0.000005);
});

test("TXT edits keep BOM and byte order", (t) => {
  const { ws, root } = setup(t);
  for (const type of ["utf8", "utf16le", "utf16be"]) {
    const encode = (s) =>
      type === "utf16be"
        ? Buffer.from(s, "utf16le").swap16()
        : Buffer.from(s, type);
    const file = path.join(root, "notes.TXT");
    const old = "\ufeffनमस्ते",
      next = old + " Vcode";
    fs.writeFileSync(file, encode(old));
    assert.equal(ws.read("notes.TXT"), old);
    ws.change("notes.TXT", old, next, {});
    assert.deepEqual(fs.readFileSync(file), encode(next));
  }
});
test("Preview bytes use the workspace boundary and stay outside text tools", (t) => {
  const { ws, root } = setup(t);
  const bytes = Buffer.from("%PDF-1.7\0");
  fs.writeFileSync(path.join(root, "doc.pdf"), bytes);
  assert.deepEqual(ws.previewBytes("doc.pdf"), bytes);
  assert.throws(() => ws.read("doc.pdf"));
  assert.throws(() => ws.previewBytes("../doc.pdf"));
  assert.throws(() => ws.previewBytes("demo.js"));
});
