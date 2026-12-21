import React, { useEffect, useRef, useState } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { Minus, X, RotateCw } from "lucide-react";
const send = (action, value) =>
  window.vcode.call("terminal", { action, value });
export function ConsolePanel({ visible, hide, close }) {
  const host = useRef(),
    view = useRef(),
    [epoch, restart] = useState(0);
  useEffect(() => {
    const term = new Terminal({
      fontSize: 13,
      cursorBlink: true,
      fontFamily: "Consolas, monospace",
      theme: {
        background: "#10121b",
        foreground: "#dde3f8",
        cursor: "#66efd0",
      },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(host.current);
    view.current = term;
    const unsubscribe = window.vcode.onTerminal((event) => {
      if (event.text !== undefined) term.write(event.text);
      else
        term.writeln(
          "\r\nShell exited (" + event.exitCode + "). Use Restart to reopen.",
        );
    });
    term.onData((text) => send("input", text));
    term.onResize((size) => send("resize", size));
    const observer = new ResizeObserver(() => {
      if (host.current?.offsetWidth) fit.fit();
    });
    observer.observe(host.current);
    let live = true;
    send("open")
      .then(() => {
        if (live) {
          fit.fit();
          send("resize", { cols: term.cols, rows: term.rows });
          term.focus();
        }
      })
      .catch((e) => {
        if (live) term.writeln("Could not start terminal. " + e.message);
      });
    return () => {
      live = false;
      observer.disconnect();
      unsubscribe();
      term.dispose();
    };
  }, [epoch]);
  useEffect(() => {
    if (visible) view.current?.focus();
  }, [visible]);
  return (
    <div className="dock" hidden={!visible}>
      <header>
        TERMINAL
        <i />
        <button
          title="Restart shell"
          onClick={async () => {
            await send("close");
            restart(epoch + 1);
          }}
        >
          <RotateCw size={14} />
        </button>
        <button title="Hide terminal" onClick={hide}>
          <Minus size={14} />
        </button>
        <button
          title="End terminal"
          onClick={async () => {
            await send("close");
            close();
          }}
        >
          <X size={14} />
        </button>
      </header>
      <div className="shell" ref={host} />
    </div>
  );
}
