const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const os = require("node:os");
const fs = require("node:fs");
const { DatabaseSync } = require("node:sqlite");
const { handleExtensions, readExtension } = require("../desktop/extensions.cjs");

function fixture(t, file = "./javascript.json") {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vcode-snippets-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({
    publisher: "test", name: "sample", main: "./throw.cjs",
    contributes: { snippets: [{ language: "javascript", path: file }] },
  }));
  fs.writeFileSync(path.join(dir, "throw.cjs"), 'throw Error("must not execute")');
  fs.writeFileSync(path.join(dir, "javascript.json"), `{
    // trailing comma
    "Test": { "prefix": ["log", "print"], "body": ["console.log($1)", "// $0"], },
  }`);
  return dir;
}

test("snippet import, update, disable, enable and removal only change local records", async t => {
  const dir = fixture(t);
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const dialog = { showOpenDialog: async () => ({ filePaths: [dir] }) };
  const run = action => handleExtensions({ keys: {db}, dialog }, {action, id:"test.sample"});
  const [extension] = await run("import");
  assert.equal(extension.id, "test.sample");
  assert.equal(extension.enabled, true);
  assert.deepEqual(extension.snippets, [{
    name:"Test", languages:["javascript"], prefixes:["log","print"], body:"console.log($1)\n// $0"
  }]);
  assert.equal((await run("toggle"))[0].enabled, false);
  assert.equal((await run("import"))[0].enabled, false);
  assert.equal((await run("toggle"))[0].enabled, true);
  assert.deepEqual(await run("remove"), []);
  assert.ok(fs.existsSync(path.join(dir, "javascript.json")));
});

test("snippet imports reject traversal, alternate streams, links and oversized data", t => {
  for (const name of ["../other.json", "/absolute.json", "bad:private.json", "script.js"]) {
    assert.throws(() => readExtension(fixture(t, name)), /Invalid snippet file path/);
  }
  const dir = fixture(t);
  const source = path.join(dir, "javascript.json");
  fs.linkSync(source, path.join(dir, "link.json"));
  assert.throws(() => readExtension(dir), /regular files/);
  const large = fixture(t);
  fs.writeFileSync(path.join(large, "javascript.json"), " ".repeat(1024 * 1024));
  assert.throws(() => readExtension(large), /1 MiB/);
});
