const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const { Workspace } = require("../desktop/workspace.cjs");
const { Engine } = require("../desktop/engine.cjs");
const { defaults } = require("../desktop/provider.cjs");
const {
  complete,
  prepareCompletion,
  completionTarget,
} = require("../desktop/completion.cjs");
const { readStream } = require("../desktop/stream.cjs");
const { createTerminal } = require("../desktop/terminal.cjs");

test("large text opens read-only and stays outside model file tools", t=>{
  const {ws}=fixture(t)
  const text='x'.repeat(1024*1024+1)
  fs.writeFileSync(path.join(ws.root,'large.txt'),text)
  const opened=ws.openDocument('large.txt')
  assert.equal(opened.readOnly,true)
  assert.equal(opened.text,text)
  assert.throws(()=>ws.read('large.txt'),/1 MiB/)
})

test("provider errors remain actionable and a failed request releases its reservation",async t=>{
  const {engine,ws}=fixture(t)
  let status=401
  t.mock.method(global,'fetch',async()=>new Response('',{status,headers:{'retry-after':'8'}}))
  await assert.rejects(engine.start({mode:'Ask',id:'test',text:'question'}),/401/)
  status=429
  await assert.rejects(engine.start({mode:'Ask',id:'test',text:'question'}),/Retry in 8/)
  assert.equal(engine.ledger.reserved.size,0)
  assert.equal(ws.list('usage').filter(row=>row.failed).length,2)
})

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "vcode-ide-"));
  const ws = new Workspace(root, ":memory:");
  t.after(() => {
    ws.db.close();
    fs.rmSync(root, { recursive: true, force: true });
  });
  const config = {
    ...defaults,
    model: "Local/test",
    autocomplete: true,
    models: { Complete: "Local/inline" },
  };
  config.completionConsent = completionTarget(config);
  const events = [];
  const engine = new Engine(
    ws,
    config,
    (event) => events.push(event),
    async () => "once",
  );
  const input = {
    name: "code.js",
    language: "javascript",
    imports: 'import a from "./a"',
    prefix: "const sum = ",
    suffix: "\nconsole.log(sum)",
    id: "inline",
  };
  return { ws, engine, events, config, input };
}
test("inline authorization excludes ignored files and secret-bearing snippets", (t) => {
  const { ws, config, input } = fixture(t);
  fs.writeFileSync(path.join(ws.root, ".vcodeignore"), "omit/**");
  for (const name of ["omit/code.js", "../file", ".env", ".env.local"])
    assert.throws(() => prepareCompletion(ws, config, { ...input, name }));
  for (const prefix of [
    'const apiKey = "abc1234"',
    'access_token: "12345"',
    "Bearer sampletoken",
    "-----BEGIN PRIVATE KEY-----",
  ])
    assert.throws(
      () => prepareCompletion(ws, config, { ...input, prefix }),
      /sensitive/,
    );
  config.models.Complete = "Local/replacement";
  assert.throws(() => prepareCompletion(ws, config, input), /Enable/);
});
test("inline requests honor model override, attached declarations and completion budget", async (t) => {
  const { engine, ws, input } = fixture(t);
  ws.change("a.js", null, "export function add(a,b) {\n return a+b\n}", {});
  t.mock.method(global, "fetch", async (url, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.model, "inline");
    assert.equal(body.max_tokens, 128);
    assert.match(body.messages[1].content, /export function add/);
    assert.doesNotMatch(body.messages[1].content, /return a/);
    return Response.json({
      choices: [{ message: { content: "add(1,2)" }, finish_reason: "length" }],
    });
  });
  assert.equal(
    await complete(engine, { ...input, related: ["a.js"] }),
    "add(1,2)",
  );
  assert.equal(ws.list("usage")[0].mode, "Complete");
  assert.equal(engine.runs.size, 0);
});
test("Ollama FIM uses the authorized loopback origin and suffix", async (t) => {
  const { engine, input, config } = fixture(t);
  config.ollamaFim = true;
  config.completionConsent = completionTarget(config);
  t.mock.method(global, "fetch", async (url, options) => {
    assert.equal(String(url), "http://127.0.0.1:11434/api/generate");
    assert.equal(JSON.parse(options.body).suffix, input.suffix);
    return Response.json({
      response: "1+2",
      eval_count: 2,
      prompt_eval_count: 5,
    });
  });
  assert.equal(await complete(engine, input), "1+2");
  assert.equal(engine.ws.list("usage")[0].total, 7);
});
test("stream handles split UTF-8 and usage after finish", async () => {
  const encoded = Buffer.from(
    'data: {"choices":[{"delta":{"content":"नेपाल"}}]}\r\n\r\ndata: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\ndata: {"choices":[],"usage":{"total_tokens":12}}\n\ndata: [DONE]\n',
  );
  const stream = new ReadableStream({
    start(c) {
      for (const b of encoded) c.enqueue(Uint8Array.of(b));
      c.close();
    },
  });
  const chunks = [];
  const parsed = await readStream(new Response(stream), (s) => chunks.push(s));
  assert.deepEqual(chunks, ["नेपाल"]);
  assert.equal(parsed.usage.total_tokens, 12);
  await assert.rejects(
    readStream(new Response('data: {"choices":[]}')),
    /ended/,
  );
});
test("simple chat streams without automatic project data", async (t) => {
  const { ws, engine, config, events } = fixture(t);
  config.strict = false;
  ws.change("README.md", null, "private fixture", {});
  t.mock.method(global, "fetch", async (_, opts) => {
    assert.doesNotMatch(opts.body, /private fixture/);
    assert.equal(JSON.parse(opts.body).stream, true);
    return new Response(
      'data: {"choices":[{"delta":{"content":"Hi"},"finish_reason":"stop"}]}\n\n',
      { headers: { "content-type": "text/event-stream" } },
    );
  });
  const response = await engine.start({
    mode: "Ask",
    id: "simple",
    simple: true,
    text: "hello",
  });
  assert.equal(response.answer, "Hi");
  assert.equal(events.find((e) => e.delta)?.delta, "Hi");
});
test("workspace search and folder actions preserve scope and existing targets", async (t) => {
  const { ws } = fixture(t);
  ws.createFolder("demo");
  assert.deepEqual(ws.index().folders, ["demo"]);
  ws.change("demo/file.txt", null, "hello\nfound here", {});
  ws.rename("demo", "src");
  assert.throws(() => ws.rename("src/file.txt", "src"), /exists/);
  assert.throws(() => ws.rename("src", "../escape"));
  assert.throws(() => ws.createFolder(".git"));
  const matches = await ws.search("found", new AbortController().signal);
  assert.equal(matches[0].line, 2);
  assert.equal(matches[0].name, "src/file.txt");
});
test(
  "two PTY sessions route real commands and exit independently",
  { timeout: 25000 },
  async (t) => {
    const outputs = { one: "", two: "" };
    const exits = [];
    let finish;
    const done = new Promise((resolve) => (finish = resolve));
    const terminal = createTerminal(({ id, text, exitCode }) => {
      if (text) outputs[id] += text;
      if (exitCode != null) exits.push(id);
      if (exits.length === 2) finish();
    });
    t.after(() => terminal.close());
    const win = process.platform === "win32";
    terminal.handle("open", null, os.tmpdir(), "one");
    terminal.handle(
      "open",
      { shell: win ? "Command Prompt" : "Bash" },
      os.tmpdir(),
      "two",
    );
    terminal.handle(
      "input",
      win
        ? "Write-Output ('first-' + (7*11))\rexit\r"
        : "echo first-$((7*11))\rexit\r",
      null,
      "one",
    );
    terminal.handle(
      "input",
      win ? "set /a 913+780\rexit\r" : "echo $((913+780))\rexit\r",
      null,
      "two",
    );
    await done;
    assert.match(outputs.one, /first-77/);
    assert.match(outputs.two, /1693/);
    assert.doesNotMatch(outputs.two, /first-77/);
  },
);
