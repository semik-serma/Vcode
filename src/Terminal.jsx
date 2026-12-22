import React, { useEffect, useState, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { Eraser, Minus, Plus, X, RotateCw } from "lucide-react";

const send = (id, action, value) =>
  window.vcode.call("terminal", { id, action, value });
const shells = window.vcode.windows
  ? ["PowerShell", "Command Prompt"]
  : ["Bash"];
const session = (shell) => ({ id: crypto.randomUUID(), shell, epoch: 0 });
function Session({ tab, visible }) {
  const host = useRef();
  useEffect(() => {
    const { id, shell } = tab;
    const term = new Terminal({
      fontSize: 13,
      fontFamily: "Cascadia Mono, Consolas, monospace",
      cursorBlink: true,
      theme: {
        background: "#181818",
        foreground: "#CCCCCC",
        cursor: "#AEAFAD",
        selectionBackground: "#264F78",
        black: "#1F1F1F",
        red: "#CD3131",
        green: "#0DBC79",
        yellow: "#E5E510",
        blue: "#2472C8",
        magenta: "#BC3FBC",
        cyan: "#11A8CD",
        white: "#E5E5E5",
        brightBlack: "#666666",
        brightRed: "#F14C4C",
        brightGreen: "#23D18B",
        brightYellow: "#F5F543",
        brightBlue: "#3B8EEA",
        brightMagenta: "#D670D6",
        brightCyan: "#29B8DB",
        brightWhite: "#FFFFFF",
      },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(host.current);
    tab.term = term;
    const unsubscribe = window.vcode.onTerminal((event) => {
      if (event.id !== id) return;
      if (event.text !== undefined) term.write(event.text);
      else
        term.writeln(
          "\r\nShell exited (" + event.exitCode + "). Use Restart to reopen.",
        );
    });
    term.onData((text) => send(id, "input", text));
    term.onResize((size) => send(id, "resize", size));
    term.attachCustomKeyEventHandler((e) => {
      if (e.ctrlKey && e.shiftKey && e.code === "KeyC" && term.hasSelection()) {
        if (e.type === "keydown")
          navigator.clipboard.writeText(term.getSelection());
        return false;
      }
      return true;
    });
    const resize = () => {
      if (host.current?.clientWidth && host.current.clientHeight) fit.fit();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host.current);
    let live = true;
    send(id, "open", { shell, file: tab.file, login: tab.login })
      .then(() => {
        if (!live) return;
        resize();
        send(id, "resize", { cols: term.cols, rows: term.rows });
      })
      .catch((error) => {
        if (live) term.writeln("Shell failed: " + error.message);
      });
    return () => {
      live = false;
      unsubscribe();
      observer.disconnect();
      term.dispose();
      delete tab.term;
      send(id, "close");
    };
  }, [tab, tab.epoch]);
  useEffect(() => {
    if (visible) tab.term?.focus();
  }, [visible, tab, tab.epoch]);
  return <div className="shell" ref={host} hidden={!visible} />;
}
export function ConsolePanel({
  visible,
  hide,
  close,
  height,
  diagnostics,
  events,
  openDiagnostic,
  initial,
  debugRequest,
  copilotRequest,
}) {
  const [tabs, setTabs] = useState(() =>
    initial === "Terminal" && !debugRequest && !copilotRequest
      ? [session(shells[0])]
      : [],
  );
  const [active, select] = useState(tabs[0]);
  const [page, setPage] = useState(initial);
  const [shell, choose] = useState(shells[0]);
  const seen = useRef(new Set());
  useEffect(() => {
    for (const request of [debugRequest, copilotRequest]) {
      if (!request || seen.current.has(request.id)) continue;
      seen.current.add(request.id);
      if (tabs.length >= 8) {
        alert("Close a terminal before opening another.");
        continue;
      }
      const tab = {
        ...session(request.file ? "Node Debug" : "GitHub Copilot"),
        ...request,
      };
      setTabs((previous) => [...previous, tab]);
      select(tab);
      setPage("Terminal");
    }
  }, [debugRequest, copilotRequest]);
  function add() {
    const tab = session(shell);
    setTabs([...tabs, tab]);
    select(tab);
    setPage("Terminal");
  }
  function end(tab) {
    const rest = tabs.filter((item) => item !== tab);
    setTabs(rest);
    if (active === tab) select(rest.at(-1));
    if (!rest.length) close();
  }
  function switchPage(name) {
    if (name === "Terminal" && !tabs.length) add();
    else setPage(name);
  }
  return (
    <div className="dock" hidden={!visible} style={{ height }}>
      <header>
        {["Terminal", "Problems", "Output"].map((name) => (
          <button
            className={page === name ? "chosen" : ""}
            key={name}
            onClick={() => switchPage(name)}
          >
            {name}
            {name === "Problems" && diagnostics.length ? (
              <span className="badge">{diagnostics.length}</span>
            ) : null}
          </button>
        ))}
        <i />
        {page === "Terminal" && (
          <>
            <select
              aria-label="New terminal shell"
              value={shell}
              onChange={(e) => choose(e.target.value)}
            >
              {shells.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <button
              title="New terminal"
              onClick={add}
              disabled={tabs.length >= 8}
            >
              <Plus size={15} />
            </button>
            <button
              title="Clear terminal"
              onClick={() => active?.term?.clear()}
            >
              <Eraser size={14} />
            </button>
            <button
              title="Restart shell"
              onClick={() => {
                active.epoch++;
                setTabs([...tabs]);
              }}
            >
              <RotateCw size={14} />
            </button>
          </>
        )}
        <button title="Hide panel" onClick={hide}>
          <Minus size={15} />
        </button>
      </header>
      {page === "Terminal" && (
        <div className="sessions">
          {tabs.map((tab, i) => (
            <div key={tab.id} className={tab === active ? "chosen" : ""}>
              <button title={tab.file} onClick={() => select(tab)}>
                {tab.login ? "GitHub login" : tab.shell} {i + 1}
              </button>
              <button title="End terminal" onClick={() => end(tab)}>
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
      {page === "Terminal" && active?.file && (
        <div className="sessions">
          {[
            ["Continue", "cont"],
            ["Step over", "next"],
            ["Step in", "step"],
            ["Step out", "out"],
            ["Stack", "backtrace"],
            ["Breakpoints", "breakpoints"],
            ["Help", "help"],
          ].map(([label, command]) => (
            <button
              key={command}
              onClick={() => {
                send(active.id, "input", command + "\r");
                active.term?.focus();
              }}
            >
              {label}
            </button>
          ))}
          <form
            style={{ display: "flex" }}
            onSubmit={(event) => {
              event.preventDefault();
              const line = event.currentTarget.elements.line.value;
              if (/^[1-9]\d{0,7}$/.test(line))
                send(active.id, "input", "sb(" + line + ")\r");
              active.term?.focus();
            }}
          >
            <input
              aria-label="Breakpoint line"
              placeholder="Line"
              name="line"
              required
              pattern="[1-9][0-9]{0,7}"
              style={{ width: 60 }}
            />
            <button title="Set breakpoint in current script">
              Add breakpoint
            </button>
          </form>
          <button onClick={() => end(active)}>Stop</button>
        </div>
      )}
      {tabs.map((tab) => (
        <Session
          key={tab.id}
          tab={tab}
          visible={visible && page === "Terminal" && tab === active}
        />
      ))}
      {page === "Problems" && (
        <div className="scroll log">
          {!diagnostics.length && "No diagnostics received."}
          {diagnostics.map((item, i) => (
            <button key={i} onClick={() => openDiagnostic(item)}>
              {item.file || item.source} {item.startLineNumber} · {item.message}
            </button>
          ))}
        </div>
      )}
      {page === "Output" && (
        <div className="scroll log">
          {!events.length && "No agent activity yet."}
          {events.map((event, i) => (
            <pre key={i}>
              {event.state} {event.detail}
            </pre>
          ))}
        </div>
      )}
    </div>
  );
}
