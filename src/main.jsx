import React, { useState, useEffect, useRef } from "react";
import { Connection } from "./Connection";
import { ConsolePanel } from "./Terminal";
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
import { Editor, Diff } from "./editor";
import "./style.css";
import { Preview } from "./Preview";
const kind = (name) =>
  /\.pdf$/i.test(name)
    ? "pdf"
    : /\.(jpe?g|png|webp|gif|avif|bmp)$/i.test(name)
      ? "image"
      : null;
const projectName = () =>
  s.root?.split(/[\\/]/).filter(Boolean).pop() || s.root;
function Mark({ name }) {
  const type = kind(name) || name.split(".").pop().toLowerCase();
  const G =
    type === "image"
      ? Image
      : type === "json"
        ? Braces
        : ["txt", "md", "pdf"].includes(type)
          ? FileText
          : FileCode2;
  return (
    <G
      size={15}
      style={{
        color:
          {
            image: "#bd9aff",
            pdf: "#ff8c90",
            txt: "#aac7de",
            md: "#72bfff",
            js: "#f6cc76",
            json: "#fac979",
            css: "#99a7ff",
            jsx: "#6de3df",
          }[type] || "#78baff",
      }}
    />
  );
}
function Tree({ files, filter }) {
  const [fold, toggle] = useState(new Set());
  const tree = new Map();
  for (const name of files) {
    let at = tree;
    const path = name.split("/");
    path.forEach((part, i) => {
      if (!at.has(part)) at.set(part, i === path.length - 1 ? name : new Map());
      at = at.get(part);
    });
  }
  function rows(items, prefix = "", level = 0) {
    return [...items]
      .sort(
        (a, b) =>
          Number(b[1] instanceof Map) - Number(a[1] instanceof Map) ||
          a[0].localeCompare(b[0], undefined, { numeric: true }),
      )
      .map(([label, item]) => {
        const name = prefix + label,
          dir = item instanceof Map,
          expanded = dir && (!fold.has(name) || filter);
        return (
          <React.Fragment key={name}>
            <button
              title={name}
              style={{ paddingLeft: 10 + level * 14 }}
              className={"file " + (s.doc?.name === name ? "active" : "")}
              aria-expanded={dir ? !!expanded : undefined}
              onClick={() => {
                if (!dir) return edit(name);
                const next = new Set(fold);
                if (!next.delete(name)) next.add(name);
                toggle(next);
              }}
            >
              {dir ? (
                <>
                  <ChevronRight
                    size={12}
                    style={{ transform: expanded ? "rotate(90deg)" : "" }}
                  />
                  <Folder size={15} />
                </>
              ) : (
                <Mark name={name} />
              )}
              <span>{label}</span>
            </button>
            {expanded && rows(item, name + "/", level + 1)}
          </React.Fragment>
        );
      });
  }
  return files.length ? (
    rows(tree)
  ) : (
    <p style={{ padding: 14 }}>
      {filter ? "No matching files" : "No files yet"}
    </p>
  );
}
function findFile() {
  update({ hideFiles: false });
  requestAnimationFrame(() => document.querySelector(".filter input")?.focus());
}

