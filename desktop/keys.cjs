const fs = require("node:fs"),
  path = require("node:path");
const variables = {
  OpenAI: "OPENAI_API_KEY",
  OpenRouter: "OPENROUTER_API_KEY",
  Gemini: "GEMINI_API_KEY",
  NVIDIA: "NVIDIA_API_KEY",
};
let dir, crypto;
function setup(folder, storage) {
  dir = folder;
  crypto = storage;
}
function filename(provider) {
  if (!Object.hasOwn(variables, provider)) throw Error("Unknown provider");
  return dir && path.join(dir, provider + ".key");
}
function status(provider) {
  const file = filename(provider);
  return file && fs.existsSync(file)
    ? "Saved"
    : process.env[variables[provider]]?.trim()
      ? "Environment"
      : "Missing";
}
function available() {
  return (
    crypto?.isEncryptionAvailable() &&
    (process.platform !== "linux" ||
      crypto.getSelectedStorageBackend?.() !== "basic_text")
  );
}
function put(provider, key) {
  const file = filename(provider);
  if (!file) throw Error("Storage unavailable");
  if (key === null) {
    fs.rmSync(file, { force: true });
    return status(provider);
  }
  if (typeof key !== "string" || !/^\S+$/.test(key.trim()) || key.length > 4096)
    throw Error("Paste the API key only, without spaces or a Bearer prefix.");
  if (!available())
    throw Error(
      "OS encryption unavailable. Use an environment variable instead.",
    );
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const temp = file + ".tmp";
  try {
    fs.writeFileSync(temp, crypto.encryptString(key.trim()), {
      flag: "wx",
      mode: 0o600,
    });
    fs.renameSync(temp, file);
  } finally {
    fs.rmSync(temp, { force: true });
  }
  return status(provider);
}
function get(provider) {
  if (status(provider) === "Saved") {
    try {
      if (available())
        return crypto.decryptString(fs.readFileSync(filename(provider)));
    } catch {}
    throw Error("Cannot unlock the saved key. Re-enter it in AI providers.");
  }
  return process.env[variables[provider]]?.trim();
}

const { DatabaseSync } = require("node:sqlite");
const { clouds } = require("./provider.cjs");

class ProviderKeys {
  constructor(file, encryption, legacyDir) {
    this.legacyDir = legacyDir;
    this.encryption = encryption;
    this.db = new DatabaseSync(file);
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS provider_keys (provider TEXT PRIMARY KEY, encrypted BLOB NOT NULL)",
    );
  }

  assertProvider(provider) {
    if (typeof provider !== "string" || !Object.hasOwn(clouds, provider))
      throw Error("Choose a supported cloud provider");
  }

  requireEncryption() {
    if (
      !this.encryption.isEncryptionAvailable() ||
      (process.platform === "linux" &&
        this.encryption.getSelectedStorageBackend() === "basic_text")
    )
      throw Error(
        "Unlock your system key store or use an environment variable",
      );
  }

  legacy(provider) {
    this.assertProvider(provider);
    return this.legacyDir && path.join(this.legacyDir, provider + ".key");
  }
  status(provider) {
    this.assertProvider(provider);
    const saved = this.db
      .prepare("SELECT 1 FROM provider_keys WHERE provider=?")
      .get(provider);
    return {
      saved: Boolean(
        saved || (this.legacyDir && fs.existsSync(this.legacy(provider))),
      ),
      environment: Boolean(process.env[clouds[provider][1]]),
    };
  }

  save(provider, value) {
    this.assertProvider(provider);
    const key = typeof value === "string" ? value.trim() : "";
    if (!/^[!-~]{1,4096}$/.test(key))
      throw Error("Enter an API key without spaces or line breaks");
    this.requireEncryption();
    const encrypted = this.encryption.encryptString(key);
    this.db
      .prepare("INSERT OR REPLACE INTO provider_keys VALUES (?, ?)")
      .run(provider, encrypted);
    return this.status(provider);
  }

  remove(provider) {
    this.assertProvider(provider);
    if (this.legacyDir) fs.rmSync(this.legacy(provider), { force: true });
    this.db.prepare("DELETE FROM provider_keys WHERE provider=?").run(provider);
    return this.status(provider);
  }

  read(provider) {
    this.assertProvider(provider);
    const row = this.db
      .prepare("SELECT encrypted FROM provider_keys WHERE provider=?")
      .get(provider);
    if (!row) {
      const file = this.legacy(provider);
      if (!file || !fs.existsSync(file)) return;
      this.requireEncryption();
      try {
        return this.encryption.decryptString(fs.readFileSync(file));
      } catch {
        throw Error(
          "Cannot unlock the saved " +
            provider +
            " key. Replace it in API keys.",
        );
      }
    }
    this.requireEncryption();
    try {
      return this.encryption.decryptString(Buffer.from(row.encrypted));
    } catch {
      throw Error(
        "Cannot unlock the saved " + provider + " key. Replace it in API keys.",
      );
    }
  }
}

module.exports = { ProviderKeys, setup, status, get, put };
