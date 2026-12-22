const fs = require("node:fs");
const path = require("node:path");

// Snippet documents commonly include JSONC comments and trailing commas.
function parse(text) {
  let json = "";
  let quoted = false;
  let comma = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      json += ch;
      if (ch === "\\") json += text[++i];
      else if (ch === '"') quoted = false;
      continue;
    }
    if (ch === "/" && text[i + 1] === "/") {
      while (i < text.length && !/[\r\n]/.test(text[i])) i++;
      json += " ";
      continue;
    }
    if (ch === "/" && text[i + 1] === "*") {
      i = text.indexOf("*/", i + 2);
      if (i === -1) throw Error("Unclosed JSON comment");
      i++;
      json += " ";
      continue;
    }
    if (comma && /\s/.test(ch)) continue;
    if (comma && ch !== "}" && ch !== "]") json += ",";
    comma = ch === ",";
    quoted = ch === '"';
    if (!comma) json += ch;
  }
  try {
    return JSON.parse(json);
  } catch {
    throw Error("Invalid extension manifest or snippet JSON");
  }
}

function readExtension(directory) {
  const root = fs.realpathSync(directory);
  let bytes = 0;
  function read(relative) {
    if (typeof relative !== "string" || relative.length > 512 ||
        /[:\\\0]|^\//.test(relative) || !/\.(json|code-snippets)$/i.test(relative))
      throw Error("Invalid snippet file path");
    const parts = relative.replace(/^\.\//, "").split("/");
    let file = root;
    let stat;
    for (const part of parts) {
      if (!part || part.startsWith(".") || /[. ]$/.test(part))
        throw Error("Invalid snippet file path");
      file = path.join(file, part);
      stat = fs.lstatSync(file);
      if (stat.isSymbolicLink()) throw Error("Extension links are not allowed");
    }
    bytes += stat.size;
    if (!stat.isFile() || stat.nlink !== 1 || bytes > 1024 * 1024 ||
        path.relative(root, fs.realpathSync(file)).startsWith(".."))
      throw Error("Only regular files totaling up to 1 MiB are supported");
    return parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  }
  const pkg = read("package.json");
  const entries = pkg?.contributes?.snippets;
  if (!Array.isArray(entries) || !entries.length || entries.length > 64)
    throw Error("Choose a folder with 1 to 64 contributes.snippets entries");
  const id = [pkg.publisher || "local", pkg.name].join(".");
  if (!pkg.name || !/^[\w-]{1,100}\.[\w-]{1,100}$/.test(id))
    throw Error("Missing or invalid extension name");
  const snippets = [];
  for (const entry of entries) {
    const doc = read(entry.path);
    for (const [name, value] of Object.entries(doc)) {
      if (!value?.prefix || value.isFileTemplate) continue;
      const prefixes = [value.prefix].flat().filter(p => typeof p === "string" && p && p.length <= 128);
      const body = Array.isArray(value.body) ? value.body.join("\n") : value.body;
      const scope = entry.language || value.scope || "";
      if (!prefixes.length || typeof body !== "string" || !body ||
          typeof scope !== "string" || scope.length > 512) continue;
      if (snippets.length >= 1000 || prefixes.length > 16 || body.length > 16384)
        throw Error("Snippet extension exceeds size limits");
      snippets.push({
        name: name.slice(0, 150), prefixes, body,
        languages: scope.split(",").map(x => x.trim()).filter(Boolean),
      });
    }
  }
  if (!snippets.length) throw Error("No usable completion snippets found");
  return { id, snippets };
}

async function handleExtensions({ keys, dialog, win }, data = {}) {
  const db = keys.db;
  db.exec("CREATE TABLE IF NOT EXISTS snippet_extensions (id TEXT PRIMARY KEY, enabled INTEGER, content TEXT)");
  if (data.action === "import") {
    const result = await dialog.showOpenDialog(win, {
      title: "Select a snippet extension folder containing package.json",
      properties: ["openDirectory"],
    });
    if (!result.canceled) {
      const { id, snippets } = readExtension(result.filePaths[0]);
      const content = JSON.stringify(snippets);
      const { size } = db.prepare("SELECT sum(length(content)) AS size FROM snippet_extensions WHERE id <> ?").get(id);
      if (size + content.length > 4 * 1024 * 1024)
        throw Error("Remove another extension to free space first");
      db.prepare("INSERT INTO snippet_extensions VALUES (?,1,?) ON CONFLICT(id) DO UPDATE SET content=excluded.content").run(id, content);
    }
  } else if (data.action === "remove" && typeof data.id === "string") {
    db.prepare("DELETE FROM snippet_extensions WHERE id=?").run(data.id);
  } else if (data.action === "toggle" && typeof data.id === "string") {
    db.prepare("UPDATE snippet_extensions SET enabled=1-enabled WHERE id=?").run(data.id);
  } else if (data.action !== "list") throw Error("Invalid extension operation");
  return db.prepare("SELECT * FROM snippet_extensions ORDER BY id").all().map(row => ({
    id: row.id, enabled: Boolean(row.enabled), snippets: JSON.parse(row.content),
  }));
}
module.exports = { handleExtensions, readExtension };
