import { createAnthropic } from '@ai-sdk/anthropic'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { createOpenAI } from '@ai-sdk/openai'
import { APICallError, defaultSettingsMiddleware, generateText, wrapLanguageModel, type LanguageModel } from 'ai'
import { DEFAULT_MODELS, type ChatGptSignInResult, type KeyTestResult, type Provider, type Tier } from '../../shared/settings'
import type { SecretStore } from '../secrets'
import type { SettingsStore } from '../settings'
import { ChatGptSignedOutError, type ChatGptAuth } from './chatgpt-auth'
import { completeText } from './complete'
import { classifyLlmError, reportLlmError } from './errors'

export const keyName = (provider: Provider): string => `llm-key:${provider}`

export type ModelFactory = (provider: Provider, apiKey: string, modelId: string) => LanguageModel

// Pinned: the SDKs otherwise honour ANTHROPIC_BASE_URL / OPENAI_BASE_URL, which would send the family's key elsewhere.
export const PROVIDER_BASE_URLS = {
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com/v1'
} as const

export const createProviderModel: ModelFactory = (provider, apiKey, modelId) => {
  switch (provider) {
    case 'gemini':
      return createGoogleGenerativeAI({ apiKey })(modelId)
    case 'openai':
      return createOpenAI({ apiKey, baseURL: PROVIDER_BASE_URLS.openai })(modelId)
    case 'anthropic':
      return createAnthropic({ apiKey, baseURL: PROVIDER_BASE_URLS.anthropic })(modelId)
    case 'chatgpt':
      throw new Error('The ChatGPT plan uses a sign-in, not a key: use createChatGptModel')
  }
}

/** OpenAI Responses API paid from the user's ChatGPT plan: bearer from the sign-in, `store: false` on every call. */
export function createChatGptModel(accessToken: () => Promise<string>, modelId: string, baseURL: string = PROVIDER_BASE_URLS.openai): LanguageModel {
  const openai = createOpenAI({
    // Placeholder: without it the SDK reads OPENAI_API_KEY and throws when unset; the real token is set per request below.
    apiKey: 'chatgpt-oauth',
    baseURL,
    fetch: async (url, init) => {
      const headers = new Headers(init?.headers)
      headers.set('authorization', `Bearer ${await accessToken()}`)
      return fetch(url, { ...init, headers })
    }
  })
  // The plan route rejects stored responses ("Store must be set to false").
  return wrapLanguageModel({ model: openai.responses(modelId), middleware: defaultSettingsMiddleware({ settings: { providerOptions: { openai: { store: false } } } }) })
}

export function modelIdFor(
  settings: ReturnType<SettingsStore['getAll']>,
  provider: Provider,
  tier: Tier
): string {
  return settings.models[provider][tier] || DEFAULT_MODELS[provider][tier]
}

export class MissingKeyError extends Error {}

export function createLlm(
  settings: SettingsStore,
  secrets: SecretStore,
  factory: ModelFactory = createProviderModel,
  keyTestMs = 20_000,
  chatgpt?: { auth: ChatGptAuth; baseURL?: string }
) {
  const chatgptModel = (modelId: string): LanguageModel => {
    if (!chatgpt?.auth.connected()) throw new ChatGptSignedOutError('not signed in')
    return createChatGptModel(() => chatgpt.auth.accessToken(), modelId, chatgpt.baseURL)
  }
  const hasKey = (provider: Provider): boolean => (provider === 'chatgpt' ? (chatgpt?.auth.connected() ?? false) : secrets.has(keyName(provider)))

  return {
    getModel(tier: Tier): LanguageModel {
      const s = settings.getAll()
      if (s.provider === 'chatgpt') return chatgptModel(modelIdFor(s, 'chatgpt', tier))
      const apiKey = secrets.get(keyName(s.provider))
      if (!apiKey) throw new MissingKeyError(`No key for ${s.provider}`)
      return factory(s.provider, apiKey, modelIdFor(s, s.provider, tier))
    },

    async testAndSaveKey(provider: Provider, apiKey: string): Promise<KeyTestResult> {
      const model = factory(provider, apiKey, modelIdFor(settings.getAll(), provider, 'fast'))
      // 16 is OpenAI's minimum for max_output_tokens; lower values reject valid keys.
      // One deadline for the whole test; a hung provider ends as 'unavailable' ("timeout" in the error).
      const abortSignal = AbortSignal.timeout(keyTestMs)
      const ping = (providerOptions?: {
        google: { thinkingConfig: { thinkingLevel: 'minimal' } }
      }) =>
        generateText({
          model,
          prompt: 'ping',
          maxOutputTokens: 16,
          maxRetries: 0,
          abortSignal,
          providerOptions
        })
      try {
        if (provider !== 'gemini') await ping()
        else {
          // Flash thinks even before "ping"; a model rejecting the option (400, key not judged yet) gets one plain ping.
          await ping({ google: { thinkingConfig: { thinkingLevel: 'minimal' } } }).catch(
            (error: unknown) => {
              if (!(
                APICallError.isInstance(error) &&
                error.statusCode === 400 &&
                classifyLlmError(error) === 'unknown'
              ))
                throw error
              return ping()
            }
          )
        }
      } catch (error) {
        return { ok: false, reason: reportLlmError(error) }
      }
      const saved = secrets.set(keyName(provider), apiKey)
      if (!saved.ok) return saved
      settings.update({ provider })
      return { ok: true }
    },

    hasKey,

    apiKey: (provider: Provider): string | undefined => secrets.get(keyName(provider)),

    /** Switches to a provider whose key is already stored; false if there is none. */
    activate(provider: Provider): boolean {
      if (!hasKey(provider)) return false
      settings.update({ provider })
      return true
    },

    /** Browser sign-in, then one test call; the plan becomes active only if that call works. */
    async chatgptSignIn(openBrowser: (url: string) => void | Promise<void>, timeoutMs?: number): Promise<ChatGptSignInResult> {
      if (!chatgpt) return { ok: false, reason: 'failed' }
      const signedIn = await chatgpt.auth.signIn(openBrowser, timeoutMs)
      if (!signedIn.ok) return signedIn
      try {
        // No maxOutputTokens: the plan route rejects it.
        await completeText({ model: chatgptModel(modelIdFor(settings.getAll(), 'chatgpt', 'fast')), prompt: 'ping', maxRetries: 0, abortSignal: AbortSignal.timeout(keyTestMs) })
      } catch (error) {
        // An account that cannot use its plan here is of no use; leave nothing behind.
        await chatgpt.auth.signOut()
        return { ok: false, reason: reportLlmError(error, 'chatgpt') }
      }
      settings.update({ provider: 'chatgpt' })
      return signedIn
    },

    chatgptStatus: () => chatgpt?.auth.status() ?? { connected: false as const },

    chatgptSignOut: async () => (chatgpt ? chatgpt.auth.signOut() : { revoked: true })
  }
}
