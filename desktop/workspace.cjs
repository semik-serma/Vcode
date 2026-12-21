const fs = require("node:fs");
const path = require("node:path");
const { randomUUID, createHash } = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const ignore = require("ignore");
const hash = (value) =>
  value === null ? null : createHash("sha256").update(value).digest("hex");
const blocked =
  /^(?:\.git|\.svn|node_modules|\.vscode|\.idea|dist|build|coverage|\.next|\.vcodeignore|\.env.*|\.npmrc|\.netrc|\.ssh|\.aws|\.codex|\.github|id_rsa.*|id_ed25519.*|.*(?:secret|credential).*|.*\.(?:pem|key|pfx|sqlite|db|exe|dll|lnk))$/i;
function textEncoding(name, bytes) {
  if (/\.txt$/i.test(name) && bytes.length >= 2) {
    if (bytes.readUInt16BE() === 0xfffe) return "utf-16le";
    if (bytes.readUInt16BE() === 0xfeff) return "utf-16be";
  }
  return "utf-8";
}
function checkPart(name) {
  if (
    !name ||
    name === "." ||
    name === ".." ||
    blocked.test(name) ||
    /[<>:"\\|?*\x00-\x1f]|[ .]$/.test(name) ||
    /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name)
  )
    throw Error("Excluded path component: " + name);
}
class Workspace {
  constructor(root, storage) {
    this.root = fs.realpathSync(root);
    this.id = hash(this.root);
    this.db = new DatabaseSync(storage);
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS records (project TEXT, kind TEXT, id TEXT, value TEXT, PRIMARY KEY(project,kind,id))",
    );
  }
  list(kind) {
    return this.db
      .prepare(
        "SELECT value FROM records WHERE project=? AND kind=? ORDER BY rowid DESC",
      )
      .all(this.id, kind)
      .map((row) => JSON.parse(row.value));
  }
  put(kind, data) {
    const value = { ...data, id: data.id || randomUUID() };
    this.db
      .prepare("INSERT OR REPLACE INTO records VALUES(?,?,?,?)")
      .run(this.id, kind, value.id, JSON.stringify(value));
    return value;
  }
  remove(kind, id) {
    this.db
      .prepare("DELETE FROM records WHERE project=? AND kind=? AND id=?")
      .run(this.id, kind, id);
  }
  rules() {
    const file = path.join(this.root, ".vcodeignore");
    const stat = fs.lstatSync(file, { throwIfNoEntry: false });
    if (!stat) return ignore();
    if (!stat.isFile() || stat.nlink > 1 || stat.size > 65536)
      throw Error("Invalid .vcodeignore");
    return ignore().add(fs.readFileSync(file, "utf8"));
  }
  resolve(name, rules = this.rules()) {
    const parts = name.split("/");
    let current = this.root;
    for (const [i, part] of parts.entries()) {
      checkPart(part);
      current = path.join(current, part);
      const stat = fs.lstatSync(current, { throwIfNoEntry: false });
      if (
        stat?.isSymbolicLink() ||
        (stat && !stat.isDirectory() && (!stat.isFile() || stat.nlink > 1))
      )
        throw Error("Links and special files excluded");
      if (
        stat &&
        path
          .relative(this.root, fs.realpathSync.native(current))
          .replaceAll("\\", "/") !== parts.slice(0, i + 1).join("/")
      )
        throw Error("Non-canonical path");
      if (
        rules.ignores(
          parts.slice(0, i + 1).join("/") + (stat?.isDirectory() ? "/" : ""),
        )
      )
        throw Error("Ignored path");
    }
    return current;
  }
  files() {
    const rules = this.rules(),
      result = [];
    const walk = (folder, prefix) => {
      for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
        if (result.length >= 10000) return;
        const name = prefix + entry.name;
        let file;
        try {
          file = this.resolve(name, rules);
        } catch {
          continue;
        }
        if (entry.isDirectory()) walk(file, name + "/");
        else if (entry.isFile()) result.push(name);
      }
    };
    walk(this.root, "");
    return result.sort();
  }
  previewBytes(name) {
    if (!/\.(pdf|png|jpe?g|gif|webp|bmp|avif)$/i.test(name))
      throw Error("Unsupported preview format");
    const file = this.resolve(name);
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size > 32 * 1024 * 1024)
      throw Error("Preview supports files up to 32 MiB");
    return fs.readFileSync(file);
  }
  read(name) {
    const file = this.resolve(name);
    const stat = fs.statSync(file, { throwIfNoEntry: false });
    if (!stat) return null;
    if (!stat.isFile() || stat.size > 1024 * 1024)
      throw Error("Expected a text file up to 1 MiB");
    const bytes = fs.readFileSync(file);
    const encoding = textEncoding(name, bytes);
    const value = new TextDecoder(encoding, {
      fatal: true,
      ignoreBOM: true,
    }).decode(bytes);
    if (value.includes("\0"))
      throw Error("Unsupported binary format. Open a text file, PDF or image.");
    return value;
  }
  change(name, before, after, meta) {
    if (
      after !== null &&
      (typeof after !== "string" ||
        Buffer.byteLength(after) > 1024 * 1024 ||
        after.includes("\0"))
    )
      throw Error("Invalid text");
    if (this.read(name) !== before)
      throw Error(
        "Conflict in " + name + " — reload and review the current file",
      );
    if (before === after) return;
    const file = this.resolve(name);
    let payload = after;
    if (after !== null && before !== null && /\.txt$/i.test(name)) {
      const encoding = textEncoding(name, fs.readFileSync(file));
      if (encoding !== "utf-8") {
        if (!after.startsWith("\ufeff"))
          throw Error("Preserve the UTF-16 byte order mark");
        payload = Buffer.from(after, "utf16le");
        if (encoding === "utf-16be") payload.swap16();
        if (payload.length > 1024 * 1024)
          throw Error("Encoded text exceeds 1 MiB");
      }
    }
    const record = this.put("history", {
      ...meta,
      time: Date.now(),
      name,
      before,
      expected: hash(after),
      pending: true,
    });
    if (after === null) fs.unlinkSync(file);
    else {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const temp = path.join(path.dirname(file), ".vcode-" + randomUUID());
      try {
        fs.writeFileSync(temp, payload, {
          flag: "wx",
          mode: before === null ? 0o600 : fs.statSync(file).mode,
        });
        if (this.read(name) !== before) throw Error("File changed during save");
        if (before === null) fs.linkSync(temp, file);
        else fs.renameSync(temp, file);
      } finally {
        fs.rmSync(temp, { force: true });
      }
    }
    if (this.read(name) !== after) throw Error("Write verification failed");
    this.put("history", { ...record, pending: false });
  }
  restore(id, reviewed) {
    const row = this.list("history").find((item) => item.id === id);
    if (!row || this.read(row.name) !== reviewed)
      throw Error("Refresh comparison before restoring");
    this.change(row.name, reviewed, row.before, {
      title: "Recovery before restoring " + row.title,
    });
  }
}
module.exports = { Workspace, hash };
