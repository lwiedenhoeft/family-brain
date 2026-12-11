import type { ChatGptSignInResult, ChatGptSignOutResult, ChatGptStatus, KeyTestResult, Provider, Settings } from './settings'
import type { NoteSummary, SearchHit } from './vault'
import type { DueBuckets, Task, TaskDraft } from './tasks'
import type { TranscribeResult } from './voice'
import type { BriefingView } from './briefing'
import type { BackupAction, BackupStatus, UpdateStatus } from './backup'
import type {
  CalendarInfo,
  CalendarResult,
  CalendarStatus,
  EventsResult,
  FeedInput,
  FeedResult,
  FeedView
} from './calendar'
import type { MobileLink, MobileSetupResult, MobileStatus, MobileStopResult } from './mobile'
import type {
  ActionPayload,
  ActionView,
  BulkConfirmResult,
  ChatMessage,
  ChatResult,
  UploadResult
} from './chat'

export type SecretSetResult = { ok: true } | { ok: false; reason: 'encryption-unavailable' }

/** Every channel the renderer may call. Adding one here is the only way to widen the bridge. */
export interface IpcContract {
  'app:version': { args: []; result: string }
  'app:dataFolderWarning': { args: []; result: string | null }
  'settings:get': { args: []; result: Settings }
  'settings:update': { args: [patch: Partial<Settings>]; result: Settings }
  'llm:testKey': { args: [provider: Provider, apiKey: string]; result: KeyTestResult }
  'llm:hasKey': { args: [provider: Provider]; result: boolean }
  'llm:activate': { args: [provider: Provider]; result: boolean }
  'chatgpt:signIn': { args: []; result: ChatGptSignInResult }
  'chatgpt:signOut': { args: []; result: ChatGptSignOutResult }
  'chatgpt:status': { args: []; result: ChatGptStatus }
  'vault:list': { args: []; result: NoteSummary[] }
  'vault:read': { args: [id: string]; result: string }
  'vault:create': { args: [title: string]; result: string }
  'vault:write': { args: [id: string, content: string]; result: void }
  'vault:delete': { args: [id: string]; result: void }
  'vault:search': { args: [query: string]; result: SearchHit[] }
  'vault:hasHistory': { args: [id: string]; result: boolean }
  'vault:restorePrevious': { args: [id: string]; result: void }
  'chat:send': { args: [history: ChatMessage[], rampupModule?: number]; result: ChatResult }
  'voice:transcribe': { args: [audio: Uint8Array, mediaType: string]; result: TranscribeResult }
  'chat:upload': { args: [name: string, bytes: Uint8Array]; result: UploadResult }
  'actions:confirm': { args: [id: string, edited?: ActionPayload]; result: ActionView }
  'actions:discard': { args: [id: string]; result: ActionView }
  'actions:confirmAll': { args: [ids: string[]]; result: BulkConfirmResult[] }
  'tasks:list': { args: [includeDone: boolean]; result: Task[] }
  'tasks:create': { args: [draft: TaskDraft]; result: Task }
  'tasks:update': { args: [id: number, draft: TaskDraft]; result: Task }
  'tasks:complete': { args: [id: number]; result: Task | null }
  'tasks:delete': { args: [id: number]; result: void }
  'tasks:dueBuckets': { args: []; result: DueBuckets }
  'calendar:status': { args: []; result: CalendarStatus }
  'calendar:login': { args: []; result: { ok: true } | { ok: false; reason: 'cancelled' | 'timeout' | 'failed' | 'encryption-unavailable' } }
  'calendar:disconnect': { args: []; result: void }
  'calendar:list': { args: []; result: CalendarResult<CalendarInfo[]> }
  'calendar:week': { args: []; result: EventsResult }
  'feeds:list': { args: []; result: FeedView[] }
  'feeds:add': { args: [input: FeedInput]; result: FeedResult }
  'feeds:update': {
    args: [id: number, patch: { name?: string; enabled?: boolean }]
    result: FeedView
  }
  'feeds:remove': { args: [id: number]; result: void }
  'feeds:refresh': { args: [id: number]; result: FeedView | null }
  'briefing:latest': { args: []; result: BriefingView | null }
  'briefing:dismiss': { args: [id: number]; result: void }
  'briefing:runNow': { args: []; result: BriefingView }
  'backup:create': { args: []; result: BackupAction }
  'backup:restore': { args: []; result: BackupAction }
  'backup:chooseFolder': { args: []; result: BackupStatus }
  'backup:status': { args: []; result: BackupStatus }
  'mobile:status': { args: []; result: MobileStatus }
  'mobile:setup': { args: []; result: MobileSetupResult }
  'mobile:syncNow': { args: []; result: MobileStatus }
  'mobile:repair': { args: []; result: MobileStatus }
  'mobile:stop': { args: [removeCopy: boolean]; result: MobileStopResult }
  'mobile:dismissNotices': { args: []; result: void }
  'mobile:syncIfStale': { args: []; result: void }
  'mobile:openLink': { args: [key: MobileLink]; result: boolean }
  'mobile:copyPrompt': { args: []; result: void }
  'support:copyLog': { args: []; result: void }
  'app:updateStatus': { args: []; result: UpdateStatus }
}

export type IpcChannel = keyof IpcContract

