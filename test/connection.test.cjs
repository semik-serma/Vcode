const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const keys = require("../desktop/keys.cjs");
const {
  defaults,
  route,
  discover,
  Ledger,
} = require("../desktop/provider.cjs");
const { createTerminal } = require("../desktop/terminal.cjs");
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vcode-credentials-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  keys.setup(dir, {
    isEncryptionAvailable: () => true,
    encryptString: (s) => Buffer.from(s).reverse(),
    decryptString: (b) => b.reverse().toString(),
  });
  return dir;
}
for (const [provider, host] of Object.entries({
  NVIDIA: "integrate.api.nvidia.com",
  OpenAI: "api.openai.com",
  OpenRouter: "openrouter.ai",
  Gemini: "generativelanguage.googleapis.com",
})) {
  test(
    provider +
      " lists and routes a chat model without storing credentials in settings",
    async (t) => {
      const dir = fixture(t);
      const secret = "test-only-" + provider;
      assert.equal(keys.put(provider, secret), "Saved");
      assert(
        !fs.readFileSync(path.join(dir, provider + ".key")).includes(secret),
      );
      const config = { ...defaults, localOnly: false };
      const model = provider === "Gemini" ? "example" : "vendor/example";
      let calls = 0;
      t.mock.method(global, "fetch", async (url, opts) => {
        assert.equal(new URL(url).hostname, host);
        assert.equal(opts.headers.Authorization, "Bearer " + secret);
        calls++;
        if (opts.method === "GET")
          return Response.json({
            data: [{ id: provider === "Gemini" ? "models/" + model : model }],
          });
        assert.equal(JSON.parse(opts.body).model, model);
        return Response.json({ choices: [{ message: { content: "hello" } }] });
      });
      config.model = (await discover(config, provider))[0].id;
      assert.equal(route(config, "Ask").model, model);
      assert.throws(
        () => route({ ...config, localOnly: true }, "Ask"),
        /Local Only/,
      );
      const ledger = new Ledger({
        list: () => [],
        put: (_, row) => assert(!JSON.stringify(row).includes(secret)),
      });
      assert.equal(
        await ledger.complete(
          {
            id: "ask",
            mode: "Ask",
            tokens: 8000,
            used: 0,
            config,
            signal: AbortSignal.timeout(5000),
          },
          [{ role: "user", content: "Hi" }],
        ),
        "hello",
      );
      assert.equal(calls, 2);
      assert(!JSON.stringify(config).includes(secret));
      keys.put(provider, null);
      assert(!fs.existsSync(path.join(dir, provider + ".key")));
    },
  );
}
test("key vault refuses plaintext fallback and unknown providers", (t) => {
  const dir = fixture(t);
  keys.setup(dir, { isEncryptionAvailable: () => false });
  assert.throws(() => keys.put("OpenAI", "sample"), /encryption/);
  assert.throws(() => keys.put("../x", "sample"), /Unknown/);
  assert.deepEqual(fs.readdirSync(dir), []);
});
test(
  "terminal opens a real shell and receives command output",
  { timeout: 12000 },
  async (t) => {
    let output = "";
    await new Promise((resolve, reject) => {
      const terminal = createTerminal((e) => {
        if (e.text) output += e.text;
        if (output.includes("vcode-result-42")) resolve();
        if (e.exitCode != null && !output.includes("vcode-result-42"))
          reject(Error("No shell output"));
      });
      t.after(() => terminal.close());
      terminal.handle("open", null, os.tmpdir());
      terminal.handle("resize", { cols: 80, rows: 14 });
      terminal.handle(
        "input",
        process.platform === "win32"
          ? "Write-Output ('vcode-result-' + (6*7))\r"
          : "echo vcode-result-$((6*7))\r",
      );
    });
  },
);
