const {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  session,
  safeStorage,
} = require("electron");
const { ProviderKeys } = require("./keys.cjs");
const path = require("node:path");
const fs = require("node:fs");
const { randomUUID } = require("node:crypto");
const { Workspace, hash } = require("./workspace.cjs");
const { defaults, discover, endpoint } = require("./provider.cjs");
const { Engine } = require("./engine.cjs");
const smoke = process.argv.includes("--smoke");
if (smoke) {
  const cache = fs.mkdtempSync(path.join(app.getPath("temp"), "vcode-cache-"));
  app.setPath("sessionData", cache);
  app.once("quit", () => fs.rmSync(cache, { recursive: true, force: true, maxRetries: 3 }));
}
let win, ws, engine, storage, probe, keys;
const pending = new Map();
const emit = (event) => {
  if (!win.isDestroyed()) win.webContents.send("activity", event);
};
function approve({ signal, ...request }) {
  return new Promise((resolve) => {
    const token = randomUUID();
    const finish = (choice) => {
      pending.delete(token);
      signal.removeEventListener("abort", cancel);
      resolve(choice);
    };
    const cancel = () => {
      finish("deny");
      emit({ dismiss: token });
    };
    pending.set(token, finish);
    signal.addEventListener("abort", cancel, { once: true });
    emit({ token, ...request });
  });
}
function stop() {
  engine?.stop();
  probe?.abort();
  for (const finish of pending.values()) finish("deny");
}
function open(root) {
  if (engine?.runs.size)
    throw Error("Stop active tasks before changing workspace");
  stop();
  const next = new Workspace(root, storage);
  const config = { ...defaults, ...next.list("settings")[0] };
  const files = next.files();
  viewer?.close();
  viewer = null;
  ws?.db.close();
  ws = next;
  engine = new Engine(ws, config, emit, approve, keys);
  return { root: ws.root, config, files };
}
function status() {
  return {
    usage: ws.list("usage"),
    history: ws.list("history").map(({ before, ...row }) => row),
    memory: ws.list("memory").map((m) => {
      try {
        return { ...m, stale: m.file && hash(ws.read(m.file)) !== m.hash };
      } catch {
        return { ...m, stale: true };
      }
    }),
    audit: ws.list("audit").slice(0, 100),
    grants: [...engine.grants],
  };
}
function saveConfig(input) {
  if (engine.runs.size)
    throw Error("Stop active tasks before changing settings");
  const next = { ...defaults, ...input, id: "config" };
  endpoint(next, "Local");
  for (const [key, value] of Object.entries(defaults)) {
    if (
      typeof value === "number" &&
      (!Number.isFinite(next[key]) || next[key] < 0)
    )
      throw Error("Invalid " + key);
  }
  for (const key of [
    "minutes",
    "calls",
    "parallel",
    "context",
    "output",
    "length",
    "tokens",
  ])
    if (!Number.isSafeInteger(next[key]) || next[key] < 1)
      throw Error("Use a positive integer for " + key);
  if (next.minutes > 1440 || next.parallel > 8 || next.temperature > 2)
    throw Error("Max 1440 minutes, 8 concurrent tasks and temperature 2");
  for (const price of Object.values(next.prices))
    if (![price.input, price.output].every((v) => Number.isFinite(v) && v >= 0))
      throw Error("Invalid model pricing");
  stop();
  engine.config = ws.put("settings", next);
  return next;
}
async function invoke(action, data) {
  if (action === "keyStatus") return keys.status(data.provider);
  if (action === "saveKey" || action === "removeKey") {
    if (engine?.runs.size)
      throw Error("Stop active tasks before changing API keys");
    const status =
      action === "saveKey"
        ? keys.save(data.provider, data.key)
        : keys.remove(data.provider);
    stop();
    return status;
  }
  if (action === "open") {
    const choice = await dialog.showOpenDialog(win, {
      properties: ["openDirectory"],
    });
    return choice.canceled ? null : open(choice.filePaths[0]);
  }
  if (action === "decision") return pending.get(data.token)?.(data.choice);
  if (action === "stop") return stop();
  if (!ws) throw Error("Open a workspace first");
  switch (action) {
    case "files":
      return ws.files();
    case "read":
      return ws.read(data);
    case "save":
      return ws.change(data.name, data.before, data.content, {
        title: data.title || "Editor save",
      });
    case "status":
      return status();
    case "config":
      return saveConfig(data);
    case "models": {
      probe?.abort();
      probe = new AbortController();
      return discover(
        engine.config,
        data,
        AbortSignal.any([probe.signal, AbortSignal.timeout(15000)]),
        keys,
      );
    }
    case "run":
      return engine.start(data);
    case "merge":
      return engine.merge(data);
    case "control":
      return engine.control(data);
    case "revoke":
      return stop();
    case "checkpoint": {
      const before = ws.read(data);
      if (before === null) throw Error("Save the file first");
      return ws.put("history", {
        name: data,
        title: "Manual checkpoint",
        time: Date.now(),
        before,
        expected: hash(before),
      });
    }
    case "compare": {
      const row = ws.list("history").find((r) => r.id === data);
      const current = ws.read(row.name);
      return { ...row, current, conflict: hash(current) !== row.expected };
    }
    case "restore":
      return ws.restore(data.id, data.current);
    case "history": {
      const row = ws.list("history").find((r) => r.id === data.id);
      if (!row) throw Error("Checkpoint missing");
      return ws.put("history", { ...row, title: data.title, pin: data.pin });
    }
    case "delete":
      if (["history", "memory"].includes(data.kind))
        return ws.remove(data.kind, data.id);
      break;
    case "memory":
      return ws.put("memory", {
        id: data.id,
        category: data.category,
        text: data.text,
        pin: data.pin,
        source: "User",
      });
    case "rebuild": {
      const files = ws.files();
      const facts = [
        "VCODE.md",
        "package.json",
        "Cargo.toml",
        "pyproject.toml",
        "go.mod",
        "pubspec.yaml",
      ];
      for (const file of facts)
        if (files.includes(file))
          ws.put("memory", {
            id: "fact:" + file,
            category: "Project Overview",
            file,
            hash: hash(ws.read(file)),
            text: "Project contains " + file,
            source: "Verified",
          });
      return;
    }
    case "export": {
      const project = ws;
      const result = await dialog.showSaveDialog(win, {
        defaultPath: "vcode-memory.json",
      });
      if (result.filePath)
        fs.writeFileSync(
          result.filePath,
          JSON.stringify(project.list("memory"), null, 2),
          { flag: "wx" },
        );
      return;
    }
    case "preview":
      return preview(data);
  }
  throw Error("Unknown operation");
}
let viewer;
function preview(data) {
  if (data.action === "open") {
    const target = localPreview(data.url);
    if (viewer && !viewer.isDestroyed()) viewer.close();
    const view = new BrowserWindow({
      parent: win,
      width: data.width,
      height: data.height,
      title: "Vcode Preview",
      webPreferences: {
        partition: "preview-" + randomUUID(),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    viewer = view;
    view.on("closed", () => {
      if (viewer === view) viewer = null;
    });
    view.setMenu(null);
    const contents = view.webContents;
    contents.session.setPermissionRequestHandler((_, __, cb) => cb(false));
    contents.session.setPermissionCheckHandler(() => false);
    contents.session.on("will-download", (event) => event.preventDefault());
    contents.session.webRequest.onBeforeRequest((details, cb) => {
      try {
        localPreview(details.url.replace(/^ws/, "http"));
        cb({});
      } catch {
        cb({ cancel: true });
      }
    });
    contents.setWindowOpenHandler(() => ({ action: "deny" }));
    contents.on("console-message", (_, details) => {
      if (details.level === "error") emit({ diagnostic: details.message });
    });
    return view.loadURL(target);
  }
  if (!viewer || viewer.isDestroyed())
    throw Error("Open a local preview first");
  const contents = viewer.webContents;
  if (data.action === "refresh") contents.reload();
  if (data.action === "back") contents.navigationHistory.goBack();
  if (data.action === "forward") contents.navigationHistory.goForward();
  if (data.action === "resize") viewer.setContentSize(data.width, data.height);
  if (data.action === "zoom") contents.setZoomFactor(data.zoom);
  if (data.action === "capture")
    return contents.capturePage().then((image) => image.toDataURL());
  if (data.action === "inspect") {
    viewer.focus();
    return contents.executeJavaScript(`new Promise(resolve=>{
 const timeout=setTimeout(()=>{document.removeEventListener('click',inspect,true);resolve(null)},30000)
 function inspect(event){
 event.preventDefault()
 event.stopImmediatePropagation()
 clearTimeout(timeout)
 const element=event.target
 const styles=getComputedStyle(element)
 const properties=['display','position','fontFamily','fontSize','color','backgroundColor','margin','padding','gap','width','height','borderRadius']
 resolve(JSON.stringify({tag:element.localName,id:element.id,classes:Array.from(element.classList),parent:element.parentElement?.localName,styles:Object.fromEntries(properties.map(key=>[key,styles[key]]))}).slice(0,4000))
 }
 document.addEventListener('click',inspect,{capture:true,once:true})
 })`);
  }
}
function localPreview(value) {
  const url = new URL(value);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    url.username ||
    url.password
  )
    throw Error("Enter a loopback HTTP URL");
  return url.href;
}
app
  .whenReady()
  .then(async () => {
    keys = new ProviderKeys(
      smoke
        ? ":memory:"
        : path.join(app.getPath("userData"), "provider-keys.sqlite"),
      safeStorage,
    );
    app.once("will-quit", () => keys.db.close());
    storage = smoke
      ? ":memory:"
      : path.join(app.getPath("userData"), "vcode.sqlite");
    session.defaultSession.setPermissionRequestHandler((_, __, cb) =>
      cb(false),
    );
    win = new BrowserWindow({
      width: 1480,
      height: 920,
      minWidth: 1050,
      minHeight: 680,
      show: !smoke,
      backgroundColor: "#111317",
      webPreferences: {
        preload: path.join(__dirname, "preload.cjs"),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    win.setMenu(null);
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", (event) => event.preventDefault());
    win.on("closed", stop);
    ipcMain.handle("vcode", (event, action, data) => {
      if (
        event.sender !== win.webContents ||
        event.senderFrame !== win.webContents.mainFrame
      )
        throw Error("Untrusted caller");
      if (smoke && action === "open") {
        const fixture = fs.mkdtempSync(
          path.join(app.getPath("temp"), "vcode-smoke-"),
        );
        app.once("quit", () =>
          fs.rmSync(fixture, { recursive: true, force: true }),
        );
        for (const name of ["README.md", ".vcodeignore"])
          fs.copyFileSync(
            path.join(app.getAppPath(), name),
            path.join(fixture, name),
          );
        return open(fixture);
      }
      return invoke(action, data);
    });
    if (smoke)
      win.webContents.on("console-message", (_, details) =>
        console.log(details.message),
      );
    await win.loadFile(path.join(__dirname, "../dist/index.html"));
    if (smoke) {
      await require("../test/keys.smoke.cjs")(win.webContents, keys);
      const outcome =
        await win.webContents.executeJavaScript("window.smokeTest()");
      console.log(outcome);
      app.exit(outcome === "Editor ready" ? 0 : 1);
    }
  })
  .catch((error) => {
    console.error(error);
    app.exit(1);
  });
app.on("window-all-closed", () => app.quit());
