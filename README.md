# Vcode Midnight

On Windows extract the whole ZIP into a new folder and double-click Start-Vcode.cmd. Keep your existing Vcode folder as a backup. The first launch installs dependencies and builds the interface. Open your actual project folder inside the new window.

Use Terminal in the toolbar or Ctrl + backtick. The minus icon hides the shell, X ends it. Opening another workspace closes it. This manual shell runs under your user account independently of the AI controls.

Vcode is a desktop code editor built around Monaco and Electron. Its goal is to connect read-only project exploration, planning, supervised editing, verification and recovery in one workspace.

This edition includes a manual terminal, provider key storage, model selection and document previews.

## Run the desktop app

Use Node.js 24 and npm. From this folder run

```sh
npm ci
npm start
```

Open a project folder and select a file. Use **Ctrl+S** to save. The editor works offline. The AI features require a running OpenAI-compatible model server or a configured cloud account.

1. Open **AI providers** after opening your project. Choose NVIDIA, OpenRouter, Gemini or OpenAI. Paste a developer API key into the password field. If you want to send requests to cloud services, uncheck **Local Only**. Select **Save key & list models**. The list only shows catalog availability. Choose a chat-capable model and click **Use model**. If discovery fails, enter the exact model ID manually, including vendor/ when required. Vcode adds the provider prefix. For local servers, choose Local, enter a loopback /v1 URL and select List models.
2. Start with Ask and send a short question. Review prompts before authorizing data sharing. Selecting a provider does not erase existing per-mode overrides. Clear them with **Use default for every mode** if you want to switch all tasks. Plan and Agent require JSON instruction following.
3. Select **+ Context** on an open file to attach its saved contents. Use **@selection** to attach selected editor text. Review the outgoing request when prompted. Strict mode permits agent file operations only on the selected paths. Use **Add new path** for a file that does not exist yet.
4. Ask a question or request a plan. Review and edit the tasks before approving them. Start implementation to transfer approved tasks to the agent. Use **Time Machine** for file comparisons and recovery.

Saved keys use Electron safeStorage and apply across workspaces. Remove a saved key from the same provider screen. Environment variables are optional fallbacks. Supported identifiers start with `OpenAI/`, `OpenRouter/`, `NVIDIA/` or `Gemini/`. Their respective variables are `OPENAI_API_KEY`, `OPENROUTER_API_KEY`, `NVIDIA_API_KEY` and `GEMINI_API_KEY`. Provider compatibility varies. Model requests use the chat completions API.

## Scope and storage

- Settings, checkpoints, project notes, audit events and usage are stored in the app's local SQLite database, keyed by workspace path. Checkpoints contain original text in plaintext. Save changes before switching folders. Conversations and staged proposals are held in memory.
- The workspace indexes up to 10,000 paths and handles UTF-8 text and BOM-marked UTF-16 TXT files up to 1 MiB. PDF and common image previews are read-only up to 32 MiB. It skips links, certain sensitive paths, and entries excluded by the project's `.vcodeignore`. Sync clients can temporarily create hard links, making files unavailable until syncing finishes. A linked ignore file blocks indexing.
- Review each command before granting access. Approved shell commands execute with your OS account's access. They can affect other files, databases and external services. Time Machine covers direct editor and agent text writes. Strict context disables commands.
- Local cost estimates use manually supplied per-model USD rates. Missing provider usage is recorded as unavailable. Request limits use conservative byte counts for preflight checks.

## Verify

Run `npm test` for the backend tests. Run `npm run build` and then `npm run smoke` to load a temporary workspace, open the README in Monaco and mount the desktop panels in a hidden window.
