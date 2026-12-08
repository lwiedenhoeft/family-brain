import { contextBridge, ipcRenderer } from 'electron'
import type { FamilyBrainApi } from '../shared/ipc'

const api: FamilyBrainApi = {
  version: () => ipcRenderer.invoke('app:version'),
  secrets: {
    set: (name, value) => ipcRenderer.invoke('secrets:set', name, value),
    has: (name) => ipcRenderer.invoke('secrets:has', name),
    delete: (name) => ipcRenderer.invoke('secrets:delete', name)
  }
}

contextBridge.exposeInMainWorld('api', api)