export const IPC_CHANNELS = [
  'app:version',
  'app:dataFolderWarning',
  'settings:get',
  'settings:update',
  'llm:testKey',
  'llm:hasKey',
  'llm:activate',
  'chatgpt:signIn',
  'chatgpt:signOut',
  'chatgpt:status',
  'vault:list',
  'vault:read',
  'vault:create',
  'vault:write',
  'vault:delete',
  'vault:search',
  'vault:hasHistory',
  'vault:restorePrevious',
  'chat:send',
  'voice:transcribe',
  'chat:upload',
  'actions:confirm',
  'actions:discard',
  'actions:confirmAll',
  'tasks:list',
  'tasks:create',
  'tasks:update',
  'tasks:complete',
  'tasks:delete',
  'tasks:dueBuckets',
  'calendar:status',
  'calendar:login',
  'calendar:disconnect',
  'calendar:list',
  'calendar:week',
  'feeds:list',
  'feeds:add',
  'feeds:update',
  'feeds:remove',
  'feeds:refresh',
  'briefing:latest',
  'briefing:dismiss',
  'briefing:runNow',
  'backup:create',
  'backup:restore',
  'backup:chooseFolder',
  'backup:status',
  'mobile:status',
  'mobile:setup',
  'mobile:syncNow',
  'mobile:repair',
  'mobile:stop',
  'mobile:dismissNotices',
  'mobile:syncIfStale',
  'mobile:openLink',
  'mobile:copyPrompt',
  'support:copyLog',
  'app:updateStatus'
] as const satisfies readonly IpcChannel[]

export interface FamilyBrainApi {
  version(): Promise<string>
  dataFolderWarning(): Promise<string | null>
  settings: {
    get(): Promise<Settings>
    update(patch: Partial<Settings>): Promise<Settings>
  }
  llm: {
    testKey(provider: Provider, apiKey: string): Promise<KeyTestResult>
    hasKey(provider: Provider): Promise<boolean>
    activate(provider: Provider): Promise<boolean>
  }
  /** The UI only ever learns connected/not connected and the account's e-mail; tokens stay in main. */
  chatgpt: {
    signIn(): Promise<ChatGptSignInResult>
    signOut(): Promise<ChatGptSignOutResult>
    status(): Promise<ChatGptStatus>
  }
  vault: {
    list(): Promise<NoteSummary[]>
    read(id: string): Promise<string>
    create(title: string): Promise<string>
    write(id: string, content: string): Promise<void>
    delete(id: string): Promise<void>
    search(query: string): Promise<SearchHit[]>
    hasHistory(id: string): Promise<boolean>
    restorePrevious(id: string): Promise<void>
  }
  chat: {
    send(history: ChatMessage[], rampupModule?: number): Promise<ChatResult>
    upload(name: string, bytes: Uint8Array): Promise<UploadResult>
  }
  actions: {
    confirm(id: string, edited?: ActionPayload): Promise<ActionView>
    discard(id: string): Promise<ActionView>
    /** Confirms the given cards one after the other; failures stay on their card. */
    confirmAll(ids: string[]): Promise<BulkConfirmResult[]>
  }
  tasks: {
    list(includeDone: boolean): Promise<Task[]>
    create(draft: TaskDraft): Promise<Task>
    update(id: number, draft: TaskDraft): Promise<Task>
    complete(id: number): Promise<Task | null>
    delete(id: number): Promise<void>
    dueBuckets(): Promise<DueBuckets>
  }
  voice: {
    transcribe(audio: Uint8Array, mediaType: string): Promise<TranscribeResult>
  }
  calendar: {
    status(): Promise<CalendarStatus>
    login(): Promise<IpcContract['calendar:login']['result']>
    disconnect(): Promise<void>
    list(): Promise<CalendarResult<CalendarInfo[]>>
    week(): Promise<EventsResult>
  }
  /** Read-only .ics subscriptions; credentials go in once and never come back to the UI. */
  feeds: {
    list(): Promise<FeedView[]>
    add(input: FeedInput): Promise<FeedResult>
    update(id: number, patch: { name?: string; enabled?: boolean }): Promise<FeedView>
    remove(id: number): Promise<void>
    refresh(id: number): Promise<FeedView | null>
  }
  briefing: {
    latest(): Promise<BriefingView | null>
    dismiss(id: number): Promise<void>
    runNow(): Promise<BriefingView>
  }
  backup: {
    create(): Promise<BackupAction>
    restore(): Promise<BackupAction>
    chooseFolder(): Promise<BackupStatus>
    status(): Promise<BackupStatus>
  }
  mobile: {
    status(): Promise<MobileStatus>
    setup(): Promise<MobileSetupResult>
    syncNow(): Promise<MobileStatus>
    repair(): Promise<MobileStatus>
    stop(removeCopy: boolean): Promise<MobileStopResult>
    dismissNotices(): Promise<void>
    /** Window focus: syncs if the last attempt is over 30 s old; resolves when Notion changes are in. */
    syncIfStale(): Promise<void>
    /** Opens a fixed official page (or the family's checked Notion database); false when it is not known. */
    openLink(key: MobileLink): Promise<boolean>
    /** Copies the phone instruction, built in main from the saved parent names. */
    copyPrompt(): Promise<void>
  }
  support: {
    copyLog(): Promise<void>
    updateStatus(): Promise<UpdateStatus>
  }
}
