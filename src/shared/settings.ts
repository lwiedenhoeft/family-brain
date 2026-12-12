export const PROVIDERS = ['gemini', 'openai', 'anthropic', 'chatgpt'] as const
export type Provider = (typeof PROVIDERS)[number]
export type Tier = 'fast' | 'reasoning'

export interface Settings {
  provider: Provider
  /** Empty string means "use the provider's default model". */
  models: Record<Provider, Record<Tier, string>>
  crashReports: boolean
  onboardingDone: boolean
  profiles: { a: string; b: string }
  activeProfile: ProfileId
  /** Local writes the user asked for in chat run without a card. Never applies to external actions or uploads. */
  autoApproveLocal: boolean
  calendars: { visible: string[]; writeTo: string | null }
  /** 1-based ids of finished ramp-up modules. */
  rampupDone: number[]
  /** Weekly briefing slot; weekday 0 = Sunday, time HH:MM local. */
  briefing: { weekday: number; time: string }
  autostart: boolean
  trayHintShown: boolean
  /** Folder for the weekly automatic backup; null = off. */
  backupFolder: string | null
  /** Notion data source of the mobile task database; set by the app, never by the renderer. */
  notionDataSource: string | null
  /** Web address of that database (checked to be Notion's); set by the app, never by the renderer. */
  notionDatabaseUrl: string | null
  /** Phone setup guide: chosen app and the family's own checklist. */
  mobileGuide: MobileGuide
  /** "system" follows the OS; "light"/"dark" override it. */
  theme: ThemeMode
}

export type ProfileId = 'a' | 'b' | 'shared'

export const PHONE_APPS = ['claude', 'chatgpt', 'gemini'] as const
export type PhoneApp = (typeof PHONE_APPS)[number]

export interface MobileGuide {
  app: PhoneApp
  partnerShared: boolean
  tested: boolean
  /** The hint under "Aufgaben" was closed for good. */
  dismissedHint: boolean
}

export const THEME_MODES = ['system', 'light', 'dark'] as const
export type ThemeMode = (typeof THEME_MODES)[number]
export const isThemeMode = (v: unknown): v is ThemeMode => (THEME_MODES as readonly unknown[]).includes(v)

export const DEFAULT_SETTINGS: Settings = {
  provider: 'gemini',
  models: {
    gemini: { fast: '', reasoning: '' },
    openai: { fast: '', reasoning: '' },
    anthropic: { fast: '', reasoning: '' },
    chatgpt: { fast: '', reasoning: '' }
  },
  crashReports: false,
  onboardingDone: false,
  profiles: { a: 'Elternteil A', b: 'Elternteil B' },
  activeProfile: 'shared',
  autoApproveLocal: false,
  calendars: { visible: ['primary'], writeTo: 'primary' },
  rampupDone: [],
  briefing: { weekday: 0, time: '18:00' },
  autostart: true,
  trayHintShown: false,
  backupFolder: null,
  notionDataSource: null,
  notionDatabaseUrl: null,
  mobileGuide: { app: 'claude', partnerShared: false, tested: false, dismissedHint: false },
  theme: 'system'
}

export const DEFAULT_MODELS: Record<Provider, Record<Tier, string>> = {
  // `-latest` aliases keep the Gemini default current without app updates.
  gemini: { fast: 'gemini-flash-latest', reasoning: 'gemini-pro-latest' },
  openai: { fast: 'gpt-5.4-mini', reasoning: 'gpt-5.5' },
  anthropic: { fast: 'claude-haiku-5-5', reasoning: 'claude-sonnet-5-5' },
  // From a ChatGPT Plus catalog (Dec 2026); the server itself names gpt-6-luna its faster model.
  chatgpt: { fast: 'gpt-6-luna', reasoning: 'gpt-6.2-sol' }
}

/** Providers without audio input: the mic is disabled (OpenAI excludes transcription from ChatGPT-plan access). */
export const NO_VOICE_PROVIDERS: readonly Provider[] = ['anthropic', 'chatgpt']

export type LlmErrorKind =
  | 'invalid-key'
  | 'quota'
  | 'unavailable'
  | 'unknown'
  | 'no-key'
  // ChatGPT plan: usage window used up, account not allowed, sign-in revoked, model not in the plan.
  | 'plan-quota'
  | 'not-eligible'
  | 'signed-out'
  | 'plan-model'

export type ChatGptStatus = { connected: false } | { connected: true; email: string }
export type ChatGptSignInResult =
  | { ok: true; email: string }
  | { ok: false; reason: LlmErrorKind | 'cancelled' | 'timeout' | 'failed' | 'encryption-unavailable' | 'no-plan-scope' }
export type ChatGptSignOutResult = { revoked: boolean }

/** Where ChatGPT users see and limit what apps use from their plan. */
export const CHATGPT_USAGE_URL = 'https://chatgpt.com/settings/usage'
export type KeyTestResult = { ok: true } | { ok: false; reason: LlmErrorKind | 'encryption-unavailable' }

/** Public privacy policy (site/datenschutz.html on GitHub Pages). */
export const PRIVACY_URL = 'https://lwiedenhoeft.github.io/family-brain/datenschutz.html'
