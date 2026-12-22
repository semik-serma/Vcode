const {
  safeStorage,
  shell,
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  session,
} = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { randomUUID } = require("node:crypto");
const { Workspace, hash } = require("./workspace.cjs");
const { defaults, discover, endpoint } = require("./provider.cjs");
const { Engine } = require("./engine.cjs");
const { complete, completionTarget } = require("./completion.cjs");
const smoke = process.argv.includes("--smoke");
const { ProviderKeys } = require("./keys.cjs");
if (smoke) {
  process.on("uncaughtException", (error) => {
    console.error(error);
    process.exit(1);
  });
}
let win, ws, engine, storage, probe, keys, search;

const terminal = require("./terminal.cjs").createTerminal((event) => {
  if (win && !win.isDestroyed()) win.webContents.send("terminal", event);
});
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
  const settings = next.list("settings")[0];
  const config = { ...defaults, ...settings };
  if (config.completionConsent !== completionTarget(config))
    config.autocomplete = false;
  const index = next.index();
  search?.abort();
  viewer?.close();
  viewer = null;
  terminal.close();
  ws?.db.close();
  ws = next;
  engine = new Engine(ws, config, emit, approve, keys);
  return { root: ws.root, config, configured: Boolean(settings), ...index };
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
  const next = { ...defaults, id: "config" };
  for (const key of Object.keys(defaults))
    if (Object.hasOwn(input, key)) next[key] = input[key];
  if (next.autocomplete) {
    if (!next.models.Complete && !next.model)
      throw Error("Choose an autocomplete model first");
    if (
      !input.acceptInline &&
      engine.config.completionConsent !== completionTarget(next)
    )
      throw Error("Confirm inline completion sharing for this model first");
    next.completionConsent = completionTarget(next);
  }
  if (
    next.fontSize < 10 ||
    next.fontSize > 32 ||
    next.delay > 10000 ||
    next.length > 4096
  )
    throw Error(
      "Use 10–32 px font, at most 10 seconds delay and up to 4096 completion tokens",
    );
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
function keyLabel(state) {
  return state.saved ? "Saved" : state.environment ? "Environment" : "Missing";
}
async function invoke(action, data) {
  if (action === "window") {
    if (data === "minimize") win.minimize();
    else if (data === "maximize")
      win.isMaximized() ? win.unmaximize() : win.maximize();
    else if (data === "close") win.close();
    return;
  }
  if (action === "zoom") {
    const current = win.webContents.getZoomLevel();
    const next =
      data === "in"
        ? current + 0.5
        : data === "out"
          ? current - 0.5
          : data === "reset"
            ? 0
            : typeof data === "number" && Number.isFinite(data)
              ? data
              : current;
    const clamped = Math.max(-5, Math.min(5, Math.round(next * 2) / 2));
    win.webContents.setZoomLevel(clamped);
    return clamped;
  }
  if (action === "keyStatus") {
    return typeof data === "string"
      ? keyLabel(keys.status(data))
      : keys.status(data.provider);
  }
  if (["saveKey", "removeKey", "storeKey"].includes(action)) {
    if (engine?.runs.size)
      throw Error("Stop active tasks before changing API keys");
    const remove =
      action === "removeKey" || (action === "storeKey" && data.key === null);
    const state = remove
      ? keys.remove(data.provider)
      : keys.save(data.provider, data.key);
    stop();
    return action === "storeKey" ? keyLabel(state) : state;
  }
  if (action === "open") {
    const choice = await dialog.showOpenDialog(win, {
      properties: ["openDirectory"],
    });
    return choice.canceled ? null : open(choice.filePaths[0]);
  }
  if (action === "decision") return pending.get(data.token)?.(data.choice);
  if (action === "stop") return stop();
  if (action === "models") {
    if (!ws && data === "Local") throw Error("Open a workspace first");
    probe?.abort();
    probe = new AbortController();
    return discover(
      engine?.config ?? { ...defaults, localOnly: false },
      data,
      AbortSignal.any([probe.signal, AbortSignal.timeout(15000)]),
      keys,
    );
  }
  if (!ws) throw Error("Open a workspace first");
  switch (action) {
    case "complete":
      try {
        return await complete(engine, data);
      } catch (error) {
        if (error.name === "AbortError") return "";
        throw error;
      }
    case "usage":
      return ws.list("usage");
    case "terminal":
      return terminal.handle(data.action, data.value, ws.root, data.id, ws);
    case "extensions":
      return require("./extensions.cjs").handleExtensions({ keys, dialog, win }, data);
    case "copilotStatus":
      return require("./copilot.cjs").available();
    case "copilotCatalog": {
      const copilot = require("./copilot.cjs");
      if (data === "login" || data === "refresh") {
        if (engine.runs.size) throw Error("Stop active AI tasks before reconnecting.");
        if (data === "login") await copilot.login();
        else await copilot.stop();
      }
      return copilot.catalog();
    }
    case "index":
      return ws.index();
    case "mkdir":
      return ws.createFolder(data);
    case "rename":
      return ws.rename(data.name, data.destination);
    case "trash": {
      const target = ws.resolve(data);
      if (fs.statSync(target).isDirectory() && fs.readdirSync(target).length)
        throw Error("Only empty folders can be removed");
      return shell.trashItem(target);
    }
    case "search": {
      search?.abort();
      search = new AbortController();
      return ws.search(data, search.signal);
    }
    case "git":
      return require("./git.cjs").status(ws);
    case "document":
      return ws.openDocument(data);
    case "binarySlice":
      return ws.binarySlice(data.name, data.offset, data.length, data.reason);
    case "files":
      return ws.files();
    case "previewBytes":
      return ws.previewBytes(data);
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
      smoke ? undefined : path.join(app.getPath("userData"), "credentials"),
    );
    app.once("will-quit", () => keys.db.close());
    storage = smoke
      ? ":memory:"
      : path.join(app.getPath("userData"), "vcode.sqlite");
    session.defaultSession.setPermissionRequestHandler((_, __, cb) =>
      cb(false),
    );
    win = new BrowserWindow({
      frame: process.platform === "darwin",
      icon: path.join(
        __dirname,
        process.platform === "win32" ? "vcode.ico" : "../public/vcode.png",
      ),
      width: 1480,
      height: 920,
      minWidth: 880,
      minHeight: 580,
      show: !smoke,
      backgroundColor: "#181818",
      webPreferences: {
        backgroundThrottling: !smoke,
        preload: path.join(__dirname, "preload.cjs"),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    win.setMenu(null);
    if (!smoke)
      win.webContents.on("will-prevent-unload", (event) => {
        const choice = dialog.showMessageBoxSync(win, {
          type: "warning",
          buttons: ["Keep editing", "Discard changes"],
          message: "Close Vcode and discard unsaved changes?",
          cancelId: 0,
        });
        if (choice === 1) event.preventDefault();
      });
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", (event) => event.preventDefault());
    win.on("closed", () => {
      terminal.close();
      stop();
    });
    ipcMain.handle("vcode", (event, action, data) => {
      if (
        event.sender !== win.webContents ||
        event.senderFrame !== win.webContents.mainFrame
      )
        throw Error("Untrusted caller");
      if (smoke && action === "open") {
        const fixture = fs.mkdtempSync(
          path.join(app.getPath("userData"), "vcode-smoke-"),
        );
        for (const name of ["README.md", ".vcodeignore"])
          fs.copyFileSync(
            path.join(app.getAppPath(), name),
            path.join(fixture, name),
          );
        fs.copyFileSync(
          path.join(app.getAppPath(), "public", "vcode.png"),
          path.join(fixture, "icon.png"),
        );
        fs.writeFileSync(
          path.join(fixture, "sample.pdf"),
          require("../test/sample-pdf.cjs")(),
        );
        return open(fixture);
      }
      return invoke(action, data);
    });
    if (smoke)
      win.webContents.on("console-message", (_, details) =>
        console.log(details.message),
      );
    const started = performance.now();
    await win.loadFile(
      path.join(__dirname, "../dist/index.html"),
      smoke ? { query: { smoke: "1" } } : {},
    );
    if (smoke) {
      console.log("Renderer load ms", Math.round(performance.now() - started));
      await require("../test/keys.smoke.cjs")(win.webContents, keys);
      const outcome =
        await win.webContents.executeJavaScript("window.smokeTest()");
      console.log(outcome);
      await require("../test/keys.smoke.cjs")(win.webContents, keys, true);
      await require("../test/workbench.smoke.cjs")(win);
      if (outcome !== "Editor ready") throw Error("Editor failed to start");
      await terminal.close();
      console.log("Terminal cleanup complete");
      win.close();
    }
  })
  .catch(async (error) => {
    console.error(error);
    await terminal.close();
    app.exit(1);
  });
app.on("window-all-closed", async () => {
  await require("./copilot.cjs").stop();
  await terminal.close();
  if (smoke) console.log("All windows closed");
  app.quit();
});
