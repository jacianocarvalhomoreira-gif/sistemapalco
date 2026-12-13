// PONTE ENTRE O SISTEMA E AS MENSAGENS NATIVAS DO WINDOWS / MAC
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('palcoNativo', {
    alerta: (mensagem) => ipcRenderer.sendSync('palco-alerta', String(mensagem)),
    confirmar: (mensagem) => ipcRenderer.sendSync('palco-confirmar', String(mensagem))
});
