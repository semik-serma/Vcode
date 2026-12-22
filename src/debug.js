export function startDebug(doc, update, fail) {
  if (!doc || !/\.[cm]?js$/i.test(doc.name) || doc.kind || doc.readOnly)
    return fail(Error("Open a JavaScript file (.js, .cjs or .mjs) to debug."));
  if (doc.dirty) return fail(Error("Save your file before debugging."));
  update({
    hasShell: true,
    shellVisible: true,
    aiOnly: false,
    debugRequest: { id: crypto.randomUUID(), file: doc.name },
  });
}
