const { contextBridge, ipcRenderer } = require('electron'), ask = (op, k, v) => { const r = ipcRenderer.sendSync('shelf', op, k, v); if (!r.ok) throw new Error('保存に触れない'); return r.v; };
contextBridge.exposeInMainWorld('jinjaShelf', { get: (k) => ask('get', k), set: (k, v) => void ask('set', k, v), drop: (k) => void ask('drop', k) });
contextBridge.exposeInMainWorld('jinjaQuit', () => ipcRenderer.send('quit'));
