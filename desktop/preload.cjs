const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("vcode", {
  call: (action, data) => ipcRenderer.invoke("vcode", action, data),
  onTerminal(callback) {
    const listener = (_, event) => callback(event);
    ipcRenderer.on("terminal", listener);
    return () => ipcRenderer.removeListener("terminal", listener);
  },
  listen: (callback) =>
    ipcRenderer.on("activity", (_, event) => callback(event)),
});
