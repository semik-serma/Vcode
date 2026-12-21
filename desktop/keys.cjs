const { DatabaseSync } = require("node:sqlite");
const { clouds } = require("./provider.cjs");

class ProviderKeys {
  constructor(file, encryption) {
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

  status(provider) {
    this.assertProvider(provider);
    const saved = this.db
      .prepare("SELECT 1 FROM provider_keys WHERE provider=?")
      .get(provider);
    return {
      saved: Boolean(saved),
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
    this.db.prepare("DELETE FROM provider_keys WHERE provider=?").run(provider);
    return this.status(provider);
  }

  read(provider) {
    this.assertProvider(provider);
    const row = this.db
      .prepare("SELECT encrypted FROM provider_keys WHERE provider=?")
      .get(provider);
    if (!row) return;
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

module.exports = { ProviderKeys };
