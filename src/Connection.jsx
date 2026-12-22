import React, { useState } from "react";
import { ProviderKey } from "./provider-keys";
const { call } = window.vcode;
const clean = (e) =>
  e.message.replace(/^Error invoking remote method .+?: Error: /, "");
export function Connection({ config, set, save, preferred, copilot }) {
  const [provider, choose] = useState(
    preferred || (config.model?.startsWith("Copilot/") ? "OpenAI" : config.model?.split("/")[0]) || "OpenAI",
  );
  const [message, notify] = useState(""),
    [loading, busy] = useState(false),
    [models, list] = useState([]);

  const local = provider === "Local";
  const blocked = !local && config.localOnly;
  const prefix = provider + "/";
  const selected = config.model?.startsWith(prefix)
    ? config.model.slice(prefix.length)
    : "";
  function select(id) {
    id = id.trim();

    if (provider === "Gemini") id = id.replace(/^models\//, "");
    set({ ...config, model: id ? prefix + id : "" });
  }
  async function act(action) {
    busy(true);
    notify("");
    try {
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
      <button className={config.model?.startsWith("Copilot/") ? "primary" : ""} onClick={copilot}>
        GitHub Copilot · {config.model?.startsWith("Copilot/") ? config.model.slice(8) : "Sign in or choose models"}
      </button>
      <div className="providers">
        {["NVIDIA", "OpenRouter", "Gemini", "OpenAI", "Local"].map((p) => (
          <button
            key={p}
            disabled={loading}
            className={p === provider ? "chosen" : ""}
            onClick={() => { choose(p); list([]); notify(""); }}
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
        <ProviderKey key={provider} provider={provider} blocked={blocked}
          model={config.model}
          onSelect={async (model) => {
            const next = { ...config, model };
            if (await save(false, next) === false) return;
            set(next);
            notify("Default model saved.");
          }} />
      )}
      <label>
        <input
          type="checkbox"
          checked={config.localOnly}
          disabled={loading}
          onChange={async (e) => {
            const next = { ...config, localOnly: e.target.checked };
            busy(true);
            try {
              if (await save(false, next) !== false) set(next);
            } catch (err) { notify(clean(err)); }
            finally { busy(false); }
          }}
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
        {local && <button disabled={loading} onClick={() => act("list")}>
          {loading ? "Working…" : "List models"}
        </button>}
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
        Manual model ID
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
