import React, { useState, useEffect, useRef } from "react";
import {
  ChevronRight,
  Search,
  GitBranch,
  Command,
  FolderOpen,
  Files,
  FilePlus2,
  PanelRight,
  PanelLeft,
  PanelBottom,
  Maximize2,
  Minus,
  Square,
  X,
  KeyRound,
  RefreshCw,
} from "lucide-react";
const { call } = window.vcode;

export function ResizeBar({
  axis = "x",
  size,
  change,
  min,
  max,
  invert = false,
  reset,
}) {
  const drag = useRef(null);
  const clamp = (value) => Math.max(min, Math.min(max, value));
  function start(event) {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      start: axis === "x" ? event.clientX : event.clientY,
      size,
    };
  }
  function move(event) {
    if (!drag.current) return;
    const coordinate = axis === "x" ? event.clientX : event.clientY;
    change(
      clamp(
        drag.current.size +
          (coordinate - drag.current.start) * (invert ? -1 : 1),
      ),
    );
  }
  return (
    <div
      className={"sash " + axis}
      role="separator"
      tabIndex={0}
      aria-orientation={axis === "x" ? "vertical" : "horizontal"}
      onDoubleClick={() => change(reset)}
      onPointerDown={start}
      onPointerMove={move}
      onLostPointerCapture={() => (drag.current = null)}
      onKeyDown={(e) => {
        if (e.key.startsWith("Arrow"))
          change(
            clamp(
              size +
                (["ArrowLeft", "ArrowUp"].includes(e.key) ? -12 : 12) *
                  (invert ? -1 : 1),
            ),
          );
      }}
    />
  );
}

