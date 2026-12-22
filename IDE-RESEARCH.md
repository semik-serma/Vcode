# Vcode IDE upgrade

## GitHub and workbench follow-up

| Question | Evidence and conclusion | Coverage |
| --- | --- | --- |
| What did REA establish about the installed VS Code build? | Build folder `5333c1dd67`, workbench HTML and JS, evidence `ev_9b8c09cf28d48022f66aa2caaf010e4dfd96ee4a21ffad445a1378ffe9ea7baa`. The second pass added main.js and bootstrap-fork.js, evidence `ev_9c84ab16c54f58b05b7b30dc5f04f5a16d6e1cb7261756228756d91479b884be`. REA parsed three scripts without parse errors and reported 41 static findings. No literal IPC pairs were resolved in that selection. | Partial. 40 other files under out were unselected. This cannot establish the behavior of the extension host or the whole IDE. No VS Code bundles were copied. |
| How should extensions load? | The [snippet guide](https://code.visualstudio.com/api/language-extensions/snippet-guide) defines declarative contributions. Import validated local data and register Monaco completion providers. | Local snippets only. VSIX, Marketplace, extension host, themes and arbitrary extension programs remain open. |
| What debugging works? | The [debug service](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/contrib/debug/browser/debugService.ts) coordinates sessions. Vcode delegates stepping and evaluation to the [Node debugger](https://nodejs.org/api/debugger.html) via a dedicated PTY. | JavaScript only. A multi-language debug adapter host, graphical watches and editor breakpoint markers remain open. |
| How should GitHub AI connect? | [GitHub Models was retired](https://docs.github.com/en/github-models). Vcode runs [Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/install-copilot-cli) as a separate tool. The installed CLI login help confirms OAuth. | Login and chat use the CLI. Live authorization and account entitlement require a user. No account token is copied into Vcode BYOK. |
| How do users navigate large projects? | [VS Code editing](https://code.visualstudio.com/docs/editing/codebasics) informed separate name and content search, case and path filters. Explorer collapse leaves documents open. Closing all editors prompts for dirty buffers. | Literal search on indexed files up to 250 hits. No workspace regex replacement. |

## Audit and implementation order

The existing checkout combined an active merge with a staged Midnight interface, PDF and image previews, two credential APIs, Monaco and a single interactive shell. The checkpoint branch `checkpoint/pre-ide-transformation` preserves the staged tree. Development proceeds in the working tree with the merge pending.

The original completion path entered the chat permission dialog, risked losing editor focus, and reloaded the index and all usage on completion. Disposing a Monaco model when changing tabs lost undo history. The shell shared one child and the renderer lacked a session identifier. Cloud model discovery could succeed without chat access.

1. Isolate completion consent, context filtering, request lifetime and usage. Add streaming and a chat probe.
2. Rebuild navigation, layout, search and editor lifecycle around existing Monaco, React and Electron services.
3. Add guarded workspace operations, terminal session routing and editor groups.
4. Verify a production bundle with isolated projects, a loopback fixture, real PTYs and keyboard input. Record verification and limits in the development checklist.

## Reference investigation

Each linked system was reviewed in the public VS Code source or its official documentation. The observations below cover static architecture. Vcode uses its own implementation and the packages already in its lockfile.

| System and evidence | Observation and adaptation | Required | Omitted |
| --- | --- | --- | --- |
| [Panel layout](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/browser/layout.ts) | The workbench stores dimensions independently of visibility. Vcode uses bounded pointer and keyboard separators with saved workspace sizes. | React and CSS | Full grid serialization |
| [Tabs and splits](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/browser/parts/editor/editorPart.ts) | Editor groups own layouts. Keep a Monaco model per tab, save view state and mount a second editor for a different document. | Monaco | Nested groups and drag between windows |
| [Explorer](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/contrib/files/browser/views/explorerView.ts) | Tree identity follows paths, with actions on resources. Vcode resolves canonical paths in main, then shows folders and context actions. | Node fs, ignore | Remote file providers |
| [Inline suggestions](https://github.com/microsoft/vscode/blob/main/src/vs/editor/contrib/inlineCompletions/browser/controller/inlineCompletionsController.ts) | The controller couples a model to cursor and focus changes. Register a per-model provider, guard document versions and cancel stale IPC. Let Monaco handle acceptance. | Monaco inline provider and AbortController | Extension host proxy |
| [Terminal](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/contrib/terminal/browser/terminalInstance.ts) | Terminal instances link xterm to a process manager. Use tagged events, session IDs and fit on resize. | node-pty, xterm.js and FitAddon | Remote terminal reconnection |
| [Search and replace](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/contrib/search/browser/searchView.ts) | Search results carry locations. Return bounded file and line matches and use Monaco for in-file replace. | Node fs and Monaco | Global regex replacement engine |
| [Keyboard shortcuts](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/services/keybinding/browser/keybindingService.ts) | Context determines which commands receive a key. Keep shell shortcuts outside modals and editor commands in Monaco. | DOM and Monaco keybindings | Extension keymap registry |
| [Command palette](https://github.com/microsoft/vscode/blob/main/src/vs/platform/quickinput/browser/commandsQuickAccess.ts) | A picker filters command labels and dispatches a selected action. Share one action list between toolbar menus and the picker. | React | Remote command discovery |
| [Themes](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/services/themes/browser/workbenchThemeService.ts) | The theme service maps colors into the workbench. Bind two token sets and pair them with Monaco themes. | CSS variables and Monaco | Third-party theme extensions |
| [Settings](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/services/configuration/browser/configurationService.ts) | The workbench layers configuration by scope. Keep workspace preferences in SQLite and device-level secrets in safeStorage. | node:sqlite and Electron | Settings sync |
| [Desktop IPC](https://github.com/microsoft/vscode/blob/main/src/vs/base/parts/ipc/common/ipc.ts) | Calls and events have different lifecycles. Use main-frame checks, action routing and separate cancellable events. | Electron contextBridge and IPC | General channel routing framework |
| [Syntax highlighting](https://code.visualstudio.com/api/language-extensions/syntax-highlight-guide) | TextMate tokenization is separate from color themes in VS Code. Vcode uses Monaco’s bundled language services and lazy workers. | Monaco and Vite workers | Oniguruma and external grammars |
| [Startup](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/common/contributions.ts) | Contributions load in stages. Vcode defers the editor, terminal and PDF reader until needed. | React.lazy and dynamic imports | Lifecycle service registry |
| [Editor architecture](https://github.com/microsoft/vscode/blob/main/src/vs/editor/browser/widget/codeEditor/codeEditorWidget.ts) | CodeEditorWidget attaches to a model and owns contributions. Keep file state on the model and dispose views on tab switch. | Monaco | VS Code workbench dependency injection |

The [PTY service](https://github.com/microsoft/vscode/blob/main/src/vs/platform/terminal/node/ptyService.ts) routes by ID. The [split view](https://github.com/microsoft/vscode/blob/main/src/vs/base/browser/ui/splitview/splitview.ts) constrains resize operations. The installed Monaco 0.55.1 definitions in `monaco.d.ts` and the inline controller's `commands.js` establish the provider disposal, debounce, Tab, Escape and partial-accept contracts used here. The [Ollama generation API](https://docs.ollama.com/api/generate) exposes suffix input. Vcode makes that route opt-in for compatible local models. The [Electron security guide](https://www.electronjs.org/docs/latest/tutorial/security) informed the IPC sender checks and isolation.

## REA evidence and limits

The [REA setup guide](https://rea.tools/get-started/) and [official repository](https://github.com/morluto/rea) informed the Codex-only dry run, configuration and verification outside the project. REA 6.7.0 reported a healthy Codex registration. The initial review used the CLI. The packaged app review used Codex MCP after registration. The local Node 24.21 runtime is below the guide's recommended 24.22.1 patch level.

Codex MCP evidence `ev_e45402873e631ef9e00b46b3a6e61396f85b15dfaf182367f1b4e8b626ec3483` covers the first portable build before the shutdown revision. REA parsed `desktop/main.cjs`, `preload.cjs`, `terminal.cjs` and `pty-host.cjs` with zero parse failures. It found two window definitions, one preload, one bridge with four exposed members, three literal IPC channels and one sender validation observation. The result supports keeping the renderer API small and routing PTY sessions by ID in main. The other 155 files were outside the selection. Static matches cannot verify dynamic enforcement or shell cleanup.

REA inventoried the pre-upgrade renderer output. Analysis of the main minified entry reached the worker heap limit. A narrower `analyze-javascript-application` pass selected `assets/javascript-BCy-9rqz.js` and `assets/typescript-CfDeabEo.js`. Evidence `ev_aa4529b28b4df926331235379a367f5913ce17f0e1b78beba658f787233eff10` reported zero IPC operations, bridge APIs or native bindings within those two chunks. This supports keeping the language chunks outside the privileged bridge. The other 94 inventoried files and dynamic runtime relationships were outside that result. Runtime conclusions rely on the Electron checks. No third-party application binaries or extension assets were imported.
