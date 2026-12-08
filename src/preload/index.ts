import { contextBridge, ipcRenderer } from 'electron'
import type { FamilyBrainApi } from '../shared/ipc'

const api: FamilyBrainApi = {
  version: () => ipcRenderer.invoke('app:version'),
  dataFolderWarning: () => ipcRenderer.invoke('app:dataFolderWarning'),
  secrets: {
    set: (name, value) => ipcRenderer.invoke('secrets:set', name, value),
    has: (name) => ipcRenderer.invoke('secrets:has', name),
    delete: (name) => ipcRenderer.invoke('secrets:delete', name)
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    update: (patch) => ipcRenderer.invoke('settings:update', patch)
  },
  llm: {
    testKey: (provider, apiKey) => ipcRenderer.invoke('llm:testKey', provider, apiKey),
    hasKey: (provider) => ipcRenderer.invoke('llm:hasKey', provider),
    activate: (provider) => ipcRenderer.invoke('llm:activate', provider)
  }
}

contextBridge.exposeInMainWorld('api', api)
