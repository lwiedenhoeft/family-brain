export const PROVIDERS = ['gemini', 'openai', 'anthropic'] as const
export type Provider = (typeof PROVIDERS)[number]
export type Tier = 'fast' | 'reasoning'

export interface Settings {
  provider: Provider
  /** Empty string means "use the provider's default model". */
  models: Record<Provider, Record<Tier, string>>
  crashReports: boolean
  onboardingDone: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  provider: 'gemini',
  models: {
    gemini: { fast: '', reasoning: '' },
    openai: { fast: '', reasoning: '' },
    anthropic: { fast: '', reasoning: '' }
  },
  crashReports: false,
  onboardingDone: false
}

export const DEFAULT_MODELS: Record<Provider, Record<Tier, string>> = {
  // `-latest` aliases keep the Gemini default current without app updates.
  gemini: { fast: 'gemini-flash-latest', reasoning: 'gemini-pro-latest' },
  openai: { fast: 'gpt-5.4-mini', reasoning: 'gpt-5.5' },
  anthropic: { fast: 'claude-haiku-5-5', reasoning: 'claude-sonnet-5-5' }
}

export type LlmErrorKind = 'invalid-key' | 'quota' | 'unavailable' | 'unknown'
export type KeyTestResult = { ok: true } | { ok: false; reason: LlmErrorKind | 'encryption-unavailable' }
