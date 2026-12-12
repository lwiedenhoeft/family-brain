import { contextBridge, ipcRenderer } from 'electron'
import type { FamilyBrainApi } from '../shared/ipc'

const api: FamilyBrainApi = {
  version: () => ipcRenderer.invoke('app:version'),
  dataFolderWarning: () => ipcRenderer.invoke('app:dataFolderWarning'),
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    update: (patch) => ipcRenderer.invoke('settings:update', patch)
  },
  llm: {
    testKey: (provider, apiKey) => ipcRenderer.invoke('llm:testKey', provider, apiKey),
    hasKey: (provider) => ipcRenderer.invoke('llm:hasKey', provider),
    activate: (provider) => ipcRenderer.invoke('llm:activate', provider)
  },
  chatgpt: {
    signIn: () => ipcRenderer.invoke('chatgpt:signIn'),
    signOut: () => ipcRenderer.invoke('chatgpt:signOut'),
    status: () => ipcRenderer.invoke('chatgpt:status')
  },
  vault: {
    list: () => ipcRenderer.invoke('vault:list'),
    read: (id) => ipcRenderer.invoke('vault:read', id),
    create: (title) => ipcRenderer.invoke('vault:create', title),
    write: (id, content) => ipcRenderer.invoke('vault:write', id, content),
    delete: (id) => ipcRenderer.invoke('vault:delete', id),
    search: (query) => ipcRenderer.invoke('vault:search', query),
    hasHistory: (id) => ipcRenderer.invoke('vault:hasHistory', id),
    restorePrevious: (id) => ipcRenderer.invoke('vault:restorePrevious', id)
  },
  chat: {
    send: (history, rampupModule) => ipcRenderer.invoke('chat:send', history, rampupModule),
    upload: (name, bytes) => ipcRenderer.invoke('chat:upload', name, bytes)
  },
  actions: {
    confirm: (id, edited) => ipcRenderer.invoke('actions:confirm', id, edited),
    discard: (id) => ipcRenderer.invoke('actions:discard', id),
    confirmAll: (ids) => ipcRenderer.invoke('actions:confirmAll', ids)
  },
  tasks: {
    list: (includeDone) => ipcRenderer.invoke('tasks:list', includeDone),
    create: (draft) => ipcRenderer.invoke('tasks:create', draft),
    update: (id, draft) => ipcRenderer.invoke('tasks:update', id, draft),
    complete: (id) => ipcRenderer.invoke('tasks:complete', id),
    delete: (id) => ipcRenderer.invoke('tasks:delete', id),
    dueBuckets: () => ipcRenderer.invoke('tasks:dueBuckets')
  },
  voice: {
    transcribe: (audio, mediaType) => ipcRenderer.invoke('voice:transcribe', audio, mediaType)
  },
  calendar: {
    status: () => ipcRenderer.invoke('calendar:status'),
    login: () => ipcRenderer.invoke('calendar:login'),
    disconnect: () => ipcRenderer.invoke('calendar:disconnect'),
    list: () => ipcRenderer.invoke('calendar:list'),
    week: () => ipcRenderer.invoke('calendar:week')
  },
  feeds: {
    list: () => ipcRenderer.invoke('feeds:list'),
    add: (input) => ipcRenderer.invoke('feeds:add', input),
    update: (id, patch) => ipcRenderer.invoke('feeds:update', id, patch),
    remove: (id) => ipcRenderer.invoke('feeds:remove', id),
    refresh: (id) => ipcRenderer.invoke('feeds:refresh', id)
  },
  briefing: {
    latest: () => ipcRenderer.invoke('briefing:latest'),
    dismiss: (id) => ipcRenderer.invoke('briefing:dismiss', id),
    runNow: () => ipcRenderer.invoke('briefing:runNow')
  },
  backup: {
    create: () => ipcRenderer.invoke('backup:create'),
    restore: () => ipcRenderer.invoke('backup:restore'),
    chooseFolder: () => ipcRenderer.invoke('backup:chooseFolder'),
    status: () => ipcRenderer.invoke('backup:status')
  },
  mobile: {
    status: () => ipcRenderer.invoke('mobile:status'),
    setup: () => ipcRenderer.invoke('mobile:setup'),
    syncNow: () => ipcRenderer.invoke('mobile:syncNow'),
    repair: () => ipcRenderer.invoke('mobile:repair'),
    stop: (removeCopy: boolean) => ipcRenderer.invoke('mobile:stop', removeCopy),
    dismissNotices: () => ipcRenderer.invoke('mobile:dismissNotices'),
    syncIfStale: () => ipcRenderer.invoke('mobile:syncIfStale'),
    openLink: (key) => ipcRenderer.invoke('mobile:openLink', key),
    copyPrompt: () => ipcRenderer.invoke('mobile:copyPrompt')
  },
  support: {
    copyLog: () => ipcRenderer.invoke('support:copyLog'),
    updateStatus: () => ipcRenderer.invoke('app:updateStatus')
  }
}

contextBridge.exposeInMainWorld('api', api)
