import React, { useEffect, useRef, useState } from "react";

export const cloudProviders = ["OpenAI", "OpenRouter", "NVIDIA", "Gemini"];

export function ProviderKey({ provider, onChange }) {
  const input = useRef(null);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    window.vcode.call("keyStatus", { provider }).then(
      (result) => {
        if (active) setStatus(result);
      },
      (err) => {
        if (active) setError(err.message);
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
      setMessage(remove ? "Saved key removed." : "Key saved on this device.");
      onChange?.(provider);
    } catch (err) {
      setError(err.message);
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
            setMessage("");
            setError("");
          }}
        />
        <button className="primary" disabled={busy || !status}>
          {busy ? "Updating…" : status?.saved ? "Replace key" : "Save key"}
        </button>
      </form>
      <div className="row">
        <small role="status">{message}</small>
        <i />
        {status?.saved && (
          <button disabled={busy} onClick={() => change(true)}>
            Remove key
          </button>
        )}
      </div>
      {error && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
      {status?.environment && status.saved && (
        <p>Removing the saved key restores the environment key.</p>
      )}
      <small>
        Vcode encrypts saved keys on this device and shares them across your
        workspaces.
      </small>
    </section>
  );
}

export function KeySettings({ initialProvider, onChange }) {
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
          onChange={(event) => choose(event.target.value)}
        >
          {cloudProviders.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <ProviderKey key={provider} provider={provider} onChange={onChange} />
    </>
  );
}
