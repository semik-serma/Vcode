import { registerInline } from "./inline";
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
    "editor.background": "#111217",
    "editor.lineHighlightBackground": "#191b24",
    "editorLineNumber.foreground": "#788198",
    "editorCursor.foreground": "#b5a4ff",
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

export function Editor({
  doc,
  onChange,
  save,
  diagnostics,
  config,
  report,
  account,
  related,
  position,
}) {
  const ref = useRef();
  useEffect(() => {
    if (!doc.model || doc.model.isDisposed()) {
      doc.model = monaco.editor.createModel(
        doc.content,
        undefined,
        monaco.Uri.from({ scheme: "inmemory", path: "/" + doc.name }),
      );
    }
    const model = doc.model;
    const editor = monaco.editor.create(ref.current, {
      ...options,
      model,
      autoIndent: "full",
      bracketPairColorization: { enabled: true },
      guides: { bracketPairs: "active" },
      inlineSuggest: {
        enabled: config.autocomplete,
        suppressSuggestions: true,
      },
    });
    doc.editor = editor;
    if (doc.readOnly)
      editor.updateOptions({
        readOnly: true,
        renderWhitespace: "none",
        folding: false,
      });
    if (doc.viewState) editor.restoreViewState(doc.viewState);
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, save);
    editor.addCommand(monaco.KeyMod.Alt | monaco.KeyCode.Backslash, () =>
      editor.trigger("keyboard", "editor.action.inlineSuggest.trigger", {
        explicit: true,
      }),
    );
    editor.onDidChangeModelContent(() =>
      onChange(model.getValue(undefined, true)),
    );
    editor.onDidChangeCursorSelection(() => {
      doc.selection = model.getValueInRange(editor.getSelection());
      position(editor.getPosition(), model.getLanguageId());
    });
    position(editor.getPosition(), model.getLanguageId());
    const markers = monaco.editor.onDidChangeMarkers((resources) => {
      if (resources.some((uri) => uri.toString() === model.uri.toString()))
        diagnostics(monaco.editor.getModelMarkers({ resource: model.uri }));
    });
    if (doc.line) {
      const line = Math.min(doc.line, model.getLineCount());
      editor.revealLineInCenter(line);
      editor.setSelection(
        new monaco.Range(line, 1, line, model.getLineMaxColumn(line)),
      );
      doc.line = null;
    }
    return () => {
      markers.dispose();
      doc.viewState = editor.saveViewState();
      editor.dispose();
      if (doc.closed) model.dispose();
      delete doc.editor;
    };
  }, [doc]);
  useEffect(() => {
    doc.editor.updateOptions({
      fontSize: config.fontSize,
      inlineSuggest: {
        enabled: config.autocomplete,
        suppressSuggestions: true,
      },
    });
    monaco.editor.setTheme(config.theme === "Graphite" ? "vs-dark" : "vcode");
    if (config.autocomplete && !doc.readOnly)
      return registerInline(doc, config, related, report, account);
  }, [config, doc]);
  return <div className="edit" ref={ref} />;
}
