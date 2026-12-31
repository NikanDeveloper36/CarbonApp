// Marker so the frontend knows it runs inside the desktop app and should
// call the remote API instead of same-origin paths.
const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('carbonDesktop', { platform: process.platform });
