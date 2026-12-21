const test = require("node:test");
const assert = require("node:assert/strict");
const { ProviderKeys } = require("../desktop/keys.cjs");
const {
  clouds,
  defaults,
  discover,
  endpoint,
  Ledger,
} = require("../desktop/provider.cjs");

test("key storage rejects invalid providers and unavailable encryption", (t) => {
  const keys = new ProviderKeys(":memory:", {
    isEncryptionAvailable: () => false,
  });
  t.after(() => keys.db.close());
  assert.throws(() => keys.save("Local", "fixture"), /provider/);
  assert.throws(() => keys.save("__proto__", "fixture"), /provider/);
  assert.throws(() => keys.save("OpenAI", "bad key"), /spaces/);
  assert.throws(() => keys.save("OpenAI", "fixture"), /key store/);
  assert.equal(keys.status("OpenAI").saved, false);
});

test("discovery and inference use the selected provider's saved key", async (t) => {
  const keys = { read: (provider) => "fixture-" + provider };
  const config = { ...defaults, localOnly: false };
  const signal = new AbortController().signal;
  const usage = [];
  const ledger = new Ledger(
    { list: () => usage, put: (_, row) => usage.push(row) },
    keys,
  );
  let calls = 0;
  t.mock.method(global, "fetch", async (url, options) => {
    calls++;
    const provider = config.model.split("/")[0];
    assert.ok(url.startsWith(clouds[provider][0] + "/"));
    assert.equal(options.headers.Authorization, "Bearer fixture-" + provider);
    assert.equal(options.redirect, "error");
    return {
      ok: true,
      json: async () => ({
        data: [{ id: "example" }],
        choices: [{ message: { content: "answer" } }],
      }),
    };
  });
  for (const provider of Object.keys(clouds)) {
    config.model = provider + "/example";
    await assert.rejects(
      discover(defaults, provider, signal, keys),
      /Local Only/,
    );
    const models = await discover(config, provider, signal, keys);
    assert.equal(models[0].id, config.model);
    await ledger.complete(
      { id: provider, config, mode: "Ask", signal, tokens: 8000, used: 0 },
      [],
    );
  }
  assert.equal(calls, 8);
  assert.equal(JSON.stringify(usage).includes("fixture-"), false);
  assert.equal(endpoint(config, "Local", keys)[1], undefined);
});
