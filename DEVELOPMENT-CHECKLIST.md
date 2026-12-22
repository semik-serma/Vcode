# Vcode intelligence development checklist

The desktop workbench connects the editor, model requests, scoped context, supervised operations, and recovery through Electron IPC. This checklist tracks the full product requirements. Each row records the working subset and the main remaining work.

Status values are **Not started**, **In progress**, **Implemented**, **Tested**, **Requires live verification**, and **Completed**. A partial feature stays in progress even if its current tests pass.

| Feature | Status | Working in this increment | Remaining work |
| --- | --- | --- | --- |
| Permission Manager | In progress | Main-process path checks, session grants for reading and sending, one-time write and command approvals, audit, stop and revoke | Per-operation custom policies, selective grant revocation, process isolation and broader destructive-action controls |
| Context Manager | In progress | Saved files and path prefixes, selections, diagnostics, last eight messages, memory, strict and automatic modes, ignore rules and payload review | Full mention resolution, Git and terminal sources, exact per-model token breakdown, pinning and compression |
| Ask Mode | Requires live verification | Read-only responses, editor selection transfer, clickable path and line references, Agent handoff | Check citation and answer quality against real projects and providers |
| Plan Mode | In progress | Structured plan parsing, inline editing, approval checkboxes, dependency checks, regeneration and handoff | Persist plan revisions, track step completion, validate complex dependency graphs and provider output |
| Model switching | In progress | Encrypted API key management, model discovery and explicit provider/model selection for five workflows, opt-in message history | Capability and attachment validation, favorites, routing, voice and vision workflows |
| Local AI | Requires live verification | Loopback OpenAI-compatible discovery and chat, Local Only default, redirect rejection, configurable temperature and limits | Test Ollama, LM Studio and custom endpoints with installed models and validate capabilities |
| Token and cost monitor | In progress | Provider-reported token fields, failures, latency, workspace usage, daily token bars, request reservations, configurable USD rates and NPR display | Cross-workspace limits, warning thresholds, remaining charts, media accounting and reconciliation |
| Vcode Time Machine | In progress | Per-file checkpoints, recovery before restore, stale-write checks, side-by-side diff, pin, rename and delete | Multi-file snapshots and restore, retention, incremental storage and coverage for shell side effects |
| Agent Mode | In progress | Bounded JSON action loop, steering, pause between actions, cancellation, read/search, text writes, approved commands and verification exit codes | Persistent resumable tasks, managed background servers, diagnostic rechecks, command isolation and verification relevance checks |
| Vcode Project Brain | In progress | SQLite workspace records, manual memories, manifest presence, verified change records, stale markers, export and filtered retrieval | Incremental semantic analysis, fuller architecture and dependency extraction, credential screening and inferred facts |
| AI autocomplete | Requires live verification | Monaco inline provider, cancellation, debounce, small cache, language exclusions, independent model, bounded declarations from attached files, Tab and Escape | Check model quality, real latency and partial acceptance across keyboard layouts. Automatic retrieval beyond attachments is out of scope for this build. |
| Live Preview | In progress | Separate sandboxed loopback window, history, size presets, zoom, console errors, capture, element details and static HTML frame | Server discovery, custom sizes, screenshot-to-model transfer and source mapping |
| AI Debugger | In progress | Monaco markers and preview errors, report prompt and supervised Agent handoff | Terminal parsers, language servers, before/after diagnostic comparison and structured report validation |
| Vcode AI Team | In progress | Concurrent role tasks, scoped paths, in-memory draft isolation, reviewed merges with conflict checks and shared budget | Dependency scheduling, ownership locks, persistent teams, full execution worktrees, lead review and automatic post-merge tests |

## Desktop transformation

| Phase | Status | Delivered and outstanding |
| --- | --- | --- |
| Audit and research | Completed | Reviewed staged changes, created a checkpoint, verified REA CLI and Codex MCP, and recorded source findings in [IDE research](IDE-RESEARCH.md). |
| Workbench | Tested | Custom chrome, menus, command search, bounded splitters, layout preferences, activity navigation, status and theme selection. The Windows desktop is the primary tested platform. |
| Editor and workspace | Tested | Monaco retains undo history per document. Two distinct documents can share a split. The explorer windows long lists and supports creation, rename, attachment and trash. Source control displays status. Project search is literal with a 250-result cap. Replacement is per editor. |
| Terminal | Tested | Isolated PTY helpers, up to eight terminal sessions, shell picker, resize, clear, restart, terminate, Problems and Output. Real PowerShell and Command Prompt executed in regression tests. Bash remains unverified. |
| BYOK | Requires live verification | Encrypted keys, model catalog, optional short chat probe, stream decoding, cancellation and error handling. Local OpenAI-compatible endpoints and fixed cloud providers are supported. Arbitrary remote hosts are excluded. |
| Inline completion | Requires live verification | Separate consent per workspace and model, stale cancellation, declaration context, ghost text and manual trigger. Actual inference latency, model-specific behavior and Ollama FIM require testing with running providers. |
| Agent | In progress | Separate chat and coding experiences, scoped context, approved tools, change review and recovery. Approvals still gate an OS shell with user privileges. No OS-level command sandbox. |
| Verification and delivery | Tested | Windows x64 production bundle and unsigned portable app. See the verification record below. |

