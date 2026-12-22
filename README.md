# Vcode Midnight

On Windows x64, launch `release/Vcode-win32-x64/Vcode.exe` with its adjacent files. For a source checkout, double-click `Start-Vcode.cmd` or use the commands below.

## Workbench

- Open a folder and choose **GitHub Copilot** in the activity bar. Choose **Sign in with GitHub** and finish in your browser. The panel loads the signed-in account’s conversation models. Choose a model for chat and agent, optionally enable inline suggestions and select a separate inline model, then choose **Use in Vcode**. This disables Local Only and replaces workspace model overrides. The SDK launches in the background. There is no terminal step. Use **Refresh models** after account or policy changes.
- Copilot requests use Vcode’s context, agent actions and completion prompts. Review your context settings before sending. Inline suggestions use conversation model requests and can consume your Copilot allowance. Output limits are requested through instructions and actual usage can vary. Account policy and service availability apply.
- On another Windows x64 computer, install the [CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/install-copilot-cli) and [SDK](https://github.com/microsoft/copilot-sdk) with PowerShell using `npm.cmd install --prefix "$env:LOCALAPPDATA\VcodeTools" --save-exact @github/copilot@1.0.129 @microsoft/copilot-sdk@2.0.16`. Both are installed on the development machine. The portable build excludes these tools and credentials.
- Choose **Settings → Theme → Jellyfish** and save settings for plum window chrome, charcoal panes, cyan folders and pink and yellow syntax highlighting.
- **F5** starts Node inspect for a saved JS, MJS or CJS file with Node 24 on PATH. Only debug trusted files. Use the debugger toolbar or the interactive prompt. **Ctrl+Shift+X** opens Extensions. Import a trusted unpacked VS Code snippet extension folder containing package.json. Use Ctrl+Space to list completions. Executable extensions, VSIX and the Marketplace remain unsupported.
- **Ctrl+Shift+F** switches between file name and content search using the dropdown. Use Aa for case-sensitive matching and enter part of a path or extension to narrow results. The Explorer toolbar collapses or expands folders. **Ctrl+Shift+W** closes all editors after a discard prompt for dirty files. The File menu can close other editors.

- **Ctrl+P** finds files and **Ctrl+Shift+P** opens commands. **Ctrl+Shift+F** searches up to 250 literal matches in indexed files. Use **Ctrl+H** to replace within the editor.
- **Ctrl+B** toggles the sidebar. Right-click a file or directory for resource actions. Deletion moves files and empty directories to the system trash. Open two documents and use **Ctrl+backslash** to split the editor. Drag tabs to reorder them.
- **Ctrl+backtick** shows or hides the bottom panel. Select PowerShell or Command Prompt on Windows, or Bash on compatible Unix systems. Use **+** to create another shell and **×** to terminate a session. Use Ctrl+Shift+C on a selection and Ctrl+V to paste. User terminals run as your OS user independently of the agent approval workflow.
- Drag separators to resize panels and double-click to reset them. **Settings** controls the Midnight and Graphite themes, editor font size, optional autosave, streaming and inline completion. Vcode remembers layout and up to 20 saved tabs per workspace.
- **Ctrl+L** focuses AI. Simple chat excludes automatic workspace discovery and file attachments. Coding sessions support Ask, Plan, Agent and Debug. In Context Manager opt into sharing the last eight messages. The Git sidebar is a status viewer.

## Inline suggestions

Choose **Settings** on the activity bar and enable inline suggestions. Use the default model or enter a dedicated identifier such as `Local/your-model` or `OpenRouter/vendor/model`. Save and review the sharing prompt. Turn on Ollama fill-in-the-middle only for a compatible local model at a loopback `/v1` endpoint. Other models receive a bounded prefix, suffix and import context. Up to two explicitly attached files may supply declarations. The status bar displays request state. Trigger manually with **Alt+backslash**, accept with **Tab** or **Ctrl+Right**, and dismiss with **Escape**.

Vcode is a desktop code editor built around Monaco and Electron. Its goal is to connect read-only project exploration, planning, supervised editing, verification and recovery in one workspace.

See [development checklist](DEVELOPMENT-CHECKLIST.md). This edition includes a manual terminal, provider key storage, model selection and document previews.

## Run the desktop app

Use Node.js 24 and npm. From this folder run

```sh
npm ci
npm start
```

Open a project folder and select a file. Use **Ctrl+S** to save. The editor works offline. The AI features require a running OpenAI-compatible model server or a configured cloud account.

1. Open **API keys** in the title bar. Choose NVIDIA, OpenRouter, Gemini or OpenAI. Paste a developer key to save it automatically, or type it and press Enter. In an open workspace, turn off **Local Only** to allow cloud access. Vcode loads the model list when a key is available and cloud access is enabled. Choose a model in the dropdown to save it as the default. **Refresh models** retries discovery. If the provider does not return a list, enter a manual model ID and click **Use model**. **Save & test chat** sends a separate short request that may incur charges. For local servers choose Local, enter a loopback /v1 URL and select List models.
2. Start with Ask and send a short question. Review prompts before authorizing data sharing. Selecting a provider does not erase existing per-mode overrides. Clear them with **Use default for every mode** if you want to switch all tasks. Plan and Agent require JSON instruction following.
3. Select **+ Context** on an open file to attach its saved contents. Use **@selection** to attach selected editor text. Review the outgoing request when prompted. Strict mode permits agent file operations only on the selected paths. Use **Add new path** for a file that does not exist yet.
4. Ask a question or request a plan. Review and edit the tasks before approving them. Start implementation to transfer approved tasks to the agent. Use **Time Machine** for file comparisons and recovery.

Before opening a folder, **API keys** can load a provider catalog without sending project content. Selecting a model here enables cloud access for the next folder only if it has no saved settings. Both screens read the same encrypted SQLite store. Existing Midnight key files are used when there is no database entry. Removing a key clears both copies. Saved keys use Electron safeStorage and apply across workspaces. Remove a saved key from the same provider screen. Environment variables are optional fallbacks. Supported identifiers start with `OpenAI/`, `OpenRouter/`, `NVIDIA/` or `Gemini/`. Their respective variables are `OPENAI_API_KEY`, `OPENROUTER_API_KEY`, `NVIDIA_API_KEY` and `GEMINI_API_KEY`. Provider compatibility varies. Model requests use the chat completions API.

## Scope and storage

- Settings, checkpoints, project notes, audit events and usage are stored in the app's local SQLite database, keyed by workspace path. Checkpoints contain original text in plaintext. Save changes before switching folders. Conversations and staged proposals are held in memory.
- The workspace indexes up to 10,000 paths and handles UTF-8 text and BOM-marked UTF-16 TXT files up to 1 MiB for editing. Text files above that limit open read-only through 8 MiB. PDF and common image previews are read-only up to 32 MiB. It skips links, certain sensitive paths, and entries excluded by the project's `.vcodeignore`. Sync clients can temporarily create hard links, making files unavailable until syncing finishes. A linked ignore file blocks indexing.
- Review each command before granting access. Approved shell commands execute with your OS account's access. They can affect other files, databases and external services. Time Machine covers direct editor and agent text writes. Strict context disables commands.
- Local cost estimates use manually supplied per-model USD rates. Missing provider usage is recorded as unavailable. Request limits use conservative byte counts for preflight checks.

## Windows package and verification

Run `npm run package` from the source tree on Windows x64 to create an unsigned portable directory. Move an existing output directory before repackaging. Run `node test/launch.cjs release/Vcode-win32-x64/Vcode.exe` to test the packaged build. The tests use temporary workspaces, disposable keys and a loopback provider. See [IDE research and architecture](IDE-RESEARCH.md).

Run `npm test` for the backend tests. Run `npm run build` and then `npm run smoke` to load a temporary workspace, open the README in Monaco and verify panel layout, file and preview workflows, terminal startup and inline suggestions in a hidden window.
