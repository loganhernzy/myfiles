const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  trades: {
    getAll: () => ipcRenderer.invoke('trades:getAll'),
    add: (trade) => ipcRenderer.invoke('trades:add', trade),
    delete: (id) => ipcRenderer.invoke('trades:delete', id),
  },
  workouts: {
    getAll: () => ipcRenderer.invoke('workouts:getAll'),
    add: (workout) => ipcRenderer.invoke('workouts:add', workout),
    delete: (id) => ipcRenderer.invoke('workouts:delete', id),
  },
  transactions: {
    getAll: () => ipcRenderer.invoke('transactions:getAll'),
    add: (tx) => ipcRenderer.invoke('transactions:add', tx),
    delete: (id) => ipcRenderer.invoke('transactions:delete', id),
  },
  goals: {
    getAll: () => ipcRenderer.invoke('goals:getAll'),
    add: (goal) => ipcRenderer.invoke('goals:add', goal),
    update: (goal) => ipcRenderer.invoke('goals:update', goal),
    toggleMilestone: (data) => ipcRenderer.invoke('goals:toggleMilestone', data),
    delete: (id) => ipcRenderer.invoke('goals:delete', id),
  },
});
