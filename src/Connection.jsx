import React, { useEffect, useState, useRef } from "react";
const { call } = window.vcode;
const clean = (e) =>
  e.message.replace(/^Error invoking remote method .+?: Error: /, "");
export function Connection({ config, set, save, preferred }) {
  const [provider, choose] = useState(
    preferred || config.model?.split("/")[0] || "OpenAI",
  );
  const [status, statusSet] = useState(""),
    [message, notify] = useState(""),
    [loading, busy] = useState(false),
    [models, list] = useState([]);
  const key = useRef();
  const local = provider === "Local";
  const blocked = !local && config.localOnly;
  const prefix = provider + "/";
  const selected = config.model?.startsWith(prefix)
    ? config.model.slice(prefix.length)
    : "";
  useEffect(() => {
    let live = true;
    statusSet("");
    notify("");
    list([]);
    if (!local)
      call("keyStatus", provider)
        .then((v) => {
          if (live) statusSet(v);
        })
        .catch((e) => notify(clean(e)));
    return () => {
      live = false;
    };
  }, [provider]);
  function select(id) {
    id = id.trim();

    if (provider === "Gemini") id = id.replace(/^models\//, "");
    set({ ...config, model: id ? prefix + id : "" });
  }
  async function act(action) {
    busy(true);
    notify("");
    try {
      if (!local) {
        const typed = key.current.value.trim();
        if (action === "remove" || typed) {
          statusSet(
            await call("storeKey", {
              provider,
              key: action === "remove" ? null : typed,
            }),
          );
          key.current.value = "";
        } else if (status === "Missing")
          throw Error("Enter a " + provider + " API key first.");
        if (action === "remove") {
          list([]);
          notify("Saved key removed. Environment keys remain available.");
          return;
        }
      }
      if (action === "save") {
        if (!selected || /\s/.test(selected))
          throw Error("Enter a model ID or choose one from the list.");
        await save(true);
        return;
      }
      if ((await save(false)) === false) return;
      if (action === "test") {
        await call("run", {
          id: crypto.randomUUID(),
          mode: "Ask",
          text: "Reply with OK.",
          simple: true,
          probe: true,
        });
        notify("Chat response received from " + selected + ".");
        return;
      }
      const result = await call("models", provider);
      list(result);
      notify(
        result.length
          ? result.length + " models listed. Choose a chat model below."
          : "No models listed. Enter an ID manually.",
      );
    } catch (e) {
      notify(clean(e));
    } finally {
      busy(false);
    }
  }
  return (
    <section className="connect">
      <h2>AI providers</h2>
      <div className="providers">
        {["NVIDIA", "OpenRouter", "Gemini", "OpenAI", "Local"].map((p) => (
          <button
            key={p}
            disabled={loading}
            className={p === provider ? "chosen" : ""}
            onClick={() => choose(p)}
          >
            {p}
          </button>
        ))}
      </div>
      {local ? (
        <label>
          Server URL
          <input
            value={config.url}
            onChange={(e) => set({ ...config, url: e.target.value })}
          />
        </label>
      ) : (
        <>
          <label>
            {provider} API key <small>{status}</small>
            <input
              key={provider}
              ref={key}
              type="password"
              autoComplete="off"
              placeholder={
                status === "Saved"
                  ? "••••••••  Replace saved key"
                  : "Paste API key"
              }
            />
          </label>
          <small>
            Keys are encrypted on this device and shared across workspaces.{" "}
            {provider === "OpenAI" && "Use an OpenAI developer key."}
          </small>
          {status === "Saved" && (
            <button disabled={loading} onClick={() => act("remove")}>
              Remove saved key
            </button>
          )}
        </>
      )}
      <label>
        <input
          type="checkbox"
          checked={config.localOnly}
          onChange={(e) => set({ ...config, localOnly: e.target.checked })}
        />
        Local Only
      </label>
      {blocked && (
        <p className="hint">
          Turn off Local Only to allow requests to {provider}. This enables
          cloud access for this workspace.
        </p>
      )}
      <div className="row">
        <button disabled={loading || blocked} onClick={() => act("list")}>
          {loading
            ? "Working…"
            : local
              ? "List models"
              : "Save key & list models"}
        </button>
        <button
          disabled={loading || blocked || !selected}
          onClick={() => act("test")}
        >
          Save & test chat
        </button>
        <small>
          Testing sends a short prompt and may incur provider charges.
        </small>
      </div>
      {message && (
        <p role="status" className="hint">
          {message}
        </p>
      )}
      {models.length > 0 && (
        <label>
          Model
          <select
            value={selected ? prefix + selected : ""}
            onChange={(e) => select(e.target.value.slice(prefix.length))}
          >
            <option value="">Select a model…</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id.slice(prefix.length)}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Model ID
        <input
          autoComplete="off"
          value={selected}
          onChange={(e) => select(e.target.value)}
          placeholder={
            provider === "OpenRouter" || provider === "NVIDIA"
              ? "vendor/model-name"
              : "Type a model ID"
          }
        />
      </label>
      <div className="row">
        <button
          className="primary"
          disabled={!selected || blocked || loading}
          onClick={() => act("save")}
        >
          Use model
        </button>
        <small>{config.model || "Choose your default model"}</small>
      </div>
      {Object.values(config.models).some(Boolean) && (
        <div className="row">
          Workflow overrides take priority.
          <button onClick={() => set({ ...config, models: {} })}>
            Use default for every mode
          </button>
        </div>
      )}
    </section>
  );
}
