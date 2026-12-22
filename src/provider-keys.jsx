import React, { useEffect, useRef, useState } from "react";

export const cloudProviders = ["OpenAI", "OpenRouter", "NVIDIA", "Gemini"];

const cleanError = (err) =>
  (err?.message || String(err)).replace(
    /^Error invoking remote method .+?: Error: /,
    "",
  );

export function ProviderKey({ provider, onChange, model, onSelect, blocked = false }) {
  const input = useRef(null);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [refresh, reload] = useState(0);
  const available = status?.saved || status?.environment;

  useEffect(() => {
    setModels([]);
    setLoading(false);
    if (!available || blocked || editing) return;
    let active = true;
    setLoading(true);
    setError("");
    window.vcode.call("models", provider).then(
      (rows) => {
        if (!active) return;
        const ids = [...new Set(rows.map(row => row.id))].sort();
        setModels(ids);
        setMessage(ids.length ? "Choose a model below." : "No models returned.");
      },
      (err) => {
        if (active) setError(cleanError(err));
      },
    ).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [provider, status, blocked, editing, refresh, available]);

  useEffect(() => {
    let active = true;
    window.vcode.call("keyStatus", { provider }).then(
      (result) => {
        if (active) setStatus(result);
      },
      (err) => {
        if (active) setError(cleanError(err));
      },
    );
    return () => {
      active = false;
    };
  }, [provider]);

  async function change(remove) {
    if (
      remove &&
      !confirm(
        "Remove the saved " + provider + " key from Vcode on this device?",
      )
    )
      return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = remove
        ? await window.vcode.call("removeKey", { provider })
        : await window.vcode.call("saveKey", {
            provider,
            key: input.current.value,
          });
      if (input.current) input.current.value = "";
      setStatus(result);
      setEditing(false);
      setMessage(remove ? "Saved key removed." : "Key saved on this device.");
      onChange?.(provider);
    } catch (err) {
      setError(cleanError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="provider-key">
      <label htmlFor="provider-api-key">
        <strong>{provider} API key</strong>
        <i />
        <small>
          {!status
            ? "Loading…"
            : status.saved
              ? "Saved"
              : status.environment
                ? "From environment"
                : "No key saved"}
        </small>
      </label>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          change(false);
        }}
      >
        <input
          id="provider-api-key"
          type="password"
          autoComplete="off"
          ref={input}
          required
          maxLength={4096}
          disabled={busy || !status}
          placeholder={
            status?.saved ? "Paste a replacement key" : "Paste your API key"
          }
          onInput={() => {
            setEditing(Boolean(input.current.value.trim()));
            setMessage("");
            setError("");
          }}
          onPaste={(event) => {
            const value = event.clipboardData.getData("text").trim();
            if (!value || input.current.value && input.current.selectionEnd - input.current.selectionStart !== input.current.value.length) return;
            event.preventDefault();
            input.current.value = value;
            setEditing(true);
            change(false);
          }}
        />
        <button className="primary" disabled={busy || !status}>
          {busy ? "Updating…" : status?.saved ? "Replace key" : "Save key"}
        </button>
      </form>
      <div className="row">
        <small role="status">{loading ? "Loading models…" : message}</small>
        <i />
        {status?.saved && (
          <button disabled={busy} onClick={() => change(true)}>
            Remove key
          </button>
        )}
      </div>
      {!blocked && available && !editing && !busy && !loading && (
        <div className="row">
          {models.length > 0 && (
            <select aria-label="Provider model" style={{flex:1,minWidth:0}}
              value={models.includes(model) ? model : ""}
              onChange={async (event) => {
                setBusy(true);
                setError("");
                try {
                  await onSelect(event.target.value);
                } catch (err) {
                  setError(err.message);
                } finally { setBusy(false); }
              }}>
              <option value="" disabled>Select a model…</option>
              {models.map(id => <option key={id} value={id}>{id.slice(provider.length + 1)}</option>)}
            </select>
          )}
          <button type="button" onClick={() => reload(refresh + 1)}>
            Refresh models
          </button>
        </div>
      )}
      {error && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
      {status?.environment && status.saved && (
        <p>Removing the saved key restores the environment key.</p>
      )}
      <small>
        Pasting saves the key encrypted on this device for all workspaces.
        {!blocked && " Vcode loads the provider’s model list automatically."}
      </small>
    </section>
  );
}

export function KeySettings({ initialProvider, onChange, model, onSelect }) {
  const [provider, choose] = useState(
    cloudProviders.includes(initialProvider)
      ? initialProvider
      : cloudProviders[0],
  );
  return (
    <>
      <label>
        Cloud provider
        <select
          value={provider}
          onChange={(event) => { choose(event.target.value); onChange(event.target.value); }}
        >
          {cloudProviders.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <ProviderKey key={provider} provider={provider} onChange={onChange} model={model} onSelect={onSelect} />
    </>
  );
}