const { call, listen } = window.vcode;
const root = createRoot(document.getElementById("root"));
const empty = () => ({
  files: [],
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
});
let s = empty();
const render = () => root.render(<App />);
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
  fail(e.reason);
});
async function refresh() {
  const current = s;
  const [status, files] = await Promise.all([call("status"), call("files")]);
  if (current === s) update({ status, files });
}
function show(panel) {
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
  s = { ...empty(), ...project };
  render();
  await refresh();
}
async function edit(name, line) {
  const current = s;
  let doc = s.docs.find((d) => d.name === name);
  if (!doc) {
    const type = kind(name);
    const data = await call(type ? "previewBytes" : "read", name);
    const before = type ? null : data;
    if (current !== s) return;
    doc = type
      ? { name, kind: type, bytes: data }
      : { name, before, content: before ?? "", dirty: before === null };
    s.docs.push(doc);
  }
  doc.line = line;
  update({ doc, panel: null });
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
  s.docs = s.docs.filter((d) => d !== doc);
  if (s.doc === doc) s.doc = s.docs.at(-1);
  render();
}
async function save(doc) {
  const { name, before, content } = doc;
  await call("save", { name, before, content });
  doc.before = content;
  doc.dirty = doc.content !== content;
  await refresh();
}
async function reloadChanged() {
  const current = s;
  for (const doc of [...current.docs]) {
    if (doc.dirty || doc.kind) continue;
    const before = await call("read", doc.name);
    if (doc.dirty || doc.before === before || current !== s) continue;
    if (before === null) closeDoc(doc);
    else {
      doc.before = before;
      doc.content = before;
      doc.editor?.setValue(before);
    }
  }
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
    run.state = event.state;
    if (run.mode !== "Complete") s.events.push(event);
  }
  render();
});
function attach(names) {
  names = names.filter((n) => !kind(n));
  update({ context: [...new Set([...s.context, ...names])] });
}
function extra(label, text) {
  if (text) update({ extras: [...s.extras, { label, text }] });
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
async function run(mode, text, team, token) {
  const current = s;
  const id = crypto.randomUUID();
  const completion = mode === "Complete";
  const target = team?.model || s.config.models[mode] || s.config.model;
  if (
    !target?.includes("/") ||
    !target.split("/").slice(1).join("") ||
    (s.config.localOnly && !target.startsWith("Local/"))
  ) {
    if (!completion) update({ panel: "Models & usage", error: "" });
    return;
  }
  const entry = { id, mode, text, team, state: "Starting" };
  s.runs[id] = entry;
  if (team) team.run = id;
  const history =
    completion || team || !s.includeHistory
      ? []
      : s.messages.slice(-8).map(({ role, content }) => ({ role, content }));
  const files = completion ? [] : team ? team.files : s.context;
  if (!completion && !team) {
    s.messages.push({ role: "user", content: text });
    update({ prompt: "", error: "", plan: mode === "Plan" ? null : s.plan });
  }
  const subscription = token?.onCancellationRequested(() =>
    call("control", { id, action: "stop" }),
  );
  try {
    const result = await call("run", {
      id,
      mode,
      text:
        completion || team
          ? text
          : [
              text,
              ...s.extras.map((item) => item.label + "\n" + item.text),
            ].join("\n"),
      history,
      files,
      team,
    });
    if (current !== s) return;
    if (completion) return result.answer;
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
    if (current !== s || token?.isCancellationRequested) return;
    if (team) team.error = error.message;
    else if (!completion) s.retry = { mode, text };
    fail(error);
  } finally {
    subscription?.dispose();
    if (current === s) {
      delete s.runs[id];
      render();
      if (mode === "Agent") await reloadChanged();
      else await refresh();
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
      <Glyph size={17} />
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
  const [filter, set] = useState("");
  return (
    <aside>
      <header>
        EXPLORER
        <i />
        <Icon
          icon={Plus}
          label="New file"
          onClick={() => {
            const name = promptPath();
            if (name) edit(name);
          }}
        />
        <Icon icon={RefreshCw} label="Refresh files" onClick={reloadChanged} />
      </header>
      <div className="filter">
        <Search size={14} />
        <input
          placeholder="Find a file"
          value={filter}
          onChange={(e) => set(e.target.value)}
        />
      </div>
      <div className="scroll">
        <div className="dir">
          {projectName()}
          <i />
          {s.files.length}
        </div>
        <Tree
          key={s.root}
          files={s.files.filter((file) =>
            file.toLowerCase().includes(filter.toLowerCase()),
          )}
          filter={filter}
        />
      </div>
    </aside>
  );
}
function promptPath() {
  update({ input: { title: "New file · relative path", accept: edit } });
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
  }, [s.messages.length, s.events.length, s.plan]);
  const mention = s.prompt.match(/@([^\s@]*)$/);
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
    <section className="chat">
      <header>
        <Layers size={16} /> ASSISTANT
        <i />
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
            <Sparkles className="spark" size={26} />
            <h2>What are we building?</h2>
            <p>
              {s.config.strict
                ? "Choose a task and attach the files you want to share."
                : "Automatic context can discover relevant project files."}
            </p>
            {[
              "Explain this file",
              "Plan a refactor",
              "Find potential bugs",
            ].map((label, i) => (
              <button
                key={label}
                onClick={() => {
                  if (s.doc && !s.doc.kind) attach([s.doc.name]);
                  else show("Context Manager");
                  update({ mode: ["Ask", "Plan", "Debug"][i], prompt: label });
                }}
              >
                {React.createElement([FileText, Layers, Bug][i], { size: 15 })}
                {label}
                <i />
                <ArrowUpRight size={14} />
              </button>
            ))}
          </div>
        )}
        {s.messages.map((m, i) => (
          <article key={i}>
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
          <Icon
            icon={Paperclip}
            label="Context Manager"
            onClick={() => show("Context Manager")}
          />
          <select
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
  update({ hasShell: true, shellVisible: !s.shellVisible });
}
function App() {
  useEffect(() => {
    const key = (e) => {
      if (
        s.root &&
        !s.panel &&
        !s.input &&
        !s.permissions.length &&
        (e.ctrlKey || e.metaKey) &&
        !e.shiftKey
      ) {
        const action = {
          "`": toggleTerminal,
          p: findFile,
          n: promptPath,
          b: () => update({ hideFiles: !s.hideFiles }),
          l: () => {
            update({ showChat: true });
            requestAnimationFrame(() =>
              document.querySelector(".composer textarea")?.focus(),
            );
          },
        }[e.key.toLowerCase()];
        if (action) {
          e.preventDefault();
          action();
        }
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  const doc = s.doc;
  const usage = s.status.usage;
  const total = usage.reduce((sum, r) => sum + (r.total || 0), 0);
  return (
    <main>
      <header className="top">
        <img className="logo" src="./vcode.png" alt="" />
        <strong>Vcode</strong>
        <small className="edition">MIDNIGHT</small>
        <button onClick={open}>
          <FolderOpen size={15} />
          Open folder
        </button>
        <i />
        {s.root && (
          <button className="path" onClick={findFile} title={s.root}>
            <Search size={14} />
            {projectName()}
            <i />
            <kbd>Ctrl P</kbd>
          </button>
        )}
        <i />
        {s.root && (
          <>
            <button
              className="providerBtn"
              onClick={() => show("Models & usage")}
            >
              <KeyRound size={15} />
              AI providers
            </button>
            <button
              title="Toggle terminal (Ctrl + backtick)"
              onClick={toggleTerminal}
            >
              <TerminalSquare size={16} />
              Terminal
            </button>
            <button onClick={() => call("stop")} className="stop">
              <Square size={12} />
              Stop all agents
            </button>
            <Icon
              icon={PanelRight}
              label="Toggle assistant"
              onClick={() => update({ showChat: !s.showChat })}
            />
          </>
        )}
      </header>
      <div className="work">
        {s.root && (
          <>
            <nav>
              {[
                [Files, "Explorer"],
                [Layers, "Context Manager"],
                [Brain, "Project Brain"],
                [History, "Time Machine"],
                [Bug, "Diagnostics"],
                [Monitor, "Live Preview"],
                [Users, "AI Team"],
                [ShieldCheck, "Permissions"],
                [Settings2, "Models & usage"],
              ].map(([icon, title]) => (
                <Icon
                  key={title}
                  icon={icon}
                  label={title}
                  active={
                    s.panel === title || (title === "Explorer" && !s.hideFiles)
                  }
                  onClick={() =>
                    title === "Explorer"
                      ? update({ hideFiles: !s.hideFiles })
                      : show(title)
                  }
                />
              ))}
            </nav>
            {!s.hideFiles && <Explorer />}
          </>
        )}
        <section className="center">
          {doc ? (
            <>
              <header className="tabs">
                {s.docs.map((d) => (
                  <div key={d.name} className={doc === d ? "active" : ""}>
                    <button onClick={() => update({ doc: d })}>
                      <Mark name={d.name} />
                      {d.name.split("/").pop()}
                      {d.dirty ? " •" : ""}
                    </button>
                    <Icon
                      icon={X}
                      label="Close file"
                      onClick={() => closeDoc(d)}
                    />
                  </div>
                ))}
              </header>
              <header className="crumb">
                {doc.name}
                <i />
                {doc.kind ? (
                  <small>Read only</small>
                ) : (
                  <>
                    <button onClick={() => attach([doc.name])}>
                      + Context
                    </button>
                    <Icon
                      icon={Save}
                      label="Save file"
                      onClick={() => save(doc)}
                    />
                  </>
                )}
              </header>
              {doc.kind ? (
                <Preview key={doc.name} doc={doc} />
              ) : (
                <Editor
                  doc={doc}
                  config={s.config}
                  onChange={(content) => {
                    doc.content = content;
                    doc.dirty = content !== doc.before;
                    render();
                  }}
                  save={() => save(doc)}
                  diagnostics={(items) =>
                    update({
                      diagnostics: [
                        ...s.diagnostics.filter((d) => d.file !== doc.name),
                        ...items.map((d) => ({ ...d, file: doc.name })),
                      ],
                    })
                  }
                  complete={(text, token) => run("Complete", text, null, token)}
                />
              )}
            </>
          ) : (
            <div className="welcome">
              <img className="logo" src="./vcode.png" alt="" />
              <h1>{s.root ? projectName() : "Vcode"}</h1>
              <p>
                {s.root
                  ? "Choose where to start."
                  : "Open a folder to start your workspace."}
              </p>
              {!s.root ? (
                <button className="primary" onClick={open}>
                  <FolderOpen size={17} />
                  Open folder
                </button>
              ) : (
                <div className="actions">
                  {[
                    [Search, "Find a file", findFile, "Ctrl P"],
                    [FilePlus2, "New file", promptPath, "Ctrl N"],
                    [
                      Sparkles,
                      "Ask Vcode",
                      () => {
                        update({ showChat: true });
                        requestAnimationFrame(() =>
                          document.querySelector(".composer textarea")?.focus(),
                        );
                      },
                      "Ctrl L",
                    ],
                    [FolderOpen, "Switch folder", open, ""],
                  ].map(([G, title, action, key]) => (
                    <button key={title} onClick={action}>
                      <G size={17} />
                      {title}
                      <i />
                      {key ? <kbd>{key}</kbd> : <ArrowUpRight size={15} />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {s.hasShell && (
            <ConsolePanel
              visible={s.shellVisible}
              hide={toggleTerminal}
              close={() => update({ hasShell: false, shellVisible: false })}
            />
          )}
        </section>
        {s.root && s.showChat && <Chat />}
      </div>
      <footer className="bar">
        {s.root ? (
          <>
            <button onClick={() => show("Permissions")}>
              {s.config.preset}
            </button>
            <button onClick={() => show("Diagnostics")}>
              {s.diagnostics.length} diagnostics
            </button>
            <i />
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
      </footer>
      {s.panel && <Tools key={s.panel} />}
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
window.smokeTest = async () => {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  await open();
  await edit("README.md");
  await wait(1200);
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
  async function apply(close = true) {
    const saved = await call("config", config);
    update({ config: saved, panel: close ? null : s.panel });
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
      {s.panel === "Models & usage" && (
        <>
          <Connection config={config} set={set} save={apply} />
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
