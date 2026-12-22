const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("vcode", {
  windows: process.platform === "win32",
  call: (action, data) => ipcRenderer.invoke("vcode", action, data),
  onTerminal(callback) {
    const listener = (_, event) => callback(event);
    ipcRenderer.on("terminal", listener);
    return () => ipcRenderer.removeListener("terminal", listener);
  },
  listen: (callback) =>
    ipcRenderer.on("activity", (_, event) => callback(event)),
});
