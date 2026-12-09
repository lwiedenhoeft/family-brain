export const PROVIDERS = ['gemini', 'openai', 'anthropic'] as const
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
}

export type ProfileId = 'a' | 'b' | 'shared'

export const DEFAULT_SETTINGS: Settings = {
  provider: 'gemini',
  models: {
    gemini: { fast: '', reasoning: '' },
    openai: { fast: '', reasoning: '' },
    anthropic: { fast: '', reasoning: '' }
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
  notionDataSource: null
}

export const DEFAULT_MODELS: Record<Provider, Record<Tier, string>> = {
  // `-latest` aliases keep the Gemini default current without app updates.
  gemini: { fast: 'gemini-flash-latest', reasoning: 'gemini-pro-latest' },
  openai: { fast: 'gpt-5.4-mini', reasoning: 'gpt-5.5' },
  anthropic: { fast: 'claude-haiku-5-5', reasoning: 'claude-sonnet-5-5' }
}

export type LlmErrorKind = 'invalid-key' | 'quota' | 'unavailable' | 'unknown' | 'no-key'
export type KeyTestResult = { ok: true } | { ok: false; reason: LlmErrorKind | 'encryption-unavailable' }

/** Public privacy policy (site/datenschutz.html on GitHub Pages). */
export const PRIVACY_URL = 'https://lwiedenhoeft.github.io/family-brain/datenschutz.html'
