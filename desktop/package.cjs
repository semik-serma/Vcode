const fs = require("node:fs");
const path = require("node:path");
if (process.platform !== "win32" || process.arch !== "x64")
  throw Error("This package target requires Windows x64");
const root = path.resolve(__dirname, "..");
const target = path.join(root, "release",
  process.argv.includes("--jellyfish") ? "Vcode-Jellyfish-win32-x64" :
  process.argv.includes("--copilot") ? "Vcode-Copilot-win32-x64" : "Vcode-win32-x64");
if (fs.existsSync(target))
  throw Error(
    "Move the previous build before packaging: " + target,
  );
const resources = path.join(target, "resources", "app");
const modules = path.join(root, "node_modules");
function copy(name) {
  fs.cpSync(path.join(root, name), path.join(resources, name), {
    recursive: true,
    errorOnExist: true,
    force: false,
  });
}
fs.cpSync(path.join(modules, "electron", "dist"), target, {
  recursive: true,
  filter: (source) => path.basename(source) !== "default_app.asar",
});
fs.renameSync(
  path.join(target, "electron.exe"),
  path.join(target, "Vcode.exe"),
);
for (const name of [
  "dist",
  "public/vcode.png",
  "package.json",
  "README.md",
  ".vcodeignore",
  "test/keys.smoke.cjs",
  "test/workbench.smoke.cjs",
  "node_modules/ignore",
  "node_modules/node-pty/package.json",
  "node_modules/node-pty/lib",
  "node_modules/node-pty/prebuilds/win32-x64",
])
  copy(name);
for (const file of fs.readdirSync(__dirname)) {
  if (file !== "package.cjs" && /\.(cjs|ico)$/.test(file))
    copy("desktop/" + file);
}
copy("test/sample-pdf.cjs");
for (const name of [
  "react",
  "react-dom",
  "scheduler",
  "lucide-react",
  "@xterm/xterm",
  "@xterm/addon-fit",
  "ignore",
  "pdfjs-dist",
  "monaco-editor",
  "node-pty",
  "node-addon-api",
]) {
  const folder = path.join(modules, name);
  for (const file of fs
    .readdirSync(folder)
    .filter((f) => /license|notice/i.test(f))) {
    const destination = path.join(target, "notices", name, file);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(path.join(folder, file), destination);
  }
}
console.log("Portable application:", path.join(target, "Vcode.exe"));
