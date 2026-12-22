import { Title, Welcome, Palette, WorkspaceSide, ResizeBar } from "./workbench";
import { Columns2, FolderPlus, GitBranch, Maximize2, Minimize2, Music, Video } from "lucide-react";
const ConsolePanel = React.lazy(() =>
  import("./Terminal").then((m) => ({ default: m.ConsolePanel })),
);
import { KeySettings } from "./provider-keys";
import { Extensions } from "./Extensions";
import { startDebug } from "./debug";
import { Bot, Blocks, ChevronsDownUp, ChevronsUpDown, Play } from "lucide-react";
import React, { useState, useEffect, useRef } from "react";
import { Connection } from "./Connection";

import { TerminalSquare, KeyRound } from "lucide-react";
import { createRoot } from "react-dom/client";
import {
  FolderOpen,
  FileText,
  Image,
  FilePlus2,
  Sparkles,
  Folder,
  ArrowUpRight,
  Braces,
  Files,
  History,
  Brain,
  Settings2,
  ShieldCheck,
  Monitor,
  Users,
  Activity,
  Bug,
  Plus,
  RefreshCw,
  ChevronRight,
  FileCode2,
  Send,
  Square,
  Save,
  X,
  PanelRight,
  Paperclip,
  Search,
  Layers,
} from "lucide-react";
const MonacoEditor = React.lazy(() =>
  import("./editor").then((m) => ({ default: m.Editor })),
);
const MonacoDiff = React.lazy(() =>
  import("./editor").then((m) => ({ default: m.Diff })),
);
const Editor = (props) => (
  <React.Suspense fallback={<p>Opening editor…</p>}>
    <MonacoEditor {...props} />
  </React.Suspense>
);
const Diff = (props) => (
  <React.Suspense fallback={<p>Preparing comparison…</p>}>
    <MonacoDiff {...props} />
  </React.Suspense>
);
import "./style.css";
import { Preview } from "./Preview";
const kind = (name) =>
  /\.pdf$/i.test(name)
    ? "pdf"
    : /\.(jpe?g|png|webp|gif|avif|bmp|ico|tiff?)$/i.test(name)
      ? "image"
      : /\.(mp3|wav|ogg|m4a|aac|flac|opus)$/i.test(name)
        ? "audio"
        : /\.(mp4|webm|mov|ogv|mkv)$/i.test(name)
          ? "video"
          : null;
const projectName = () =>
  s.root?.split(/[\\/]/).filter(Boolean).pop() || s.root;
