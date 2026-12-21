const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("vcode", {
  call: (action, data) => ipcRenderer.invoke("vcode", action, data),
  listen: (callback) =>
    ipcRenderer.on("activity", (_, event) => callback(event)),
});
