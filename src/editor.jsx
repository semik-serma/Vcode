import React, { useEffect, useRef } from "react";
import * as monaco from "monaco-editor";
import editorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker";
import tsWorker from "monaco-editor/esm/vs/language/typescript/ts.worker?worker";
import jsonWorker from "monaco-editor/esm/vs/language/json/json.worker?worker";
import cssWorker from "monaco-editor/esm/vs/language/css/css.worker?worker";
import htmlWorker from "monaco-editor/esm/vs/language/html/html.worker?worker";

self.MonacoEnvironment = {
  getWorker(_, label) {
    const WorkerClass =
      {
        json: jsonWorker,
        javascript: tsWorker,
        typescript: tsWorker,
        html: htmlWorker,
        css: cssWorker,
      }[label] || editorWorker;
    return new WorkerClass();
  },
};
monaco.editor.defineTheme("vcode", {
  base: "vs-dark",
  inherit: true,
  rules: [
    { token: "comment", foreground: "788891" },
    { token: "keyword", foreground: "c3a0f5" },
    { token: "string", foreground: "a0d6a4" },
  ],
  colors: {
    "editor.background": "#10121b",
    "editor.lineHighlightBackground": "#191e2c",
    "editorLineNumber.foreground": "#788198",
    "editorCursor.foreground": "#69e1bc",
  },
});
const options = {
  automaticLayout: true,
  theme: "vcode",
  minimap: { enabled: false },
  fontSize: 14,
  lineHeight: 23,
  padding: { top: 14 },
  scrollBeyondLastLine: false,
  fontFamily: "Cascadia Code, Consolas, monospace",
};
export function Diff({ before, after }) {
  const ref = useRef();
  useEffect(() => {
    const editor = monaco.editor.createDiffEditor(ref.current, {
      ...options,
      readOnly: true,
      renderSideBySide: true,
      useInlineViewWhenSpaceIsLimited: false,
    });
    const original = monaco.editor.createModel(before ?? "");
    const modified = monaco.editor.createModel(after ?? "");
    editor.setModel({ original, modified });
    return () => {
      editor.dispose();
      original.dispose();
      modified.dispose();
    };
  }, [before, after]);
  return <div className="diff" ref={ref} />;
}
export function Editor({ doc, onChange, save, diagnostics, complete, config }) {
  const ref = useRef();
  useEffect(() => {
    const model = monaco.editor.createModel(
      doc.content,
      undefined,
      monaco.Uri.from({ scheme: "inmemory", path: "/" + doc.name }),
    );
    const editor = monaco.editor.create(ref.current, { ...options, model });
    doc.editor = editor;
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, save);
    editor.addCommand(
      monaco.KeyMod.CtrlCmd | monaco.KeyCode.RightArrow,
      () =>
        editor.trigger(
          "keyboard",
          "editor.action.inlineSuggest.acceptNextWord",
          {},
        ),
      "inlineSuggestionVisible",
    );
    editor.onDidChangeModelContent(() =>
      onChange(model.getValue(undefined, true)),
    );
    editor.onDidChangeCursorSelection(() => {
      doc.selection = model.getValueInRange(editor.getSelection());
    });
    const markers = monaco.editor.onDidChangeMarkers(() =>
      diagnostics(monaco.editor.getModelMarkers({ resource: model.uri })),
    );
    if (doc.line) {
      editor.revealLineInCenter(doc.line);
      editor.setSelection(
        new monaco.Range(
          doc.line,
          1,
          doc.line,
          model.getLineMaxColumn(doc.line),
        ),
      );
    }
    return () => {
      markers.dispose();
      editor.dispose();
      model.dispose();
      delete doc.editor;
    };
  }, [doc]);
  useEffect(() => {
    if (!config.autocomplete) return;
    const cache = new Map();
    const provider = monaco.languages.registerInlineCompletionsProvider("*", {
      async provideInlineCompletions(model, pos, context, token) {
        if (
          model !== doc.editor?.getModel() ||
          config.disabledLanguages
            .split(",")
            .map((s) => s.trim())
            .includes(model.getLanguageId())
        )
          return;
        const code = model.getValue(),
          offset = model.getOffsetAt(pos);
        const prompt =
          doc.name +
          " (" +
          model.getLanguageId() +
          ")\n" +
          code.slice(Math.max(0, offset - 2500), offset) +
          "<CURSOR>" +
          code.slice(offset, offset + 600);
        await new Promise((resolve) => setTimeout(resolve, config.delay));
        if (token.isCancellationRequested) return;
        const result = cache.get(prompt) || (await complete(prompt, token));
        if (token.isCancellationRequested || !result) return;
        cache.set(prompt, result);
        if (cache.size > 16) cache.delete(cache.keys().next().value);
        const insertText = config.multiline ? result : result.split("\n")[0];
        if (!insertText || code.slice(offset).startsWith(insertText)) return;
        return {
          items: [{ insertText, range: monaco.Range.fromPositions(pos) }],
        };
      },
      disposeInlineCompletions() {},
      freeInlineCompletions() {},
    });
    return () => provider.dispose();
  }, [config, doc]);
  return <div className="edit" ref={ref} />;
}
