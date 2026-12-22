import * as monaco from "monaco-editor";
const { call } = window.vcode;
export function registerInline(doc, config, related, report, account) {
  // Monaco otherwise defers this contribution until idle, losing the first typed burst.
  doc.editor.getContribution("editor.contrib.inlineCompletionsController");
  const cache = new Map();
  let pending;
  let disposed = false;
  function cancel() {
    if (!pending) return;
    const { id } = pending;
    pending = null;
    call("control", { id, action: "stop" }).catch(() => {});
  }
  const registration = monaco.languages.registerInlineCompletionsProvider("*", {
    debounceDelayMs: Math.max(120, config.delay),
    async provideInlineCompletions(model, pos, context, token) {
      if (
        disposed ||
        model !== doc.model ||
        token.isCancellationRequested ||
        context.selectedSuggestionInfo ||
        context.includeInlineCompletions === false
      )
        return;
      const language = model.getLanguageId();
      if (
        config.disabledLanguages
          .split(",")
          .map((s) => s.trim())
          .includes(language)
      )
        return;
      const version = model.getVersionId();
      const current = () =>
        !disposed &&
        !token.isCancellationRequested &&
        !model.isDisposed() &&
        version === model.getVersionId() &&
        pos.equals(doc.editor?.getPosition());
      const offset = model.getOffsetAt(pos);
      const slice = (start, end) =>
        model.getValueInRange(
          monaco.Range.fromPositions(
            model.getPositionAt(Math.max(0, start)),
            model.getPositionAt(Math.min(model.getValueLength(), end)),
          ),
        );
      const prefix = slice(offset - 3200, offset);
      const suffix = slice(offset, offset + 950);
      const imports = slice(0, 2500)
        .split("\n")
        .filter(
          (line) =>
            /^\s*(import |from |using |#include|.*require\()/.test(line) &&
            !prefix.includes(line),
        )
        .join("\n")
        .slice(0, 500);
      const input = {
        name: doc.name,
        language,
        prefix,
        suffix,
        imports,
        related: related(),
      };
      const key = JSON.stringify(input);
      if (pending?.key !== key) cancel();
      let job = pending;
      let result = cache.get(key);
      if (result === undefined) {
        if (!job) {
          const id = crypto.randomUUID();
          job = { id, key, promise: call("complete", { ...input, id }) };
          pending = job;
          report("Generating…");
        }
        const subscription = token.onCancellationRequested(() => {
          if (pending === job) {
            cancel();
            report("Ready");
          }
        });
        try {
          result = await job.promise;
          if (!current()) {
            if (pending === job) report("Ready");
            return;
          }
          cache.set(key, result);
          if (cache.size > 16) cache.delete(cache.keys().next().value);
          report("Ready");
        } catch (err) {
          if (current()) report("Error", err.message.split("Error: ").at(-1));
          return;
        } finally {
          subscription.dispose();
          if (pending === job) {
            pending = null;
            account();
          }
        }
      }
      if (!current() || !result) return;
      return {
        items: [{ insertText: result, range: monaco.Range.fromPositions(pos) }],
      };
    },
    disposeInlineCompletions() {},
  });
  return () => {
    disposed = true;
    cancel();
    registration.dispose();
  };
}