function Mark({ name }) {
  const type = kind(name) || name.split(".").pop().toLowerCase();
  const G =
    type === "image"
      ? Image
      : type === "audio"
        ? Music
        : type === "video"
          ? Video
          : type === "json"
            ? Braces
            : ["txt", "md", "pdf", "rst", "log"].includes(type)
              ? FileText
              : FileCode2;
  return (
    <G
      size={14}
      style={{
        color:
          {
            image: "#A074C4",
            audio: "#4EC9B0",
            video: "#D16969",
            pdf: "#F14C4C",
            txt: "#CCCCCC",
            md: "#519ABA",
            js: "#CBCB41",
            mjs: "#CBCB41",
            cjs: "#CBCB41",
            ts: "#519ABA",
            tsx: "#519ABA",
            json: "#CBCB41",
            css: "#569CD6",
            scss: "#C586C0",
            html: "#E37933",
            svg: "#E37933",
            xml: "#E37933",
            jsx: "#519ABA",
            py: "#519ABA",
            pyc: "#8B949E",
            pcy: "#A074C4",
            rs: "#CE9178",
            go: "#4EC9B0",
            java: "#CC6633",
            kt: "#A074C4",
            c: "#519ABA",
            cpp: "#519ABA",
            h: "#A074C4",
            cs: "#6A9955",
            rb: "#CC3E44",
            php: "#A074C4",
            sql: "#E37933",
            yaml: "#CBCB41",
            yml: "#CBCB41",
            toml: "#9C4221",
            sh: "#6A9955",
            ps1: "#569CD6",
            bat: "#6A9955",
            cmd: "#6A9955",
            wasm: "#654FF0",
            bin: "#8B949E",
            zip: "#D7BA7D",
          }[type] || "#868686",
      }}
    />
  );
}
const invalidWinChars = /[\\:*?"<>|]/;
const reservedWinNames =
  /^(con|prn|aux|clock\$|nul|lpt[0-9]|com[0-9])(\.(.*?))?$/i;
function validateResourceName(raw, parent, { existingName, files, folders }) {
  const value = raw.replace(/\t/g, "").replace(/\/+$/, "");
  if (!value || /^\s+$/.test(value))
    return {
      message: "A file or folder name must be provided.",
      severity: "error",
    };
  if (value.startsWith("/") || value.startsWith("\\"))
    return {
      message: "A file or folder name cannot start with a slash.",
      severity: "error",
    };
  const parts = value.split("/").filter((p) => p.length > 0);
  if (!parts.length)
    return {
      message: "A file or folder name must be provided.",
      severity: "error",
    };
  for (const part of parts) {
    if (
      part === "." ||
      part === ".." ||
      invalidWinChars.test(part) ||
      reservedWinNames.test(part) ||
      part.endsWith(".") ||
      part.length > 255
    )
      return {
        message: `The name "${part.length > 40 ? part.slice(0, 40) + "…" : part}" is not valid as a file or folder name.`,
        severity: "error",
      };
  }
  const full = (parent ? parent + "/" : "") + parts.join("/");
  if (full !== existingName) {
    const lower = full.toLowerCase();
    const conflict =
      files.some((f) => f.toLowerCase() === lower) ||
      folders.some((d) => d.toLowerCase() === lower);
    if (conflict)
      return {
        message: `A file or folder "${parts.join("/")}" already exists at this location. Please choose a different name.`,
        severity: "error",
      };
  }
  if (parts.some((p) => p !== p.trim()))
    return {
      message: "Leading or trailing whitespace detected in file or folder name.",
      severity: "warning",
    };
  return null;
}
function InlineTreeInput({ entry, level, files, folders, onCommit, onCancel }) {
  const [value, setValue] = useState(entry.value || "");
  const inputRef = useRef(null);
  const doneRef = useRef(false);
  const validation = validateResourceName(value, entry.parent, {
    existingName: entry.target,
    files,
    folders,
  });
  const isFolder =
    entry.type === "folder" ||
    (entry.type === "rename" && entry.isDir) ||
    (entry.type === "file" && value.endsWith("/"));
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.focus();
    el.scrollIntoView?.({ block: "nearest" });
    if (entry.type === "rename" && !entry.isDir) {
      const dot = value.lastIndexOf(".");
      if (dot > 0) el.setSelectionRange(0, dot);
      else el.select();
    } else if (entry.type === "rename") {
      el.select();
    }
  }, []);
  function finish(commit) {
    if (doneRef.current) return;
    if (!commit || !value.trim()) {
      doneRef.current = true;
      onCancel();
      return;
    }
    if (validation?.severity === "error") return;
    doneRef.current = true;
    onCommit(value);
  }
  return (
    <div
      className="treeInputWrap"
      style={{ paddingLeft: 8 + level * 14 + (isFolder ? 0 : 14) }}
    >
      <div className="treeInputRow">
        {isFolder ? (
          <>
            <ChevronRight size={12} className="twistie" />
            <Folder size={14} className="folderIcon" />
          </>
        ) : (
          <Mark name={value || "file"} />
        )}
        <input
          ref={inputRef}
          className={
            "treeInput " +
            (value && validation
              ? validation.severity === "error"
                ? "invalid"
                : "warning"
              : "")
          }
          value={value}
          placeholder={
            entry.type === "folder"
              ? "Folder name"
              : entry.type === "rename"
                ? "New name"
                : "File name (use / for folders)"
          }
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              finish(true);
            } else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              finish(false);
            }
          }}
          onBlur={() => {
            if (!value.trim() || validation?.severity === "error") finish(false);
            else finish(true);
          }}
        />
      </div>
      {value && validation && (
        <div
          className={
            "treeValidation " +
            (validation.severity === "warning" ? "warning" : "error")
          }
          role="alert"
        >
          {validation.message}
        </div>
      )}
    </div>
  );
}
const Tree = React.memo(function Tree({
  files,
  folders,
  filter,
  selected,
  creating,
  onCommit,
  onCancel,
}) {
  const [fold, toggle] = useState(() => new Set(s.foldAll ? folders : []));
  const [start, scroll] = useState(0);
  const query = filter.toLowerCase();
  useEffect(() => {
    if (!creating?.parent) return;
    setTimeout(() => {
      toggle((prev) => {
        const next = new Set(prev);
        let cur = "";
        let changed = false;
        for (const part of creating.parent.split("/").filter(Boolean)) {
          cur = cur ? cur + "/" + part : part;
          if (next.delete(cur)) changed = true;
        }
        return changed ? next : prev;
      });
    }, 0);
  }, [creating?.parent]);
  const rows = React.useMemo(() => {
    const root = new Map();
    function add(name, folder) {
      if (!name.toLowerCase().includes(query)) return;
      let at = root;
      const parts = name.split("/");
      for (const [index, part] of parts.entries()) {
        if (!at.has(part))
          at.set(part, folder || index < parts.length - 1 ? new Map() : null);
        at = at.get(part);
      }
    }
    folders.forEach((name) => add(name, true));
    files.forEach((name) => add(name, false));
    if (creating && creating.type !== "rename" && creating.parent) {
      add(creating.parent, true);
    }
    const result = [];
    function visit(items, base = "", level = 0) {
      const parentKey = base.replace(/\/$/, "");
      if (
        creating &&
        creating.type !== "rename" &&
        creating.parent === parentKey
      ) {
        result.push({
          key: "__inline__" + creating.type + "_" + parentKey,
          inline: true,
          level,
        });
      }
      const sorted = [...items].sort(
        ([a, x], [b, y]) => Number(!!y) - Number(!!x) || a.localeCompare(b),
      );
      for (const [label, children] of sorted) {
        const name = base + label;
        const expanded =
          !!children &&
          (!fold.has(name) ||
            !!query ||
            creating?.parent === name ||
            !!creating?.parent?.startsWith(name + "/"));
        if (creating?.type === "rename" && creating.target === name) {
          result.push({
            key: "__rename__" + name,
            inline: true,
            level,
            name,
          });
        } else {
          result.push({ name, label, dir: !!children, level, expanded });
        }
        if (expanded) visit(children, name + "/", level + 1);
      }
    }
    visit(root);
    return result;
  }, [files, folders, query, fold, creating]);
  const first = Math.max(0, Math.min(start - 5, rows.length - 90));
  const useWindow = !creating;
  const visible = useWindow ? rows.slice(first, first + 100) : rows;
  return (
    <div
      className="scroll"
      onContextMenu={(event) => {
        if (event.target === event.currentTarget)
          resourceMenu(event, "", true, true);
      }}
      onScroll={(event) =>
        scroll(Math.floor(event.currentTarget.scrollTop / 22))
      }
    >
      <div
        className="dir"
        onClick={() => update({ selectedTree: "" })}
        onContextMenu={(event) => resourceMenu(event, "", true, true)}
      >
        <ChevronRight size={12} style={{ transform: "rotate(90deg)" }} />
        <span title={projectName()}>{projectName()}</span>
        <i />
        <small>{files.length}</small>
      </div>
      <div
        style={
          useWindow
            ? { height: rows.length * 22, paddingTop: first * 22 }
            : undefined
        }
      >
        {visible.map((row) =>
          row.inline ? (
            <InlineTreeInput
              key={row.key}
              entry={creating}
              level={row.level}
              files={files}
              folders={folders}
              onCommit={onCommit}
              onCancel={onCancel}
            />
          ) : (
            <button
              key={row.name}
              title={row.name}
              style={{
                paddingLeft: 8 + row.level * 14 + (row.dir ? 0 : 14),
                "--indent-level": row.level,
              }}
              className={
                "file " +
                (selected === row.name || s.selectedTree === row.name
                  ? "active "
                  : "") +
                (row.dir ? "folder" : "")
              }
              aria-expanded={row.dir ? row.expanded : undefined}
              onContextMenu={(event) =>
                resourceMenu(event, row.name, row.dir)
              }
              onClick={() => {
                update({ selectedTree: row.name });
                if (!row.dir) return edit(row.name);
                const next = new Set(fold);
                if (!next.delete(row.name)) next.add(row.name);
                toggle(next);
              }}
            >
              {row.dir ? (
                <>
                  <ChevronRight
                    size={12}
                    className="twistie"
                    style={{ transform: row.expanded ? "rotate(90deg)" : "" }}
                  />
                  <Folder size={14} className="folderIcon" />
                </>
              ) : (
                <Mark name={row.name} />
              )}
              <span>{row.label}</span>
            </button>
          ),
        )}
        {!rows.length && (
          <p className="caption">
            {query ? "No matching files" : "No files yet"}
          </p>
        )}
      </div>
    </div>
  );
});
function findFile() {
  update({ palette: "files" });
}
function promptEntry(title, value, accept) {
  update({ input: { title, value, accept } });
}
function activeParentFolder() {
  const ref = s.selectedTree ?? s.doc?.name ?? "";
  if (!ref) return "";
  if (s.folders.includes(ref)) return ref;
  const slash = ref.lastIndexOf("/");
  return slash >= 0 ? ref.slice(0, slash) : "";
}
function startInlineCreate(type, parent) {
  const resolved = parent !== undefined ? parent.replace(/\/$/, "") : activeParentFolder();
  layout({
    side: "Explorer",
    hideFiles: false,
    aiOnly: false,
    explorerFilter: "",
    creating: { type, parent: resolved, value: "" },
  });
}
function promptFolder(parent) {
  startInlineCreate("folder", parent);
}
function startInlineRename(name, isDir) {
  const slash = name.lastIndexOf("/");
  const parent = slash >= 0 ? name.slice(0, slash) : "";
  const base = slash >= 0 ? name.slice(slash + 1) : name;
  layout({
    side: "Explorer",
    hideFiles: false,
    aiOnly: false,
    explorerFilter: "",
    creating: { type: "rename", parent, target: name, isDir, value: base },
  });
}
function closeModel(doc) {
  doc.closed = true;
  clearTimeout(doc.timer);
  if (!doc.editor) doc.model?.dispose();
}
function resourceMenu(event, name, dir, isRoot = false) {
  event.preventDefault();
  event.stopPropagation();
  const prefix = isRoot
    ? ""
    : dir
      ? name
      : name.slice(0, Math.max(0, name.lastIndexOf("/")));
  const affected = () =>
    s.docs.filter(
      (doc) => doc.name === name || doc.name.startsWith(name + "/"),
    );
  async function mutate(operation, destination) {
    const docs = affected();
    if (docs.some((doc) => doc.dirty))
      throw Error("Save or close modified files first");
    if (
      operation === "trash" &&
      !confirm("Move " + name + " to the recycle bin?")
    )
      return;
    await call(operation, operation === "trash" ? name : { name, destination });
    for (const doc of docs) closeDoc(doc);
    s.context = s.context.filter(
      (file) => file !== name && !file.startsWith(name + "/"),
    );
    await refresh();
    if (destination && !dir) await edit(destination);
  }
  const actions = isRoot
    ? [
        ["New file", () => startInlineCreate("file", "")],
        ["New folder", () => startInlineCreate("folder", "")],
        ["Refresh", reloadChanged],
      ]
    : [
        ["New file", () => startInlineCreate("file", prefix)],
        ["New folder", () => startInlineCreate("folder", prefix)],
        [
          "Attach to AI",
          () =>
            attach(
              dir
                ? s.files.filter((file) => file.startsWith(name + "/"))
                : [name],
            ),
        ],
        ["Copy relative path", () => navigator.clipboard.writeText(name)],
        ["Rename", () => startInlineRename(name, dir)],
        ["Move to trash", () => mutate("trash")],
      ];
  update({
    menu: {
      x: Math.min(event.clientX, innerWidth - 210),
      y: Math.min(event.clientY, innerHeight - 230),
      actions,
    },
  });
}
function layoutKey() {
  return "vcode.layout.2." + s.root;
}
function persist() {
  if (!s.root || s.restoring) return;
  localStorage.setItem(
    layoutKey(),
    JSON.stringify({
      left: s.left,
      right: s.right,
      bottom: s.bottom,
      hideFiles: s.hideFiles,
      showChat: s.showChat,
      aiOnly: s.aiOnly,
      tabs: s.docs
        .filter((d) => d.kind || d.before !== null)
        .map((d) => d.name),
      active: s.doc?.name,
      split: s.split?.name,
    }),
  );
}
function layout(patch) {
  update(patch);
  persist();
}
async function git() {
  const current = s;
  const result = await call("git");
  if (s === current) update({ git: result });
}
const { call, listen } = window.vcode;
const root = createRoot(document.getElementById("root"));
const empty = () => ({
  files: [],
  folders: [],
  left: 240,
  right: 360,
  bottom: 250,
  side: "Explorer",
  docs: [],
  doc: null,
  panel: null,
  context: [],
  extras: [],
  messages: [],
  events: [],
  runs: {},
  permissions: [],
  tasks: [],
  diagnostics: [],
  mode: "Ask",
  prompt: "",
  status: { usage: [], history: [], memory: [], audit: [], grants: [] },
  models: [],
  error: "",
  showChat: true,
  aiOnly: false,
  creating: null,
  selectedTree: null,
  explorerFilter: "",
  zoom: Number(localStorage.getItem("vcode.zoom")) || 0,
});
let s = empty();
const render = () => root.render(<App />);
async function changeZoom(action) {
  const level = await window.vcode.call("zoom", action);
  if (typeof level !== "number") return;
  localStorage.setItem("vcode.zoom", String(level));
  update({ zoom: level });
}
const zoomPercent = (level = s.zoom) => Math.round(1.2 ** level * 100) + "%";
function update(patch) {
  Object.assign(s, patch);
  render();
}
function fail(error) {
  update({
    error: (error.message || String(error)).replace(
      /^Error invoking remote method .+?: Error: /,
      "",
    ),
  });
}
window.addEventListener("unhandledrejection", (e) => {
  e.preventDefault();
  if (e.reason?.name === "Canceled" && e.reason.message === "Canceled") return;
  fail(e.reason);
});
async function refresh() {
  const current = s;
  const [status, files] = await Promise.all([call("status"), call("index")]);
  if (current === s) update({ status, ...files });
}
function show(panel) {
  if (panel === "API keys" && s.root) panel = "Models & usage";
  update({ panel });
}
async function open() {
  if (
    s.docs.some((d) => d.dirty) &&
    !confirm("Discard unsaved changes and open another workspace?")
  )
    return;
  if (
    s.hasShell &&
    !confirm("Switching folders will close the running terminal. Continue?")
  )
    return;
  const project = await call("open");
  if (!project) return;
  const setupModel = !s.root && s.setupModel;
  for (const doc of s.docs) closeModel(doc);
  s = {
    ...empty(),
    ...project,
    preferredProvider: s.root ? undefined : s.preferredProvider,
  };
  const saved = JSON.parse(localStorage.getItem(layoutKey()) || "{}");
  const { tabs = [], active, split: splitName, ...prefs } = saved;
  update({ ...prefs, restoring: true });
  git();
  update({ status: await call("status") });
  if (setupModel && !project.configured && !s.config.model && !s.config.autocomplete) {
    try {
      update({ config: await call("config", {
        ...s.config, model: setupModel, localOnly: false,
      }) });
    } catch (err) { fail(err); }
  }
  for (const name of tabs.filter((name) => s.files.includes(name)).slice(-20)) {
    try {
      await edit(name);
    } catch (err) {
      fail(err);
    }
  }
  s.doc = s.docs.find((d) => d.name === active) || s.doc;
  s.split = s.docs.find((d) => d.name === splitName && d !== s.doc);
  update({ restoring: false });
}
async function edit(name, line) {
  const current = s;
  let doc = s.docs.find((d) => d.name === name);
  if (!doc) {
    const type = kind(name);
    const data = await call(type ? "previewBytes" : "document", name);
    if (current !== s) return;
    if (s.docs.some((d) => d.name === name)) return edit(name, line);
    if (type) {
      doc = { name, kind: type, bytes: data };
    } else if (data?.kind === "binary") {
      doc = {
        name,
        kind: "binary",
        bytes: data.bytes,
        size: data.size,
        offset: data.offset,
        truncated: data.truncated,
        reason: data.reason,
        encoding: data.encoding,
        readOnly: true,
      };
    } else {
      const before = data.text;
      doc = {
        name,
        before,
        encoding: data.encoding,
        readOnly: data.readOnly,
        content: before ?? "",
        dirty: before === null,
      };
    }
    s.docs.push(doc);
  }
  if (doc === s.split) {
    s.split = null;
  }
  doc.line = line;
  layout({ doc, panel: null, inlineStatus: null, aiOnly: false, selectedTree: name });
  if (line && doc.editor) {
    doc.editor.revealLineInCenter(line);
    doc.editor.setSelection({
      startLineNumber: line,
      endLineNumber: line,
      startColumn: 1,
      endColumn: doc.editor.getModel().getLineMaxColumn(line),
    });
  }
}
function closeDoc(doc) {
  if (doc.dirty && !confirm("Discard unsaved changes in " + doc.name + "?"))
    return;
  closeModel(doc);
  if (s.split === doc) s.split = null;
  s.diagnostics = s.diagnostics.filter((d) => d.file !== doc.name);
  s.docs = s.docs.filter((d) => d !== doc);
  if (s.doc === doc) s.doc = s.docs.at(-1);
  if (s.doc === s.split) s.split = null;
  persist();
  render();
}
async function save(doc) {
  clearTimeout(doc.timer);
  if (doc.closed || !doc.dirty) return;
  if (doc.saving) {
    doc.queued = true;
    return;
  }
  const { name, before, content } = doc;
  doc.saving = true;
  try {
    await call("save", { name, before, content });
    doc.before = content;
    doc.dirty = doc.content !== content;
    persist();
    git();
    await refresh();
  } finally {
    doc.saving = false;
    if (doc.queued) {
      doc.queued = false;
      await save(doc);
    }
  }
}
async function reloadChanged() {
  const current = s;
  for (const doc of [...current.docs]) {
    if (doc.dirty || doc.kind || doc.readOnly) continue;
    const before = await call("read", doc.name);
    if (doc.dirty || doc.before === before || current !== s) continue;
    if (before === null) closeDoc(doc);
    else {
      doc.before = before;
      doc.content = before;
      doc.model?.setValue(before);
    }
  }
  git();
  await refresh();
}
listen((event) => {
  if (event.token) s.permissions.push(event);
  else if (event.dismiss)
    s.permissions = s.permissions.filter((p) => p.token !== event.dismiss);
  else if (event.diagnostic)
    s.diagnostics.unshift({ message: event.diagnostic, source: "Preview" });
  else if (s.runs[event.id]) {
    const run = s.runs[event.id];
    if (event.delta) {
      run.partial = (run.partial || "") + event.delta;
      if (!run.frame)
        run.frame = requestAnimationFrame(() => {
          run.frame = 0;
          render();
        });
      return;
    }
    run.state = event.state;
    if (run.mode !== "Complete") s.events.push(event);
  }
  render();
});
function attach(names) {
  s.simple = false;
  names = names.filter((n) => !kind(n));
  update({ context: [...new Set([...s.context, ...names])] });
}
function extra(label, text) {
  if (text) update({ simple: false, extras: [...s.extras, { label, text }] });
}
function addDiagnostic(item, action) {
  update({
    panel: null,
    showChat: true,
    mode: action.startsWith("Fix") ? "Agent" : "Debug",
    prompt:
      action +
      " in " +
      (item.file || item.source) +
      ":" +
      (item.startLineNumber || "") +
      "\n" +
      item.message,
  });
  if (item.file) attach([item.file]);
}
async function run(mode, text, team) {
  const current = s;
  const id = crypto.randomUUID();

  const target = team?.model || s.config.models[mode] || s.config.model;
  if (
    !target?.includes("/") ||
    !target.split("/").slice(1).join("") ||
    (s.config.localOnly && !target.startsWith("Local/"))
  ) {
    update({ panel: "Models & usage", error: "" });
    return;
  }
  const entry = { id, mode, text, team, state: "Starting" };
  s.runs[id] = entry;
  if (team) team.run = id;
  const history =
    team || !s.includeHistory
      ? []
      : s.messages.slice(-8).map(({ role, content }) => ({ role, content }));
  const files = team ? team.files : s.simple && mode === "Ask" ? [] : s.context;
  if (!team) {
    s.messages.push({ role: "user", content: text });
    update({ prompt: "", error: "", plan: mode === "Plan" ? null : s.plan });
  }

  try {
    const result = await call("run", {
      id,
      mode,
      text:
        (s.simple && mode === "Ask") || team
          ? text
          : [
              text,
              ...s.extras.map((item) => item.label + "\n" + item.text),
            ].join("\n"),
      history,
      files,
      simple: s.simple && mode === "Ask" && !team,
      team,
    });
    if (current !== s) return;

    if (team) {
      Object.assign(team, result, { done: true });
      return;
    }
    if (result.plan) {
      s.plan = {
        ...result.plan,
        request: text,
        tasks: result.plan.tasks.map((t) => ({ ...t, approved: false })),
      };
    } else {
      s.messages.push({
        role: "assistant",
        content: String(result.answer || ""),
        mode,
        id,
        verified: result.verified,
      });
    }
  } catch (error) {
    if (current !== s) return;
    if (team) team.error = error.message;
    else s.retry = { mode, text };
    fail(error);
  } finally {
    if (current === s) {
      delete s.runs[id];
      render();
      if (mode === "Agent") await reloadChanged();
      else update({ status: await call("status") });
    }
  }
}
function send() {
  if (!s.prompt.trim()) return;
  const active = Object.values(s.runs).find(
    (r) => !r.team && r.mode === "Agent",
  );
  if (active) {
    call("control", { id: active.id, action: "steer", text: s.prompt });
    s.messages.push({ role: "user", content: s.prompt });
    update({ prompt: "" });
    return;
  }
  run(s.mode, s.prompt);
}
function Icon({ icon: Glyph, label, onClick, active }) {
  return (
    <button
      title={label}
      aria-label={label}
      className={"icon " + (active ? "active" : "")}
      onClick={onClick}
    >
      <Glyph size={16} />
    </button>
  );
}
function Panel({ title, children, close, wide = false }) {
  return (
    <div className="shade">
      <section className={"panel " + (wide ? "wide" : "")}>
        <header>
          <strong>{title}</strong>
          <i />
          <Icon icon={X} label="Close" onClick={close || (() => show(null))} />
        </header>
        <div className="body">{children}</div>
      </section>
    </div>
  );
}
function Permission({ item }) {
  const decide = async (choice) => {
    await call("decision", { token: item.token, choice });
    update({ permissions: s.permissions.filter((p) => p !== item) });
  };
  return (
    <Panel
      wide
      title={item.agent + " · " + item.operation}
      close={() => decide("deny")}
    >
      <small>{item.root}</small>
      {typeof item.detail === "string" ? (
        <pre>{item.detail}</pre>
      ) : (
        <>
          <p>{item.detail.reason}</p>
          <Diff {...item.detail} />
        </>
      )}
      <footer>
        <button onClick={() => decide("deny")}>Deny</button>
        <i />
        {item.session && (
          <button onClick={() => decide("session")}>Allow for session</button>
        )}
        <button className="primary" onClick={() => decide("once")}>
          Allow once
        </button>
      </footer>
    </Panel>
  );
}
function Explorer() {
  const filter = s.explorerFilter || "";
  async function commitInline(raw) {
    const entry = s.creating;
    if (!entry) return;
    const cleaned = raw.replace(/\t/g, "").trim();
    const isTrailingSlash = cleaned.endsWith("/");
    const parts = cleaned
      .replace(/\/+$/, "")
      .split("/")
      .filter((p) => p.length > 0);
    const relative = parts.join("/");
    const full = (entry.parent ? entry.parent + "/" : "") + relative;
    update({ creating: null });
    if (!relative) return;
    try {
      if (entry.type === "rename") {
        if (full === entry.target) return;
        const docs = s.docs.filter(
          (d) =>
            d.name === entry.target || d.name.startsWith(entry.target + "/"),
        );
        if (docs.some((d) => d.dirty))
          throw Error("Save or close modified files first");
        await call("rename", { name: entry.target, destination: full });
        for (const doc of docs) closeDoc(doc);
        s.context = s.context.filter(
          (f) => f !== entry.target && !f.startsWith(entry.target + "/"),
        );
        await refresh();
        update({ selectedTree: full });
        if (!entry.isDir) await edit(full);
      } else if (entry.type === "folder" || isTrailingSlash) {
        await call("mkdir", full);
        await refresh();
        update({ selectedTree: full });
      } else {
        await call("save", {
          name: full,
          before: null,
          content: "",
          title: "Create file",
        });
        await refresh();
        await edit(full);
      }
    } catch (error) {
      fail(error);
    }
  }
  return (
    <aside>
      <header>
        EXPLORER
        <i />
        <Icon
          icon={Plus}
          label="New file"
          onClick={() => startInlineCreate("file")}
        />
        <Icon
          icon={FolderPlus}
          label="New folder"
          onClick={() => startInlineCreate("folder")}
        />
        <Icon icon={RefreshCw} label="Refresh files" onClick={reloadChanged} />
        <Icon icon={ChevronsDownUp} label="Collapse all folders" onClick={() => foldTree(true)} />
        <Icon icon={ChevronsUpDown} label="Expand all folders" onClick={() => foldTree(false)} />
      </header>
      <div className="filter">
        <Search size={14} />
        <input
          placeholder="Find a file"
          value={filter}
          onChange={(e) => update({ explorerFilter: e.target.value })}
        />
      </div>
      <Tree
        key={s.root + ":" + (s.treeVersion || 0)}
        filter={filter}
        selected={s.doc?.name}
        files={s.files}
        folders={s.folders}
        creating={s.creating}
        onCommit={commitInline}
        onCancel={() => update({ creating: null })}
      />
    </aside>
  );
}
function promptPath(parent) {
  startInlineCreate("file", parent);
}
function InputPanel() {
  const { title, accept, value } = s.input;
  return (
    <Panel title={title} close={() => update({ input: null })}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const text = e.target.elements.value.value.trim();
          update({ input: null });
          if (text) accept(text);
        }}
      >
        <input autoFocus name="value" defaultValue={value} required />
        <button className="primary">Continue</button>
      </form>
    </Panel>
  );
}
function Plan() {
  const plan = s.plan;
  const selected = plan.tasks.filter((t) => t.approved);
  function start() {
    for (const task of selected)
      if (
        Array.isArray(task.dependsOn) &&
        task.dependsOn.some((n) => !plan.tasks[n - 1]?.approved)
      )
        return fail(Error("Approve required dependencies first"));
    const approved = { ...plan, tasks: selected };
    delete approved.request;
    update({ mode: "Agent", plan: null });
    run(
      "Agent",
      "Implement only these approved tasks. " + JSON.stringify(approved),
    );
  }
  return (
    <article>
      <h3>{plan.title}</h3>
      {Object.entries(plan)
        .filter(([key]) => !["request", "title", "tasks"].includes(key))
        .map(([key, value]) => (
          <details key={key}>
            <summary>{key}</summary>
            <textarea
              value={typeof value === "string" ? value : JSON.stringify(value)}
              onChange={(e) => {
                plan[key] = e.target.value;
                render();
              }}
            />
          </details>
        ))}
      <p>
        {selected.length} / {plan.tasks.length} approved
      </p>
      {plan.tasks.map((task, index) => (
        <div key={index}>
          <label>
            <input
              type="checkbox"
              checked={task.approved}
              onChange={(e) => {
                task.approved = e.target.checked;
                render();
              }}
            />
            Task {index + 1} · {String(task.complexity || "")}
          </label>
          <textarea
            value={task.description}
            onChange={(e) => {
              task.approved = false;
              task.description = e.target.value;
              render();
            }}
          />
          <details>
            <summary>Files and dependencies</summary>
            {JSON.stringify(task.files)} · Requires{" "}
            {JSON.stringify(task.dependsOn)}
          </details>
        </div>
      ))}
      <div className="row">
        <button
          onClick={() => {
            plan.tasks.forEach((t) => (t.approved = true));
            render();
          }}
        >
          Approve plan
        </button>
        <button className="primary" disabled={!selected.length} onClick={start}>
          Start implementation
        </button>
        <button onClick={() => run("Plan", plan.request + "\n" + s.prompt)}>
          Regenerate with instructions
        </button>
        <button onClick={() => update({ plan: null })}>Cancel</button>
      </div>
    </article>
  );
}
function References({ text }) {
  const parts = text.split(/```[^\n]*\n([\s\S]*?)```/g);
  if (parts.length > 1)
    return parts.map((part, i) =>
      i % 2 ? (
        <pre key={i} className="code">
          {part}
        </pre>
      ) : (
        <References key={i} text={part} />
      ),
    );
  return (
    <pre>
      {text.split(/([\w./-]+:\d+)/g).map((part, i) => {
        const [name, line] = part.split(":");
        return line && s.files.includes(name) ? (
          <button key={i} onClick={() => edit(name, Number(line))}>
            {part}
          </button>
        ) : (
          part
        );
      })}
    </pre>
  );
}
function ActivityList({ id }) {
  return s.events
    .filter((event) => event.id === id)
    .map((event, i) => (
      <details key={i}>
        <summary>{event.state}</summary>
        <pre>{event.detail}</pre>
      </details>
    ));
}
function Controls({ entry }) {
  function control(action) {
    entry.paused = action === "pause";
    call("control", { id: entry.id, action });
    render();
  }
  return (
    <div>
      <p>{entry.state}</p>
      {entry.partial && <pre>{entry.partial}</pre>}
      <div className="row">
        <button onClick={() => control(entry.paused ? "resume" : "pause")}>
          {entry.paused ? "Resume" : "Pause"}
        </button>
        <button onClick={() => control("stop")}>Stop</button>
      </div>
      <ActivityList id={entry.id} />
    </div>
  );
}
function Chat() {
  const active = Object.values(s.runs).find(
    (r) => !r.team && r.mode !== "Complete",
  );
  const ref = useRef();
  useEffect(() => {
    ref.current.scrollTop = ref.current.scrollHeight;
  }, [s.messages.length, s.events.length, s.plan, active?.partial]);
  const mention = !s.simple && s.prompt.match(/@([^\s@]*)$/);
  const contextBytes = new TextEncoder().encode(
    [
      s.prompt,
      ...s.extras.map((e) => e.text),
      ...s.context.map(
        (name) => s.docs.find((doc) => doc.name === name)?.before || "",
      ),
      ...(s.includeHistory ? s.messages.slice(-8).map((m) => m.content) : []),
    ].join("\n"),
  ).length;
  const shortcuts = [
    "selection",
    "openfiles",
    "memory",
    "errors",
    "codebase",
    "file",
    "folder",
    "docs",
  ];
  return (
    <section className={"chat" + (s.aiOnly ? " aiOnly" : "")}>
      <header>
        <Sparkles size={16} /> VCODE AI
        <select
          disabled={!!active}
          value={s.simple ? "Simple chat" : "Coding session"}
          onChange={(e) =>
            update({
              simple: e.target.value === "Simple chat",
              mode: "Ask",
              context: [],
              extras: [],
              plan: null,
              messages: [],
              includeHistory: false,
            })
          }
        >
          <option>Coding session</option>
          <option>Simple chat</option>
        </select>
        <i />
        <Icon
          icon={s.aiOnly ? Minimize2 : Maximize2}
          label={s.aiOnly ? "Show files & editor" : "AI-only mode"}
          active={s.aiOnly}
          onClick={() => layout({ aiOnly: !s.aiOnly, showChat: true })}
        />
        <Icon
          icon={Plus}
          label="Clear conversation"
          onClick={() =>
            update({
              messages: [],
              events: [],
              plan: null,
              retry: null,
              context: [],
              extras: [],
            })
          }
        />
      </header>
        <div className="messages scroll" ref={ref}>
        {!s.messages.length && !active && (
          <div className="intro">
            <Sparkles className="spark" size={24} />
            <h2>{s.simple ? "Simple chat" : "Ask Vcode"}</h2>
            <p>
              {s.simple
                ? "Ask a question without sharing project files."
                : s.config.strict
                  ? "Attach files or select code to start a grounded conversation."
                  : "Automatic context can discover relevant project files."}
            </p>
            {!s.simple &&
              [
                "Explain this file",
                "Plan a refactor",
                "Find potential bugs",
              ].map((label, i) => (
                <button
                  key={label}
                  onClick={() => {
                    if (s.doc && !s.doc.kind) attach([s.doc.name]);
                    else show("Context Manager");
                    update({
                      mode: ["Ask", "Plan", "Debug"][i],
                      prompt: label,
                    });
                  }}
                >
                  {React.createElement([FileText, Layers, Bug][i], {
                    size: 14,
                  })}
                  {label}
                  <i />
                  <ArrowUpRight size={13} />
                </button>
              ))}
          </div>
        )}
        {s.messages.map((m, i) => (
          <article key={i} className={m.role === "user" ? "msg-user" : "msg-ai"}>
            <small>{m.role === "user" ? "YOU" : m.mode.toUpperCase()}</small>
            <References text={m.content} />
            {m.role === "assistant" && m.mode !== "Agent" && (
              <button
                onClick={() =>
                  update({
                    mode: "Agent",
                    prompt: "Implement this solution:\n" + m.content,
                  })
                }
              >
                Implement with Agent
              </button>
            )}
            {m.mode === "Agent" && (
              <>
                <strong>
                  {m.verified
                    ? "Verification command exited 0"
                    : "Verification outstanding"}
                </strong>
                <ActivityList id={m.id} />
                <button onClick={() => show("Time Machine")}>
                  View changes / undo
                </button>
              </>
            )}
          </article>
        ))}
        {s.plan && <Plan />}
        {active && <Controls entry={active} />}
        {s.retry && (
          <button
            onClick={() => {
              const { mode, text } = s.retry;
              s.retry = null;
              run(mode, text);
            }}
          >
            Retry last failed request
          </button>
        )}
      </div>
      <div className="composer">
        <small title="Prompt, open attached files, extras and included messages. The backend also checks the final request.">
          {contextBytes.toLocaleString()} bytes ·{" "}
          {s.config.context.toLocaleString()} token window
        </small>
        <progress value={contextBytes} max={s.config.context} />
        {mention && (
          <div className="choices">
            {[...shortcuts, ...s.files.filter((n) => !kind(n))]
              .filter((name) => name.includes(mention[1]))
              .slice(0, 10)
              .map((name) => (
                <button
                  key={name}
                  onClick={() => {
                    s.prompt = s.prompt.slice(0, -mention[0].length);
                    if (!shortcuts.includes(name)) attach([name]);
                    else if (name === "selection")
                      extra(name, s.doc?.selection);
                    else if (name === "openfiles")
                      attach(s.docs.map((d) => d.name));
                    else if (name === "errors")
                      extra(name, JSON.stringify(s.diagnostics));
                    else
                      show(
                        name === "memory" ? "Project Brain" : "Context Manager",
                      );
                    render();
                  }}
                >
                  @{name}
                </button>
              ))}
          </div>
        )}
        <div className="row">
          {s.context.map((file) => (
            <button
              key={file}
              onClick={() =>
                update({ context: s.context.filter((f) => f !== file) })
              }
            >
              {file} ×
            </button>
          ))}
          {s.extras.map((item, i) => (
            <button
              key={i}
              onClick={() =>
                update({ extras: s.extras.filter((e) => e !== item) })
              }
            >
              {item.label} ×
            </button>
          ))}
        </div>
        <textarea
          aria-label="Message"
          placeholder={
            active
              ? "Send additional instructions…"
              : "Ask a question or type @ for context"
          }
          value={s.prompt}
          onChange={(e) => update({ prompt: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <div className="row">
          {!s.simple && (
            <Icon
              icon={Paperclip}
              label="Context Manager"
              onClick={() => show("Context Manager")}
            />
          )}
          <select
            disabled={s.simple}
            value={s.mode}
            onChange={(e) => update({ mode: e.target.value })}
          >
            {["Ask", "Plan", "Agent", "Debug"].map((mode) => (
              <option key={mode}>{mode}</option>
            ))}
          </select>
          <i />
          <button
            className="primary"
            aria-label="Send"
            disabled={!s.prompt.trim() || (active && active.mode !== "Agent")}
            onClick={send}
          >
            <Send size={16} />
          </button>
        </div>
      </div>
      <button className="model" onClick={() => show("Models & usage")}>
        {s.config.models[s.mode] || s.config.model || "Select model"} ·{" "}
        {s.config.localOnly ? "Local only" : "Cloud enabled"}
      </button>
    </section>
  );
}
function toggleTerminal() {
  layout({ hasShell: true, shellVisible: !s.shellVisible });
}
function focusAI() {
  layout({ showChat: true });
  requestAnimationFrame(() =>
    document.querySelector(".composer textarea")?.focus(),
  );
}
function sidebar(side) {
  layout({
    side,
    hideFiles: !s.aiOnly && s.side === side && !s.hideFiles,
    aiOnly: false,
  });
}
function split() {
  if (s.split) return layout({ split: null });
  const other = s.docs.find((d) => d !== s.doc);
  if (!other)
    return update({ error: "Open a second file to split the editor." });
  layout({ split: other });
}
function foldTree(foldAll) {
  layout({ side: "Explorer", hideFiles: false, aiOnly: false, foldAll,
    explorerFilter: "", creating: null, treeVersion: (s.treeVersion || 0) + 1 });
}
function closeTabs(keep) {
  const docs = s.docs.filter(d => d !== keep);
  if (docs.some(d => d.saving)) return fail(Error("Wait for saving to finish."));
  const dirty = docs.filter(d => d.dirty);
  if (dirty.length && !confirm("Discard unsaved changes in " + dirty.map(d => d.name).join(", ") + "?")) return;
  for (const doc of docs) {
    doc.dirty = false;
    closeDoc(doc);
  }
}
function debugFile() {
  startDebug(s.doc, update, fail);
}
function GitHubPanel({ config, apply }) {
  const [account, setAccount] = useState({models:[]});
  const [busy, pending] = useState("check");
  const [error, report] = useState("");
  const [model, select] = useState(config.model);
  const [inline, enable] = useState(config.autocomplete);
  const [completion, choose] = useState(config.models.Complete || "");
  const valid = id => account.models.some(m => m.id === id && m.policy !== "disabled");
  async function load(action) {
    pending(action);
    report("");
    try {
      const result = await call("copilotCatalog", action);
      setAccount(result);
      if (result.signedIn && !result.models.length)
        report("No Copilot models returned. Check your plan and organization policy.");
    } catch (err) {
      setAccount({models:[]});
      report(err.message);
    } finally { pending(""); }
  }
  useEffect(() => { load("check"); }, []);
  async function useModels() {
    const models = {...config.models};
    for (const mode of ["Agent","Ask","Plan","Debug"]) delete models[mode];
    if (inline && valid(completion)) models.Complete = completion;
    else delete models.Complete;
    pending("save");
    try {
      if (await apply(true, {...config, model, models, autocomplete:inline, localOnly:false}) !== false)
        layout({showChat:true});
    } catch (err) { report(err.message); }
    finally { pending(""); }
  }
  const options = account.models.map(m =>
    <option key={m.id} value={m.id} disabled={m.policy === "disabled"}>
      {m.name}{m.policy === "disabled" ? " (disabled by policy)" : ""}
    </option>);
  return <>
    <div className="row">
      <strong>{account.signedIn ? account.login || "Signed in" : "GitHub account"}</strong>
      <i />
      <button disabled={!!busy} onClick={() => load("login")}>
        {account.signedIn ? "Switch account" : "Sign in with GitHub"}
      </button>
      <button disabled={!!busy} onClick={() => load("refresh")}>Refresh models</button>
    </div>
    {busy && <p role="status">{busy === "login" ? "Finish sign-in in your browser. Models will load automatically." : busy === "save" ? "Saving…" : "Checking account and available models…"}</p>}
    {error && <p role="alert" className="warn">{error}</p>}
    {account.signedIn && <>
      <label>Chat and agent
        <select disabled={!!busy} value={valid(model) ? model : ""} onChange={e => select(e.target.value)}>
          <option disabled value="">Choose a Copilot model</option>{options}
        </select>
      </label>
      <label><input type="checkbox" checked={inline} onChange={e => enable(e.target.checked)}/>Enable inline suggestions</label>
      {inline && <label>Inline model
        <select value={valid(completion) ? completion : ""} onChange={e => choose(e.target.value)}>
          <option value="">Same as chat</option>{options}
        </select>
      </label>}
      <p>This enables cloud access and replaces this workspace’s model overrides. Inline requests share nearby code and may use your Copilot allowance.</p>
      <button className="primary" disabled={!!busy || !valid(model)} onClick={useModels}>Use in Vcode</button>
    </>}
  </>;
}
function commands() {
  const zoomActions = [
    { group: "View", label: "Zoom in", shortcut: "Ctrl +", run: () => changeZoom("in") },
    { group: "View", label: "Zoom out", shortcut: "Ctrl -", run: () => changeZoom("out") },
    { group: "View", label: "Reset zoom", shortcut: "Ctrl 0", run: () => changeZoom("reset") },
  ];
  const actions = [
    { group: "File", label: "Open folder", shortcut: "Ctrl O", run: open },
    { group: "File", label: "API keys", run: () => show("API keys") },
    {
      group: "View",
      label: "Command palette",
      shortcut: "Ctrl Shift P",
      run: () => update({ palette: "commands" }),
    },
    ...zoomActions,
  ];
  if (!s.root) return actions;
  return [
    ...actions,
    { group: "View", label: "GitHub Copilot", run: () => show("GitHub Copilot") },
    { group: "View", label: "Extensions", shortcut: "Ctrl Shift X", run: () => show("Extensions") },
    { group: "View", label: "Collapse all folders", run: () => foldTree(true) },
    { group: "View", label: "Expand all folders", run: () => foldTree(false) },
    { group: "File", label: "Close all editors", shortcut: "Ctrl Shift W", run: () => closeTabs() },
    { group: "File", label: "Close other editors", run: () => closeTabs(s.doc) },
    { group: "Terminal", label: "Debug active JavaScript file", shortcut: "F5", run: debugFile },
    {
      group: "File",
      label: "New file",
      shortcut: "Ctrl N",
      run: () => promptPath(),
    },
    { group: "File", label: "New folder", run: () => promptFolder() },
    ...(s.doc && !s.doc.kind
      ? [
          {
            group: "File",
            label: "Save file",
            shortcut: "Ctrl S",
            run: () => save(s.doc),
          },
          {
            group: "File",
            label: "Find and replace",
            shortcut: "Ctrl H",
            run: () =>
              s.doc.editor?.trigger(
                "keyboard",
                "editor.action.startFindReplaceAction",
                {},
              ),
          },
        ]
      : []),
    {
      group: "View",
      label: "Toggle sidebar",
      layout: 0,
      shortcut: "Ctrl B",
      run: () => layout({ hideFiles: !s.hideFiles }),
    },
    {
      group: "View",
      label: "Search project",
      shortcut: "Ctrl Shift F",
      run: () => layout({ side: "Search", hideFiles: false }),
    },
    {
      group: "View",
      label: "Toggle assistant",
      layout: 2,
      run: () => layout({ showChat: !s.showChat, aiOnly: false }),
    },
    {
      group: "View",
      label: s.aiOnly ? "Show files & editor" : "AI-only mode",
      layout: 3,
      shortcut: "Ctrl Shift L",
      run: () => layout({ aiOnly: !s.aiOnly, showChat: true }),
    },
    { group: "View", label: "Split editor", run: split },
    { group: "View", label: "AI providers", run: () => show("Models & usage") },
    { group: "View", label: "Editor settings", run: () => show("Settings") },
    {
      group: "View",
      label: "Trigger inline suggestion",
      shortcut: "Alt \\",
      run: () => {
        s.doc?.editor?.focus();
        s.doc?.editor?.trigger(
          "keyboard",
          "editor.action.inlineSuggest.trigger",
          { explicit: true },
        );
      },
    },
    {
      group: "Terminal",
      label: "Toggle terminal panel",
      layout: 1,
      shortcut: "Ctrl \u0060",
      run: toggleTerminal,
    },
    {
      group: "Terminal",
      label: "Show diagnostics",
      run: () => show("Diagnostics"),
    },
  ];
}
function editContent(doc, content) {
  const dirty = doc.dirty;
  doc.content = content;
  doc.dirty = content !== doc.before;
  if (dirty !== doc.dirty) render();
  clearTimeout(doc.timer);
  if (s.config.autosave && doc.dirty)
    doc.timer = setTimeout(() => {
      if (!doc.closed && s.config.autosave) save(doc);
    }, 1000);
}
function cursor(doc, pos, language) {
  doc.position = pos;
  doc.language = language;
  const el = document.getElementById("cursor");
  if (el && doc === s.doc) el.textContent = cursorText(doc);
}
function cursorText(doc) {
  const pos = doc?.position;
  return pos
    ? "Ln " +
        pos.lineNumber +
        ", Col " +
        pos.column +
        "  ·  " +
        doc.language +
        "  ·  " +
        doc.encoding
    : "";
}
function Pane({ doc, secondary }) {
  return (
    <section className="pane">
      <header className="crumb">
        <span title={doc.name}>{doc.name.split("/").join("  ›  ")}</span>
        <i />
        {doc.kind || doc.readOnly ? (
          <small>Read only</small>
        ) : (
          <>
            <Icon
              icon={Paperclip}
              label="Attach file to AI"
              onClick={() => attach([doc.name])}
            />
            <Icon icon={Save} label="Save file" onClick={() => save(doc)} />
          </>
        )}
        <Icon
          icon={secondary ? X : Columns2}
          label={secondary ? "Close split" : "Split editor"}
          onClick={split}
        />
      </header>
      {doc.kind ? (
        <Preview
          key={doc.name}
          doc={doc}
          loadSlice={
            doc.kind === "binary"
              ? async (offset, length) => {
                  const data = await call("binarySlice", {
                    name: doc.name,
                    offset,
                    length,
                    reason: doc.reason,
                  });
                  doc.bytes = data.bytes;
                  doc.offset = data.offset;
                  doc.truncated = data.truncated;
                  doc.size = data.size;
                  render();
                }
              : undefined
          }
        />
      ) : (
        <Editor
          doc={doc}
          config={s.config}
          onChange={(value) => editContent(doc, value)}
          save={() => save(doc)}
          diagnostics={(items) =>
            update({
              diagnostics: [
                ...s.diagnostics.filter((d) => d.file !== doc.name),
                ...items.map((d) => ({ ...d, file: doc.name })),
              ],
            })
          }
          related={() => s.context}
          position={(pos, lang) => cursor(doc, pos, lang)}
          report={(status, detail) =>
            update({ inlineStatus: status, inlineDetail: detail })
          }
          account={async () => {
            const current = s;
            const usage = await call("usage");
            if (s === current) update({ status: { ...s.status, usage } });
          }}
        />
      )}
    </section>
  );
}
function Tabs() {
  return (
    <header
      className="tabs"
      onWheel={(e) => (e.currentTarget.scrollLeft += e.deltaY)}
    >
      {s.docs.map((d) => (
        <div
          draggable
          key={d.name}
          onDragStart={(e) =>
            e.dataTransfer.setData("application/vcode-tab", d.name)
          }
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            const source = s.docs.find(
              (item) =>
                item.name === e.dataTransfer.getData("application/vcode-tab"),
            );
            if (!source || source === d) return;
            const index = s.docs.indexOf(d);
            s.docs.splice(s.docs.indexOf(source), 1);
            s.docs.splice(index, 0, source);
            layout({ docs: s.docs });
          }}
          className={s.doc === d ? "active" : ""}
        >
          <button title={d.name} onClick={() => edit(d.name)}>
            <Mark name={d.name} />
            <span>{d.name.split("/").pop()}</span>
            {d.dirty ? <span className="dirtyDot" aria-label="Unsaved" /> : null}
          </button>
          <span className="tabClose">
            <Icon icon={X} label="Close file" onClick={() => closeDoc(d)} />
          </span>
        </div>
      ))}
    </header>
  );
}
function App() {
  useEffect(() => {
    if (s.zoom) call("zoom", s.zoom).then((level) => update({ zoom: level }));
    const resize = () => render();
    const warn = (e) => {
      if (s.docs.some((doc) => doc.dirty)) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const key = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        if (
          e.key === "+" ||
          e.key === "=" ||
          e.code === "Equal" ||
          e.code === "NumpadAdd"
        ) {
          e.preventDefault();
          e.stopPropagation();
          changeZoom("in");
          return;
        }
        if (
          e.key === "-" ||
          e.code === "Minus" ||
          e.code === "NumpadSubtract"
        ) {
          e.preventDefault();
          e.stopPropagation();
          changeZoom("out");
          return;
        }
        if (
          (e.key === "0" || e.code === "Digit0" || e.code === "Numpad0") &&
          !e.shiftKey
        ) {
          e.preventDefault();
          e.stopPropagation();
          changeZoom("reset");
          return;
        }
      }
      if (e.key === "F5" && s.root && !s.panel && !s.permissions.length && !s.input && !s.palette) {
        e.preventDefault();
        if (!e.repeat) debugFile();
        return;
      }
      if (e.key === "Escape") {
        if (s.menu) update({ menu: null });
        else if (s.input) update({ input: null });
        else if (s.panel && !s.permissions.length) show(null);
        return;
      }
      if (
        !(e.ctrlKey || e.metaKey) ||
        s.input ||
        s.panel ||
        s.permissions.length ||
        s.palette
      )
        return;
      const shortcut = (e.shiftKey ? "shift " : "") + e.key.toLowerCase();
      const action = {
        o: open,
        p: findFile,
        "shift p": () => update({ palette: "commands" }),
        ...(s.root
          ? {
              "\u0060": toggleTerminal,
              n: () => promptPath(),
              b: () => layout({ hideFiles: !s.hideFiles, aiOnly: false }),
              l: focusAI,
              "shift l": () => layout({ aiOnly: !s.aiOnly, showChat: true }),
              "shift f": () => layout({ side: "Search", hideFiles: false }),
              w: () => s.doc && closeDoc(s.doc),
              "shift w": () => closeTabs(),
              "shift x": () => show("Extensions"),
              "\\": split,
            }
          : {}),
      }[shortcut];
      if (action) {
        e.preventDefault();
        e.stopPropagation();
        action();
      }
    };
    window.addEventListener("keydown", key, true);
    window.addEventListener("resize", resize);
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("resize", resize);
      window.removeEventListener("beforeunload", warn);
    };
  }, []);
  const doc = s.doc;
  const usage = s.status.usage;
  const total = usage.reduce((sum, r) => sum + (r.total || 0), 0);
  const left = Math.min(s.left, innerWidth * 0.27);
  const right = Math.min(s.right, innerWidth * 0.36);
  const bottom = Math.min(s.bottom, innerHeight * 0.54);
  const target = s.config?.models.Complete || s.config?.model;
  const inline = !s.config?.autocomplete
    ? "Off"
    : !target || (s.config.localOnly && !target.startsWith("Local/"))
      ? "Unavailable"
      : s.inlineStatus || "Ready";
  return (
    <main
      data-theme={s.config?.theme}
      style={{ "--left": left + "px", "--right": right + "px" }}
    >
      <Title
        name={projectName()}
        commands={commands()}
        palette={findFile}
        keys={() => show("API keys")}
        active={Object.keys(s.runs).length > 0}
        stop={() => call("stop")}
      />
      <div className="work">
        {s.root && (
          <>
            <nav>
              {[
                [Files, "Explorer"],
                [Search, "Search"],
                [GitBranch, "Source Control"],
                [Sparkles, "AI Chat"],
                [Bot, "GitHub Copilot"],
                [Play, "Run and Debug"],
                [Blocks, "Extensions"],
                [Layers, "Context Manager"],
                [Brain, "Project Brain"],
                [History, "Time Machine"],
                [Bug, "Diagnostics"],
                [Monitor, "Live Preview"],
                [Users, "AI Team"],
                [ShieldCheck, "Permissions"],
                [KeyRound, "Models & usage"],
                [Settings2, "Settings"],
              ].map(([icon, title], index) => (
                <Icon
                  key={title}
                  icon={icon}
                  label={title}
                  active={
                    s.panel === title ||
                    (index === 3 && s.aiOnly) ||
                    (!s.aiOnly && s.side === title && !s.hideFiles)
                  }
                  onClick={() =>
                    index < 3
                      ? sidebar(title)
                      : index === 3
                        ? s.aiOnly
                          ? layout({ aiOnly: false, showChat: true })
                          : layout({ showChat: !s.showChat })
                        : title === "Run and Debug" ? debugFile() : show(title)
                  }
                />
              ))}
            </nav>
            {!s.aiOnly && !s.hideFiles && (
              <>
                {s.side === "Explorer" ? (
                  <Explorer />
                ) : (
                  <WorkspaceSide
                    key={s.side}
                    mode={s.side}
                    edit={edit}
                    git={s.git}
                    refresh={git}
                  />
                )}
                <ResizeBar
                  size={left}
                  min={170}
                  max={innerWidth * 0.27}
                  change={(left) => layout({ left })}
                  reset={240}
                />
              </>
            )}
          </>
        )}
        {!s.aiOnly && (
          <section className="center">
          {doc ? (
            <>
              <Tabs />
              <div className="panes">
                <Pane key={doc.name} doc={doc} />
                {s.split && s.split !== doc && (
                  <Pane key={s.split.name} secondary doc={s.split} />
                )}
              </div>
            </>
          ) : (
            <Welcome
              name={projectName()}
              open={open}
              newFile={() => promptPath()}
              find={findFile}
              chat={focusAI}
              keys={() => show("API keys")}
            />
          )}
          {s.hasShell && (
            <>
              {s.shellVisible && (
                <ResizeBar
                  axis="y"
                  invert
                  min={136}
                  max={innerHeight * 0.54}
                  size={bottom}
                  reset={250}
                  change={(bottom) => layout({ bottom })}
                />
              )}
              <React.Suspense fallback={<p>Loading terminal…</p>}>
                <ConsolePanel
                  debugRequest={s.debugRequest}
                  copilotRequest={s.copilotRequest}
                  key={s.root}
                  initial="Terminal"
                  height={bottom}
                  visible={s.shellVisible}
                  hide={toggleTerminal}
                  close={() => update({ hasShell: false, shellVisible: false, debugRequest: null, copilotRequest: null })}
                  diagnostics={s.diagnostics}
                  events={s.events}
                  openDiagnostic={(item) =>
                    item.file
                      ? edit(item.file, item.startLineNumber)
                      : show("Diagnostics")
                  }
                />
              </React.Suspense>
            </>
          )}
        </section>
        )}
        {s.root && (s.showChat || s.aiOnly) && (
          <>
            {!s.aiOnly && (
              <ResizeBar
                size={right}
                min={275}
                max={innerWidth * 0.36}
                invert
                change={(right) => layout({ right })}
                reset={360}
              />
            )}
            <Chat />
          </>
        )}
      </div>
      {s.palette && (
        <Palette
          commands={commands()}
          files={s.files}
          edit={edit}
          close={() => update({ palette: null })}
          commandsOnly={s.palette === "commands"}
        />
      )}
      {s.menu && (
        <div className="menuDismiss" onMouseDown={() => update({ menu: null })}>
          <div
            className="popup"
            style={{ top: s.menu.y, left: s.menu.x }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {s.menu.actions.map(([label, run]) => (
              <button
                key={label}
                onClick={() => {
                  update({ menu: null });
                  run();
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      <footer className="bar">
        {s.root ? (
          <>
            <button
              className="statusBranch"
              onClick={() => sidebar("Source Control")}
            >
              <GitBranch size={12} />
              {s.git?.branch || projectName()}
            </button>
            <button onClick={toggleTerminal}>
              <TerminalSquare size={12} />
              Terminal
            </button>
            <button onClick={() => show("Permissions")}>
              {s.config.preset}
            </button>
            <button onClick={() => show("Diagnostics")}>
              {s.diagnostics.length} diagnostics
            </button>
            <i />
            <span id="cursor">{cursorText(doc)}</span>
            <button
              title={s.inlineDetail || target || "Choose a model"}
              onClick={() => show("Settings")}
            >
              Inline · {inline}
            </button>
            <button
              className="modelStatus"
              onClick={() => show("Models & usage")}
            >
              {s.config.models[s.mode] || s.config.model || "Select model"}
            </button>
            <button onClick={() => show("Context Manager")}>
              {s.context.length} files ·{" "}
              {s.config.strict ? "Strict" : "Automatic"}
            </button>
            <button onClick={() => show("Models & usage")}>
              <Activity size={14} />
              {usage.some((r) => r.total != null)
                ? total.toLocaleString() + " reported tokens"
                : usage.length + " requests"}
              {usage.length > 0 && usage.every((r) => r.cost != null)
                ? " · $" + usage.reduce((a, r) => a + r.cost, 0).toFixed(4)
                : ""}
            </button>
          </>
        ) : (
          <span>Local Only by default</span>
        )}
        {s.zoom !== 0 && (
          <button
            title="Reset zoom (Ctrl+0)"
            onClick={() => changeZoom("reset")}
          >
            {zoomPercent()}
          </button>
        )}
      </footer>
      {s.panel === "API keys" ? (
        <Panel title="API keys">
          <KeySettings
            initialProvider={
              s.preferredProvider || s.config?.model.split("/")[0]
            }
            model={s.setupModel}
            onSelect={(setupModel) => update({ setupModel })}
            onChange={(preferredProvider) =>
              update({ models: [], preferredProvider, setupModel: undefined })
            }
          />
          <p>
            {s.setupModel ? "Selected " + s.setupModel + ". " : ""}
            Choosing a cloud model enables cloud access for the next unconfigured folder.
            Existing model choices are preserved.
          </p>
          <footer>
            <i />
            <button onClick={s.root ? () => show("Models & usage") : open}>
              {s.root ? "Models & usage" : "Open folder"}
            </button>
          </footer>
        </Panel>
      ) : (
        s.panel && <Tools key={s.panel} />
      )}

      {s.input && <InputPanel />}
      {s.permissions[0] && <Permission item={s.permissions[0]} />}
      {s.error && (
        <div className="error">
          {s.error}
          <Icon
            icon={X}
            label="Dismiss"
            onClick={() => update({ error: "" })}
          />
        </div>
      )}
    </main>
  );
}
if (new URLSearchParams(location.search).has("smoke"))
  window.smokeTest = async () => {
    window.fixture = {
      state: () => s,
      open: edit,
      save,
      layout,
      update,
      refresh,
      closeDoc,
      toggleTerminal,
    };
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    await open();
    await edit("README.md");
    for (let i = 0; i < 100 && !s.doc.editor; i++) await wait(100);
    if (!s.doc.editor?.getValue().startsWith("# Vcode"))
      throw Error("Monaco failed to load");
    for (const title of [
      "Context Manager",
      "Project Brain",
      "Permissions",
      "Models & usage",
      "Live Preview",
      "Time Machine",
      "Diagnostics",
      "AI Team",
      "Settings",
    ]) {
      show(title);
      await wait(130);
      if (!document.querySelector(".panel header")?.textContent.includes(title))
        throw Error("Failed to mount " + title);
    }
    show(null);
    return "Editor ready";
  };
render();

function Tools() {
  const [config, set] = useState(() => structuredClone(s.config));
  const [filter, search] = useState("");
  const [item, select] = useState(null);

  const [note, write] = useState({ category: "Custom Memories", text: "" });
  const [team, assign] = useState({
    name: "Frontend",
    directory: "",
    instructions: "",
    model: "",
    text: "",
  });
  const [url, address] = useState("http://localhost:5173");
  const [size, resize] = useState("1280x800");
  const [zoom, scale] = useState(1);

  const [price, rate] = useState({});
  const [range, period] = useState(30);
  const field = (key, label, type = "number") => (
    <label key={key}>
      {label}
      <input
        type={type}
        value={config[key]}
        onChange={(e) =>
          set({
            ...config,
            [key]: type === "number" ? Number(e.target.value) : e.target.value,
          })
        }
      />
    </label>
  );
  const check = (key, label) => (
    <label>
      <input
        type="checkbox"
        checked={config[key]}
        onChange={(e) => set({ ...config, [key]: e.target.checked })}
      />
      {label}
    </label>
  );
  async function apply(close = true, next = config) {
    return persist(next, close);
  }
  async function persist(config, close) {
    const model = config.models.Complete || config.model;
    let acceptInline = false;
    if (
      config.autocomplete &&
      (!s.config.autocomplete ||
        model !== (s.config.models.Complete || s.config.model) ||
        config.url !== s.config.url ||
        config.ollamaFim !== s.config.ollamaFim)
    ) {
      if (!model) throw Error("Choose an autocomplete model first");
      if (config.localOnly && !model.startsWith("Local/"))
        throw Error("Local Only requires a local autocomplete model");
      acceptInline = confirm(
        "Allow automatic inline requests to " +
          model +
          " in this workspace? This shares nearby code, imports, and declarations from up to two attached files while typing. Provider charges may apply.",
      );
      if (!acceptInline) return false;
    }
    const saved = await call("config", { ...config, acceptInline });
    update({
      config: saved,
      inlineStatus: null,
      inlineDetail: null,
      panel: close ? null : s.panel,
      preferredProvider: undefined,
    });
    await refresh();
  }
  const saveSettings = (
    <footer>
      <i />
      <button className="primary" onClick={() => apply()}>
        Save settings
      </button>
    </footer>
  );
  async function preview(action) {
    const [width, height] = size.split("x").map(Number);
    const shot = await call("preview", { action, url, width, height, zoom });
    if (action === "inspect") {
      if (!shot) throw Error("Selection timed out");
      extra("Selected element · source mapping uncertain", shot);
      update({
        panel: null,
        showChat: true,
        mode: "Agent",
        simple: false,
        prompt: "Find the source for this element and ",
      });
    } else if (shot) select(shot);
  }
  const usage = s.status.usage.filter(
    (row) =>
      row.time >= Date.now() - range * 86400000 &&
      [row.model, row.provider, row.mode, row.run]
        .join(" ")
        .toLowerCase()
        .includes(filter.toLowerCase()),
  );
  const groups = Object.entries(
    Object.groupBy(usage, (r) => new Date(r.time).toLocaleDateString()),
  );
  const sum = (rows, key) =>
    rows.reduce((total, r) => total + (r[key] || 0), 0);
  const max = Math.max(1, ...groups.map(([, rows]) => sum(rows, "total")));
  const currency = (cost) =>
    cost == null
      ? "Unavailable"
      : config.currency === "NPR" && config.rate
        ? "NPR " + (cost * config.rate).toFixed(3)
        : "$" + cost.toFixed(5);
  const searchBox = (
    <input
      placeholder="Filter"
      value={filter}
      onChange={(e) => search(e.target.value)}
    />
  );
  const categories = [
    "Project Overview",
    "Architecture",
    "Development Rules",
    "Dependencies",
    "Decisions",
    "Features",
    "Known Issues",
    "User Instructions",
    "Recent Changes",
    "Custom Memories",
  ];
  function pin(row, kind) {
    call(kind, { ...row, pin: !row.pin }).then(refresh);
  }
  function remove(kind, id) {
    if (confirm("Delete this entry?"))
      call("delete", { kind, id }).then(refresh);
  }
  const order = (a, b) => Number(!!b.pin) - Number(!!a.pin);
  return (
    <Panel title={s.panel} wide={!!item && s.panel !== "Live Preview"}>
      {s.panel === "Extensions" && <Extensions />}
      {s.panel === "GitHub Copilot" && <GitHubPanel config={config} apply={apply} />}
      {s.panel === "Settings" && (
        <>
          <h3>Editor</h3>
          <label>
            Theme
            <select
              value={config.theme}
              onChange={(e) => set({ ...config, theme: e.target.value })}
            >
              <option>Midnight</option>
              <option>Graphite</option>
              <option>Jellyfish</option>
            </select>
          </label>
          {field("fontSize", "Editor font size (10–32)")}
          {check("autosave", "Save one second after editing")}
          <h3>Inline completion</h3>
          {check("autocomplete", "Enable inline suggestions")}
          <label>
            Completion model
            <input
              value={config.models.Complete || ""}
              placeholder={config.model || "Provider/model-id"}
              onChange={(e) =>
                set({
                  ...config,
                  models: { ...config.models, Complete: e.target.value },
                })
              }
            />
          </label>
          {check(
            "ollamaFim",
            "Use Ollama fill-in-the-middle for a compatible local model",
          )}
          {check("multiline", "Multi-line suggestions")}
          {field("delay", "Delay in milliseconds (minimum 120)")}
          {field("length", "Maximum completion tokens")}
          {field(
            "disabledLanguages",
            "Excluded languages, comma-separated",
            "text",
          )}
          <p>
            Alt + backslash requests a suggestion. Tab accepts it, Escape
            dismisses it and Ctrl + Right accepts a word.
          </p>
          {s.inlineDetail && <p className="warn">{s.inlineDetail}</p>}
          {check("stream", "Stream Ask and Debug replies")}
          {saveSettings}
        </>
      )}
      {s.panel === "Models & usage" && (
        <>
          <Connection
            copilot={() => show("GitHub Copilot")}
            preferred={s.preferredProvider}
            config={config}
            set={set}
            save={apply}
          />
          <details>
            <summary>Workflow overrides</summary>
            {["Ask", "Plan", "Agent", "Complete", "Debug"].map((key) => (
              <label key={key}>
                {key}
                <input
                  placeholder={config.model || "Use default"}
                  value={config.models[key] || ""}
                  onChange={(e) =>
                    set({
                      ...config,
                      models: { ...config.models, [key]: e.target.value },
                    })
                  }
                />
              </label>
            ))}
          </details>
          <div className="grid">
            {field("context", "Context window")}
            {field("output", "Max response tokens")}
            {field("temperature", "Temperature")}
          </div>
          <details>
            <summary>Autocomplete</summary>
            {check("autocomplete", "Enable inline suggestions")}
            {check("multiline", "Multi-line")}
            {field("delay", "Debounce in ms")}
            {field("length", "Max completion tokens")}
            {field(
              "disabledLanguages",
              "Disabled languages, comma-separated",
              "text",
            )}
          </details>
          <details>
            <summary>Usage & budgets</summary>
            <p>
              Local estimates can differ from provider billing. Set USD limits
              to zero to disable. Unknown costs block budgeted requests.
            </p>
            <div className="grid">
              {field("daily", "Daily USD")}
              {field("weekly", "Weekly USD")}
              {field("monthly", "Monthly USD")}
              {field("cost", "Task USD")}
              {field("completionBudget", "Autocomplete monthly USD")}
              {field("rate", "NPR per USD · manual")}
            </div>
            <select
              value={config.currency}
              onChange={(e) => set({ ...config, currency: e.target.value })}
            >
              <option>USD</option>
              <option>NPR</option>
            </select>
            <p>USD per million tokens for {config.model}</p>
            {["input", "output"].map((k) => (
              <label key={k}>
                {k}
                <input
                  type="number"
                  min="0"
                  value={price[k] ?? config.prices[config.model]?.[k] ?? ""}
                  onChange={(e) => rate({ ...price, [k]: e.target.value })}
                />
              </label>
            ))}
            <button
              disabled={!config.model || !price.input || !price.output}
              onClick={() => {
                set({
                  ...config,
                  prices: {
                    ...config.prices,
                    [config.model]: {
                      input: +price.input,
                      output: +price.output,
                    },
                  },
                });
                rate({});
              }}
            >
              Set rates for this model
            </button>
          </details>
          {saveSettings}
          <h3>Workspace usage</h3>
          <div className="row">
            {searchBox}
            <select value={range} onChange={(e) => period(+e.target.value)}>
              {[1, 7, 30, 365].map((n) => (
                <option key={n} value={n}>
                  {n} days
                </option>
              ))}
            </select>
          </div>
          <p>
            {usage.length} requests · {usage.filter((r) => r.failed).length}{" "}
            failed ·{" "}
            {usage.length
              ? Math.round(sum(usage, "ms") / usage.length) + " ms avg"
              : "No latency data"}
          </p>
          {groups.map(([day, rows]) => (
            <div key={day}>
              <small>
                {day} · {sum(rows, "total")} reported tokens
              </small>
              <progress max={max} value={sum(rows, "total")} />
            </div>
          ))}
          {usage.slice(0, 100).map((r) => (
            <details key={r.id}>
              <summary>
                {r.mode} · {r.provider}/{r.model} · {currency(r.cost)}
              </summary>
              <pre>{JSON.stringify(r, null, 2)}</pre>
            </details>
          ))}
        </>
      )}
      {s.panel === "Permissions" && (
        <>
          <h3>Workspace permissions</h3>
          <select
            value={config.preset}
            onChange={(e) => set({ ...config, preset: e.target.value })}
          >
            {["Read only", "Supervised", "Autonomous workspace"].map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <p>
            Autonomous workspace permits direct agent text writes. Shell access
            requires automatic context and approval for each command.
          </p>
          {check("strict", "Strict context · selected paths only")}
          <div className="grid">
            {field("minutes", "Task minutes")}
            {field("calls", "Model turns")}
            {field("tokens", "Task tokens")}
            {field("retries", "Command retries")}
            {field("parallel", "Concurrent team tasks")}
          </div>
          {saveSettings}
          <h3>Session grants</h3>
          {s.status.grants.map((g) => (
            <pre key={g}>{g}</pre>
          ))}
          <button onClick={() => call("revoke").then(refresh)}>
            Stop tasks & revoke grants
          </button>
          <h3>Audit history</h3>
          {s.status.audit.map((a) => (
            <p key={a.id}>
              {new Date(a.time).toLocaleString()} · {a.agent} · {a.operation} ·{" "}
              {a.choice}
            </p>
          ))}
        </>
      )}
      {s.panel === "Context Manager" && (
        <>
          {check("strict", "Strict context")}
          {check("memory", "Retrieve relevant Project Brain entries")}
          <label>
            <input
              type="checkbox"
              checked={!!s.includeHistory}
              onChange={(e) => update({ includeHistory: e.target.checked })}
            />
            Include last eight messages
          </label>
          <p>
            File attachments use saved contents. Use selection for unsaved code.
          </p>
          <div className="row">
            <button onClick={() => attach(s.docs.map((d) => d.name))}>
              Open files
            </button>
            <button
              disabled={!s.doc?.selection}
              onClick={() => extra("Selection", s.doc.selection)}
            >
              Selection
            </button>
            <button
              onClick={() =>
                update({ context: [], extras: [], includeHistory: false })
              }
            >
              Clear
            </button>
          </div>
          {searchBox}
          <button
            onClick={() =>
              attach(s.files.filter((name) => name.startsWith(filter)))
            }
          >
            Add matching paths
          </button>
          <button
            onClick={() =>
              update({
                input: {
                  title: "Authorize a new file path",
                  accept: (path) => attach([path]),
                },
              })
            }
          >
            Add new path
          </button>
          <div className="list">
            {s.files
              .filter((name) => !kind(name) && name.includes(filter))
              .map((name) => (
                <label key={name}>
                  <input
                    type="checkbox"
                    checked={s.context.includes(name)}
                    onChange={(e) =>
                      e.target.checked
                        ? attach([name])
                        : update({
                            context: s.context.filter((f) => f !== name),
                          })
                    }
                  />
                  {name}
                </label>
              ))}
          </div>
          <button
            onClick={async () =>
              select(
                (
                  await Promise.all(
                    s.context.map(
                      async (file) => file + "\n" + (await call("read", file)),
                    ),
                  )
                )
                  .concat(
                    s.extras.map((e) => e.text),
                    s.prompt,
                  )
                  .join("\n"),
              )
            }
          >
            Preview attachments and prompt
          </button>
          {typeof item === "string" && (
            <>
              <p>
                {new TextEncoder().encode(item).length} bytes · model context{" "}
                {config.context} tokens
              </p>
              <pre>{item}</pre>
            </>
          )}
          {saveSettings}
        </>
      )}
      {s.panel === "Project Brain" && (
        <>
          {check("automatic", "Record verified agent file changes")}
          {check("memory", "Include relevant memory in AI context")}
          {saveSettings}
          <div className="row">
            <button onClick={() => call("rebuild").then(refresh)}>
              Index manifests
            </button>
            <button onClick={() => call("export")}>Export</button>
            <button
              onClick={async () => {
                if (confirm("Clear all project memories?")) {
                  for (const row of s.status.memory)
                    await call("delete", { kind: "memory", id: row.id });
                  refresh();
                }
              }}
            >
              Clear
            </button>
          </div>
          <select
            value={note.category}
            onChange={(e) => write({ ...note, category: e.target.value })}
          >
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <textarea
            placeholder="Add project instructions or a decision"
            value={note.text}
            onChange={(e) => write({ ...note, text: e.target.value })}
          />
          <button
            disabled={!note.text.trim()}
            onClick={async () => {
              await call("memory", note);
              write({ category: note.category, text: "" });
              refresh();
            }}
          >
            Save memory
          </button>
          {[...s.status.memory].sort(order).map((m) => (
            <article key={m.id}>
              <small>
                {m.category} · {m.source}
                {m.stale ? " · OUTDATED" : ""}
              </small>
              <p>{m.text}</p>
              <div className="row">
                {m.file ? (
                  <button onClick={() => edit(m.file)}>{m.file}</button>
                ) : (
                  <>
                    <button onClick={() => write(m)}>Edit</button>
                    <button onClick={() => pin(m, "memory")}>
                      {m.pin ? "Unpin" : "Pin"}
                    </button>
                  </>
                )}
                <button onClick={() => remove("memory", m.id)}>Delete</button>
              </div>
            </article>
          ))}
        </>
      )}
      {s.panel === "Time Machine" && (
        <>
          <p>
            Each checkpoint covers one saved file. Shell operations, database
            changes, deployments and external services require separate
            recovery.
          </p>
          <button
            disabled={!s.doc}
            onClick={() => call("checkpoint", s.doc.name).then(refresh)}
          >
            Checkpoint current file
          </button>
          {item && (
            <>
              <h3>{item.name} · Current → checkpoint</h3>
              {item.conflict && (
                <p className="warn">
                  This file changed since the checkpoint. Review all newer edits
                  before replacing it.
                </p>
              )}
              <Diff before={item.current} after={item.before} />
              <button
                disabled={
                  s.docs.some((d) => d.dirty && d.name === item.name) ||
                  item.current === item.before
                }
                onClick={async () => {
                  if (
                    !confirm(
                      "Restore " +
                        item.name +
                        " and checkpoint the current version?",
                    )
                  )
                    return;
                  await call("restore", item);
                  select(null);
                  await reloadChanged();
                }}
              >
                Restore reviewed file
              </button>
            </>
          )}
          {[...s.status.history].sort(order).map((row) => (
            <article key={row.id}>
              <small>
                {new Date(row.time).toLocaleString()} · {row.name}{" "}
                {row.pending ? "· Interrupted" : ""}
              </small>
              <p>{row.title}</p>
              <div className="row">
                <button
                  onClick={async () => select(await call("compare", row.id))}
                >
                  Compare
                </button>
                <button onClick={() => pin(row, "history")}>
                  {row.pin ? "Unpin" : "Pin"}
                </button>
                <button
                  onClick={() =>
                    update({
                      input: {
                        title: "Rename checkpoint",
                        value: row.title,
                        accept: (title) =>
                          call("history", { ...row, title }).then(refresh),
                      },
                    })
                  }
                >
                  Rename
                </button>
                <button onClick={() => remove("history", row.id)}>
                  Delete
                </button>
              </div>
            </article>
          ))}
        </>
      )}
      {s.panel === "Diagnostics" && (
        <>
          <p>AI-assisted analysis of editor diagnostics and preview errors</p>
          {!s.diagnostics.length && <p>No diagnostics received.</p>}
          {s.diagnostics.map((d, i) => (
            <article key={i}>
              <small>
                {d.file || d.source} {d.startLineNumber}
              </small>
              <p>{d.message}</p>
              <div className="row">
                {[
                  "Explain error",
                  "Find root cause",
                  "Suggest fix",
                  "Fix with AI",
                  "Fix and verify",
                ].map((a) => (
                  <button key={a} onClick={() => addDiagnostic(d, a)}>
                    {a}
                  </button>
                ))}
              </div>
            </article>
          ))}
        </>
      )}
      {s.panel === "Live Preview" && (
        <>
          <input value={url} onChange={(e) => address(e.target.value)} />
          <div className="row">
            <select value={size} onChange={(e) => resize(e.target.value)}>
              {["1440x900", "1280x800", "768x1024", "390x844"].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            {["open", "resize", "back", "forward", "refresh", "capture"].map(
              (a) => (
                <button key={a} onClick={() => preview(a)}>
                  {a}
                </button>
              ),
            )}
          </div>
          <label>
            Zoom
            <input
              type="range"
              min=".5"
              max="2"
              step=".1"
              value={zoom}
              onChange={(e) => scale(+e.target.value)}
            />
            <button onClick={() => preview("zoom")}>Apply</button>
          </label>
          <button onClick={() => preview("inspect")}>
            Select element in preview
          </button>
          {item && <img src={item} alt="Captured preview" />}
          {s.doc?.name.endsWith(".html") && (
            <>
              <h3>Static HTML · scripts disabled</h3>
              <iframe sandbox="" srcDoc={s.doc.content} />
            </>
          )}
        </>
      )}
      {s.panel === "AI Team" && (
        <>
          <p>
            Each task works on a private set of proposed text changes. Review
            the diff before merging each file. Shell access is disabled.
          </p>
          <input
            list="roles"
            value={team.name}
            onChange={(e) => assign({ ...team, name: e.target.value })}
          />
          <datalist id="roles">
            {[
              "Lead",
              "Frontend",
              "Backend",
              "Database",
              "Testing",
              "Review",
              "Documentation",
            ].map((role) => (
              <option key={role}>{role}</option>
            ))}
          </datalist>
          {["directory", "model", "instructions", "text"].map((k) => (
            <label key={k}>
              {k === "text" ? "Task" : k}
              <input
                value={team[k]}
                onChange={(e) => assign({ ...team, [k]: e.target.value })}
              />
            </label>
          ))}
          <label>
            <input
              type="checkbox"
              checked={!!team.readOnly}
              onChange={(e) => assign({ ...team, readOnly: e.target.checked })}
            />
            Read only
          </label>
          <button
            disabled={!team.text.trim()}
            onClick={() => {
              const task = { ...team, files: [...s.context] };
              s.tasks.push(task);
              run("Agent", task.text, task);
              assign({ ...team, text: "" });
              render();
            }}
          >
            Assign task
          </button>
          {s.tasks.map((task) => (
            <article key={task.run}>
              <h3>{task.name}</h3>
              <p>{task.text}</p>
              {s.runs[task.run] ? (
                <Controls entry={s.runs[task.run]} />
              ) : (
                <>
                  <p>{task.error || task.answer}</p>
                  <ActivityList id={task.run} />
                </>
              )}
              {task.drafts?.map((d) => (
                <button
                  key={d.path}
                  disabled={d.merged}
                  onClick={() => select(d)}
                >
                  Review {d.path}
                </button>
              ))}
            </article>
          ))}
          {item && (
            <>
              <h3>{item.path}</h3>
              <Diff before={item.before} after={item.content} />
              <button
                disabled={
                  s.config.preset === "Read only" ||
                  s.docs.some((d) => d.dirty && d.name === item.path)
                }
                onClick={async () => {
                  await call("merge", item.token);
                  item.merged = true;
                  select(null);
                  reloadChanged();
                }}
              >
                Merge reviewed file
              </button>
            </>
          )}
        </>
      )}
    </Panel>
  );
}