## Verification evidence

- **Tested** with Node 24 on Windows. Fourteen checks in `test/core.test.cjs` exercise path restrictions, recovery, read-only dispatch, permissions, cancellation, draft isolation, merge conflicts, provider restrictions and budget reservations. A loopback HTTP fixture exercises a real text write and command exit through the agent protocol.
- **Tested** two provider-key checks with mocked requests for OpenAI, OpenRouter, NVIDIA and Gemini. The Windows Electron smoke test uses disposable keys to verify masked entry, encryption and decryption, provider switching, replacement and removal.
- **Passed** all 31 Node tests on Windows, including PowerShell and Command Prompt command output, streaming across UTF-8 boundaries, provider error handling, budget release, completion scope, local suffix routing, file operations and preview limits.
- **Passed** Vite production build and Windows x64 packaging. The portable directory is approximately 376 MiB. Keep its runtime, resources and license files together.
- **Passed** the packaged Electron check in a disposable profile and workspace with in-memory SQLite. It opened Monaco, created a folder, wrote and renamed a file, saved and undid an edit across tabs, rendered an image and PDF, split the editor, resized and collapsed the sidebar, and opened two PTYs. The workspace screenshot was inspected. After an initial shutdown timeout, Vcode now requests PTY shutdown over IPC and waits for helper exit. The packaged check closed the window and exited with code 0.
- **Passed** a burst of six typed characters with one loopback completion request. The check observed ghost text, accepted it with Tab, dismissed the next suggestion with Escape and checked that a delayed response did not appear after an edit. The test exercises a deterministic HTTP response. It does not measure real model quality.
- **Requires live verification** for real inference, model compatibility and pricing, preview interaction, typing latency, long-running processes, and concurrent activity on real projects. The loopback test fixture exercises the protocol only.

The production entry bundle measured 297 KB before compression and 95 KB gzipped with Monaco, PDF.js and the terminal split into asynchronous chunks. One packaged run measured 511 ms from loading the local HTML to the load event. This excludes process startup and lazy editor initialization. A local indexing sample of 41 files and four directories took 25 ms. Measurements are from this workstation and depend on project size and cache state.

## File guide

- `src/main.jsx`, `src/workbench.jsx` and `src/style.css` implement the shell, menus, panes, preferences, explorer and navigation. `src/editor.jsx` and `src/inline.js` handle model lifetime and suggestions.
- `desktop/main.cjs`, `desktop/preload.cjs`, `desktop/workspace.cjs` and `desktop/git.cjs` handle validated IPC, workspace operations, search and Git status.
- `src/Terminal.jsx`, `desktop/terminal.cjs` and `desktop/pty-host.cjs` connect terminal tabs to shell processes.
- `src/Connection.jsx`, `desktop/provider.cjs`, `desktop/stream.cjs`, `desktop/completion.cjs` and `desktop/engine.cjs` cover model setup, request handling, scoped context and supervised actions.
- `test/ide.test.cjs`, `test/launch.cjs`, `test/sample-pdf.cjs` and the key and workbench smoke scripts cover regression checks. `desktop/package.cjs`, `package.json`, `.gitignore` and `.vcodeignore` support packaging and exclude generated output. [README](README.md) covers setup.

## Recommended next steps

1. Run short, opt-in trials with each supported provider and a local FIM model. Record first-token latency, usage, cancellation and permission failures.
2. Isolate agent commands at the OS level before expanding automation. Test process cleanup with long-running development servers.
3. Add signed Windows distribution, platform-specific PTY tests and larger workspace measurements for memory and input latency.

## Integration constraints

Automatic context uses a bounded filename heuristic. Strict context checks explicit paths for model tools. A session grant allows later requests within that workflow and model without another payload preview. Stop and revoke clears session grants. The default Supervised preset requests approval for direct file writes. Approved shell commands run as the OS user and can modify files outside checkpoint coverage. A successful command exit alone cannot establish that a reported defect is fixed.
