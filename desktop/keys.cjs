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
    (process.platform !== "linux" || crypto.getSelectedStorageBackend?.() !== "basic_text")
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
module.exports = { setup, status, get, put };