export function Title({ name, commands, palette, keys, stop, active }) {
  const [menu, setMenu] = useState(false);
  const ref = useRef();
  useEffect(() => {
    if (!menu) return;
    const dismiss = (e) => {
      if (!ref.current?.contains(e.target)) setMenu(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [menu]);
  return (
    <header className="top">
      <img className="logo" src="./vcode.png" alt="" />
      <strong>Vcode</strong>
      <div ref={ref} className="menubar">
        {["File", "View", "Terminal"]
          .filter((group) => commands.some((c) => c.group === group))
          .map((group) => (
            <button
              key={group}
              onClick={() => setMenu(menu === group ? false : group)}
            >
              {group}
            </button>
          ))}
        {menu && (
          <div className="popup">
            {commands
              .filter((c) => c.group === menu)
              .map((c) => (
                <button
                  key={c.label}
                  onClick={() => {
                    setMenu(false);
                    c.run();
                  }}
                >
                  {c.label}
                  <i />
                  {c.shortcut}
                </button>
              ))}
          </div>
        )}
      </div>
      <i className="spacer" />
      <button className="commandSearch" onClick={palette} title="Search files or commands (Ctrl+P)">
        <Search size={13} />
        <span>{name || "Search commands"}</span>
        <kbd>Ctrl+P</kbd>
      </button>
      <i className="spacer" />
      <button onClick={keys} className="keys" title="API keys">
        <KeyRound size={13} />
        <span>API keys</span>
      </button>
      {active && (
        <button className="stop" onClick={stop}>
          Stop all
        </button>
      )}
      {name && (
        <div className="layoutGroup">
          {[PanelLeft, PanelBottom, PanelRight, Maximize2].map((Icon, i) => {
            const action = commands.find((c) => c.layout === i);
            if (!action) return null;
            return (
              <button
                className="layout"
                title={action.label}
                key={i}
                onClick={action.run}
              >
                <Icon size={15} />
              </button>
            );
          })}
        </div>
      )}
      <div className="windowButtons">
        {[Minus, Square, X].map((Icon, i) => {
          const action = ["minimize", "maximize", "close"][i];
          return (
            <button
              className={action}
              key={action}
              title={action}
              onClick={() => call("window", action)}
            >
              <Icon size={i === 1 ? 11 : 15} />
            </button>
          );
        })}
      </div>
    </header>
  );
}

export function Palette({ commands, files, edit, close, commandsOnly }) {
  const [query, set] = useState(commandsOnly ? ">" : "");
  const [index, highlight] = useState(0);
  const term = query.replace(/^>/, "").trim().toLowerCase();
  const items = [
    ...commands.map((c) => ({ ...c, icon: Command })),
    ...(!query.startsWith(">")
      ? files.map((name) => ({
          label: name,
          icon: Files,
          run: () => edit(name),
        }))
      : []),
  ]
    .filter((c) => c.label.toLowerCase().includes(term))
    .slice(0, 60);
  function pick(item) {
    if (!item) return;
    close();
    item.run();
  }
  useEffect(
    () =>
      document
        .querySelector(".palette .selected")
        ?.scrollIntoView({ block: "nearest" }),
    [index],
  );
  return (
    <div
      className="shade picker"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="palette">
        <input
          autoFocus
          value={query}
          placeholder="Find files or type > for commands"
          onChange={(e) => {
            set(e.target.value);
            highlight(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") close();
            if (e.key === "Enter") pick(items[index]);
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              highlight(
                Math.max(
                  0,
                  Math.min(
                    index + (e.key === "ArrowDown" ? 1 : -1),
                    items.length - 1,
                  ),
                ),
              );
            }
          }}
        />
        <div className="scroll">
          {items.map((item, i) => (
            <button
              key={i}
              className={index === i ? "selected" : ""}
              onClick={() => pick(item)}
            >
              <item.icon size={15} />
              {item.label}
              <i />
              {item.shortcut}
            </button>
          ))}
          {!items.length && <p>No matches</p>}
        </div>
      </div>
    </div>
  );
}

export function WorkspaceSide({ mode, edit, git, refresh }) {
  const [query, set] = useState("");
  const [namesOnly, names] = useState(false);
  const [matchCase, match] = useState(false);
  const [path, filter] = useState("");
  const ticket = useRef(0);
  const [results, list] = useState([]);
  const [message, notify] = useState("");
  async function search(e) {
    e.preventDefault();
    const id = ++ticket.current;
    notify("Searching…");
    try {
      const hits = await call("search", { text: query, namesOnly, matchCase, path });
      if (ticket.current !== id) return;
      list(hits);
      notify(
        hits.length + " matches" + (hits.length === 250 ? " (limit)" : ""),
      );
    } catch (error) {
      if (ticket.current === id) notify(error.message);
    }
  }
  if (mode === "Search")
    return (
      <aside>
        <header>SEARCH</header>
        <div className="filter">
          <select aria-label="Search in" value={namesOnly ? "files" : "text"}
            onChange={e => { names(e.target.value === "files"); list([]); notify(""); ticket.current++; }}>
            <option value="text">File contents</option>
            <option value="files">File names</option>
          </select>
          <button title="Match case" aria-pressed={matchCase} style={{color: matchCase ? "var(--accent)" : undefined}} onClick={() => match(!matchCase)}>Aa</button>
        </div>
        <form onSubmit={search}>
        <div className="filter">
          <input
            autoFocus
            placeholder={namesOnly ? "Search file names" : "Search project text"}
            value={query}
            onChange={(e) => set(e.target.value)}
            required
          />
          <button title="Search">
            <Search size={14} />
          </button>
        </div>
        <div className="filter">
          <input placeholder="Filter path or extension" value={path} onChange={e => filter(e.target.value)} maxLength={200} />
        </div>
        </form>
        <small className="caption">{message}</small>
        <div className="scroll">
          {results.map((hit, i) => (
            <button
              className="hit"
              key={i}
              onClick={() => edit(hit.name, hit.line)}
            >
              <small>
                {hit.name}{hit.line ? ":" + hit.line : ""}
              </small>
              {hit.text}
            </button>
          ))}
        </div>
      </aside>
    );
  return (
    <aside>
      <header>
        SOURCE CONTROL
        <i />
        <button title="Refresh Git status" onClick={refresh}>
          <RefreshCw size={14} />
        </button>
      </header>
      <div className="dir">
        <GitBranch size={14} /> {git?.branch || git?.error || "Checking Git…"}
      </div>
      <div className="scroll">
        {git?.branch && !git.changes.length && (
          <p className="caption">No visible changes</p>
        )}
        {git?.changes.map((c) => (
          <button
            className="file"
            key={c.name}
            title={c.name}
            disabled={c.code.includes("D")}
            onClick={() => edit(c.name)}
          >
            <span>{c.name}</span>
            <i />
            <small>{c.code}</small>
          </button>
        ))}
      </div>
    </aside>
  );
}

export function Welcome({ name, open, find, newFile, chat, keys }) {
  const actions = name
    ? [
        [Files, "Go to file", find, "Ctrl P"],
        [FilePlus2, "New file", newFile, "Ctrl N"],
        [Command, "Ask Vcode", chat, "Ctrl L"],
        [FolderOpen, "Switch folder", open, "Ctrl O"],
      ]
    : [
        [FolderOpen, "Open project folder", open, "Ctrl O"],
        [KeyRound, "Set up API keys", keys, ""],
        [Command, "Command palette", find, "Ctrl P"],
      ];
  return (
    <div className="welcome">
      <div className="welcomeHeader">
        <img className="logo" src="./vcode.png" alt="" />
        <div>
          <h1>{name || "Vcode"}</h1>
          <p>{name ? "Workspace ready · Bring your own API key" : "Editing evolved · Bring your own API key"}</p>
        </div>
      </div>
      <div className="welcomeBody">
        <small className="welcomeSection">Start</small>
        <div className="actions">
          {actions.map(([Icon, label, run, key]) => (
            <button key={label} onClick={run}>
              <Icon size={16} />
              <span>{label}</span>
              <i />
              {key ? <kbd>{key}</kbd> : <ChevronRight size={14} />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
