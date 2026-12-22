import React, { useEffect, useState } from "react";

export function Extensions() {
  const [installed, setInstalled] = useState([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  async function run(action, id) {
    if (action === "remove" && !confirm("Remove " + id + " from Vcode?")) return;
    setError("");
    setBusy(true);
    try {
      const result = await window.vcode.call("extensions", { action, id });
      setInstalled(result);
      window.dispatchEvent(new CustomEvent("vcode-snippets", { detail: result }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => { run("list"); }, []);
  return (
    <>
      <h3>Snippet extensions</h3>
      <p>Choose a trusted local VS Code extension folder containing package.json.
        Vcode imports snippet data for all workspaces. Import again to update it.
        Extension scripts are never loaded.</p>
      <button className="primary" disabled={busy} onClick={() => run("import")}>
        Import from folder
      </button>
      {error && <p role="alert" className="warn">{error}</p>}
      <p>Type a prefix in an editor and press Ctrl+Space to see suggestions. Use Tab to move between placeholders.</p>
      {installed.length > 0 && <label>Filter extensions
        <input value={query} onChange={event => setQuery(event.target.value)} />
      </label>}
      {!busy && !installed.length && <small>No snippet extensions installed.</small>}
      {installed.filter(item => item.id.toLowerCase().includes(query.trim().toLowerCase())).map(item => (
        <section key={item.id} className="provider-key">
          <h4 style={{overflowWrap:"anywhere"}}>{item.id}</h4>
          <div className="row">
            <small>{item.enabled ? "Enabled" : "Disabled"} · {item.snippets.length} snippets</small>
            <i />
            <button disabled={busy} onClick={() => run("toggle", item.id)}>
              {item.enabled ? "Disable" : "Enable"}
            </button>
            <button disabled={busy} onClick={() => run("remove", item.id)}>Remove</button>
          </div>
          <details>
            <summary>Prefixes</summary>
            <div style={{maxHeight:180, overflow:"auto"}}>
              {item.snippets.map((snippet, i) => <p key={i}>
                <code>{snippet.prefixes.join(", ")}</code> · {snippet.name} · {snippet.languages.join(", ") || "All languages"}
              </p>)}
            </div>
          </details>
        </section>
      ))}
    </>
  );
}
