# Vcode

Vcode is a desktop code editor built around Monaco and Electron. Its goal is to connect read-only project exploration, planning, supervised editing, verification and recovery in one workspace.

See the [development checklist](DEVELOPMENT-CHECKLIST.md) for implementation status and verification scope.

## Run the desktop app

Use Node.js 24 and npm. From this folder run

```sh
npm ci
npm start
```

Open a project folder and select a file. Use **Ctrl+S** to save. The editor works offline. The AI features require a running OpenAI-compatible model server or a configured cloud account.

1. Open **Models & usage** from the left toolbar. Vcode starts in Local Only mode. Set the server URL to `http://127.0.0.1:11434/v1` for Ollama or `http://127.0.0.1:1234/v1` for LM Studio.
2. Choose **Save & discover models**, select an installed model, and save settings. A manual identifier uses the form `Local/model-id`. The Agent and Plan workflows require a model that follows JSON instructions.
3. Select **+ Context** on an open file to attach its saved contents. Use **@selection** to attach selected editor text. Review the outgoing request when prompted. Strict mode permits agent file operations only on the selected paths. Use **Add new path** for a file that does not exist yet.
4. Ask a question or request a plan. Review and edit the tasks before approving them. Start implementation to transfer approved tasks to the agent. Use **Time Machine** for file comparisons and recovery.

For cloud models, click **API keys** in the top bar, choose OpenAI, OpenRouter, NVIDIA or Gemini, paste the key and click **Save key**. Open a folder, go to **Models & usage**, turn off **Local Only**, choose the provider and click **Save & discover models**. Select a model and save settings.

Vcode uses Electron safeStorage to encrypt keys in a separate database under the app's user data directory. Keys are shared across workspaces on this device. Use **API keys** to replace or remove a saved key. The app falls back to `OPENAI_API_KEY`, `OPENROUTER_API_KEY`, `NVIDIA_API_KEY` or `GEMINI_API_KEY` when there is no saved key for that provider.

## Scope and storage

- Settings, checkpoints, project notes, audit events and usage are stored in the app's local SQLite database, keyed by workspace path. Checkpoints contain original text in plaintext. Save changes before switching folders. Conversations and staged proposals are held in memory.
- The workspace indexes up to 10,000 paths and handles UTF-8 text files up to 1 MiB. It skips links, certain sensitive paths, and entries excluded by the project's `.vcodeignore`. Sync clients can temporarily create hard links, making files unavailable until syncing finishes. A linked ignore file blocks indexing.
- Review each command before granting access. Approved shell commands execute with your OS account's access. They can affect other files, databases and external services. Time Machine covers direct editor and agent text writes. Strict context disables commands.
- Local cost estimates use manually supplied per-model USD rates. Missing provider usage is recorded as unavailable. Request limits use conservative byte counts for preflight checks.

## Verify

Run `npm test` for the backend tests. Run `npm run build` and then `npm run smoke` to load a temporary workspace, open the README in Monaco and mount the desktop panels in a hidden window.
