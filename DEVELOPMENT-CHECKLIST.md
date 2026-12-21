# Vcode intelligence development checklist

The first desktop increment connects the editor, model requests, scoped context, supervised operations, and recovery through Electron IPC. This checklist tracks the full product requirements. Each row records the working subset and the main remaining work.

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
| AI autocomplete | In progress | Monaco inline provider, cancellation, debounce, small cache, language exclusions, independent model and limits | Multiple candidates, related-file retrieval, language overrides and live latency and keybinding checks |
| Live Preview | In progress | Separate sandboxed loopback window, history, size presets, zoom, console errors, capture, element details and static HTML frame | Server discovery, custom sizes, screenshot-to-model transfer and source mapping |
| AI Debugger | In progress | Monaco markers and preview errors, report prompt and supervised Agent handoff | Terminal parsers, language servers, before/after diagnostic comparison and structured report validation |
| Vcode AI Team | In progress | Concurrent role tasks, scoped paths, in-memory draft isolation, reviewed merges with conflict checks and shared budget | Dependency scheduling, ownership locks, persistent teams, full execution worktrees, lead review and automatic post-merge tests |

## Verification evidence

- **Tested** with Node 24 on Windows. Twelve checks in `test/core.test.cjs` exercise path restrictions, recovery, read-only dispatch, permissions, cancellation, draft isolation, merge conflicts, provider restrictions and budget reservations. A loopback HTTP fixture exercises a real text write and command exit through the agent protocol.
- **Tested** two provider-key checks with mocked requests for OpenAI, OpenRouter, NVIDIA and Gemini. The Windows Electron smoke test uses disposable keys to verify masked entry, encryption and decryption, provider switching, replacement and removal.
- **Implemented** production bundling with Vite and local Monaco workers. The hidden Electron smoke test uses a temporary workspace and in-memory SQLite.
- **Requires live verification** for real inference, model compatibility and pricing, preview interaction, typing latency, long-running processes, and concurrent activity on real projects. The loopback test fixture exercises the protocol only.

## Integration constraints

Automatic context uses a bounded filename heuristic. Strict context checks explicit paths for model tools. A session grant allows later requests within that workflow and model without another payload preview. Stop and revoke clears session grants. The default Supervised preset requests approval for direct file writes. Approved shell commands run as the OS user and can modify files outside checkpoint coverage. A successful command exit alone cannot establish that a reported defect is fixed.
