import { registerInline } from "./inline";
import React, { useEffect, useRef } from "react";
import * as monaco from "monaco-editor";
import editorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker";
import tsWorker from "monaco-editor/esm/vs/language/typescript/ts.worker?worker";
import jsonWorker from "monaco-editor/esm/vs/language/json/json.worker?worker";
import cssWorker from "monaco-editor/esm/vs/language/css/css.worker?worker";
import htmlWorker from "monaco-editor/esm/vs/language/html/html.worker?worker";

let installedSnippets = [];
function updateSnippets({ detail }) {
  installedSnippets = detail.filter(item => item.enabled).flatMap(item => item.snippets);
}
window.addEventListener("vcode-snippets", updateSnippets);
window.vcode.call("extensions", { action: "list" })
  .then(detail => updateSnippets({ detail }))
  .catch(() => console.warn("Could not load snippet extensions"));
monaco.languages.registerCompletionItemProvider("*", {
  provideCompletionItems(model, position) {
    const suggestions = [];
    const language = model.getLanguageId();
    const word = model.getWordUntilPosition(position);
    const range = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, position.column);
    for (const { languages, prefixes, name, body } of installedSnippets) {
      if (languages.length && !languages.includes(language)) continue;
      for (const label of prefixes) {
        if (!label.toLowerCase().startsWith(word.word.toLowerCase())) continue;
        suggestions.push({
          label, detail: name, range, insertText: body,
          kind: monaco.languages.CompletionItemKind.Snippet,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
        });
        if (suggestions.length >= 250) return { suggestions, incomplete: true };
      }
    }
    return { suggestions };
  },
});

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
monaco.editor.defineTheme("jellyfish", {
  base: "vs-dark", inherit: true,
  rules: [
    {token:"comment",foreground:"89858C",fontStyle:"italic"},
    {token:"keyword",foreground:"FF006A"},
    {token:"identifier",foreground:"FF586B"},
    {token:"type.identifier",foreground:"08F6FB"},
    {token:"string",foreground:"FFF600"},
    {token:"number",foreground:"FF9100"},
    {token:"delimiter",foreground:"EDEAFF"},
    {token:"regexp",foreground:"E581FF"},
  ],
  colors:{
    "editor.background":"#1F1F1F","editor.foreground":"#E3F4F5",
    "editorLineNumber.foreground":"#76717B","editorLineNumber.activeForeground":"#FFF7FE",
    "editorCursor.foreground":"#00FFFF","editor.selectionBackground":"#573374",
    "editor.lineHighlightBorder":"#292929","editorGhostText.foreground":"#998BAE",
    "editorBracketHighlight.foreground1":"#FFD700",
    "editorBracketHighlight.foreground2":"#E385EE",
    "editorBracketHighlight.foreground3":"#00FFFF",
  }
});
monaco.editor.defineTheme("vcode-dark-modern", {
  base: "vs-dark",
  inherit: true,
  rules: [
    { token: "comment", foreground: "6A9955" },
    { token: "keyword", foreground: "569CD6" },
    { token: "keyword.control", foreground: "C586C0" },
    { token: "keyword.flow", foreground: "C586C0" },
    { token: "string", foreground: "CE9178" },
    { token: "string.escape", foreground: "D7BA7D" },
    { token: "number", foreground: "B5CEA8" },
    { token: "type", foreground: "4EC9B0" },
    { token: "type.identifier", foreground: "4EC9B0" },
    { token: "class", foreground: "4EC9B0" },
    { token: "identifier", foreground: "9CDCFE" },
    { token: "variable", foreground: "9CDCFE" },
    { token: "function", foreground: "DCDCAA" },
    { token: "regexp", foreground: "D16969" },
    { token: "delimiter", foreground: "D4D4D4" },
    { token: "attribute.name", foreground: "9CDCFE" },
    { token: "attribute.value", foreground: "CE9178" },
    { token: "tag", foreground: "569CD6" },
  ],
  colors: {
    "editor.background": "#1F1F1F",
    "editor.foreground": "#CCCCCC",
    "editor.lineHighlightBackground": "#282828",
    "editor.lineHighlightBorder": "#00000000",
    "editor.selectionBackground": "#264F78",
    "editor.inactiveSelectionBackground": "#3A3D41",
    "editorLineNumber.foreground": "#6E7681",
    "editorLineNumber.activeForeground": "#CCCCCC",
    "editorCursor.foreground": "#AEAFAD",
    "editorIndentGuide.background1": "#404040",
    "editorIndentGuide.activeBackground1": "#707070",
    "editorWidget.background": "#202020",
    "editorWidget.border": "#313131",
    "editorSuggestWidget.background": "#202020",
    "editorSuggestWidget.border": "#313131",
    "editorSuggestWidget.selectedBackground": "#04395E",
    "editorHoverWidget.background": "#202020",
    "editorHoverWidget.border": "#313131",
    "editor.findMatchBackground": "#9E6A03",
    "editorGutter.addedBackground": "#2EA043",
    "editorGutter.modifiedBackground": "#0078D4",
    "editorGutter.deletedBackground": "#F85149",
    "scrollbarSlider.background": "#79797966",
    "scrollbarSlider.hoverBackground": "#646464B3",
    "scrollbarSlider.activeBackground": "#BFBFBF66",
  },
});
monaco.editor.defineTheme("vcode-2026-dark", {
  base: "vs-dark",
  inherit: true,
  rules: [
    { token: "comment", foreground: "8B949E" },
    { token: "keyword", foreground: "FF7B72" },
    { token: "storage", foreground: "FF7B72" },
    { token: "string", foreground: "A5D6FF" },
    { token: "number", foreground: "79C0FF" },
    { token: "constant", foreground: "79C0FF" },
    { token: "type", foreground: "FFA657" },
    { token: "function", foreground: "D2A8FF" },
    { token: "tag", foreground: "7EE787" },
    { token: "variable", foreground: "C9D1D9" },
  ],
  colors: {
    "editor.background": "#121314",
    "editor.foreground": "#BBBEBF",
    "editor.lineHighlightBackground": "#242526",
    "editor.lineHighlightBorder": "#00000000",
    "editor.selectionBackground": "#276782DD",
    "editor.inactiveSelectionBackground": "#27678260",
    "editorLineNumber.foreground": "#858889",
    "editorLineNumber.activeForeground": "#BBBEBF",
    "editorCursor.foreground": "#BBBEBF",
    "editorIndentGuide.background1": "#8384854D",
    "editorIndentGuide.activeBackground1": "#838485",
    "editorWidget.background": "#202122",
    "editorWidget.border": "#2A2B2C",
    "editorSuggestWidget.background": "#202122",
    "editorSuggestWidget.border": "#2A2B2C",
    "editorSuggestWidget.selectedBackground": "#FFFFFF26",
    "editorHoverWidget.background": "#202122",
    "editorHoverWidget.border": "#2A2B2C",
    "editor.findMatchBackground": "#27678290",
    "editor.findMatchBorder": "#3994BC",
    "scrollbarSlider.background": "#A8A9AA55",
    "scrollbarSlider.hoverBackground": "#A8A9AA80",
    "scrollbarSlider.activeBackground": "#A8A9AA9C",
  },
});
const options = {
  automaticLayout: true,
  theme: "vcode-dark-modern",
  minimap: { enabled: false },
  fontSize: 13.5,
  lineHeight: 22,
  padding: { top: 8, bottom: 8 },
  scrollBeyondLastLine: false,
  renderLineHighlight: "line",
  smoothScrolling: true,
  cursorBlinking: "smooth",
  fontLigatures: true,
  fontFamily: "Cascadia Code, Consolas, 'Courier New', monospace",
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
      guides: { indentation: true, bracketPairs: "active" },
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
    monaco.editor.setTheme(
      config.theme === "Jellyfish" ? "jellyfish" :
        config.theme === "Graphite" ? "vcode-2026-dark" : "vcode-dark-modern",
    );
    if (config.autocomplete && !doc.readOnly)
      return registerInline(doc, config, related, report, account);
  }, [config, doc]);
  return <div className="edit" ref={ref} />;
}
