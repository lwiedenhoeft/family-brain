import { createOpenAI } from '@ai-sdk/openai'
import { generateText, transcribe, type LanguageModel } from 'ai'
import type { Provider } from '../../shared/settings'
import type { TranscribeResult } from '../../shared/voice'
import { MissingKeyError } from './index'
import { classifyLlmError } from './errors'

export interface TranscribeDeps {
  provider: () => Provider
  apiKey: (provider: Provider) => string | undefined
  /** Fast-tier chat model of the active provider (Gemini path). */
  getModel: () => LanguageModel
  /** Override for tests: replaces the OpenAI transcription call. */
  openaiTranscribe?: (apiKey: string, audio: Uint8Array) => Promise<string>
}

const MAX_AUDIO_BYTES = 20 * 1024 * 1024

const defaultOpenAi = async (apiKey: string, audio: Uint8Array): Promise<string> =>
  (await transcribe({ model: createOpenAI({ apiKey }).transcription('gpt-4o-mini-transcribe'), audio, maxRetries: 0 })).text

/** Audio goes only to the active provider; Anthropic has no audio input, the UI disables the mic for it. */
export async function transcribeAudio(deps: TranscribeDeps, audio: Uint8Array, mediaType: string): Promise<TranscribeResult> {
  if (audio.byteLength === 0 || audio.byteLength > MAX_AUDIO_BYTES) return { ok: false, reason: 'unknown' }
  const provider = deps.provider()
  try {
    if (provider === 'anthropic') return { ok: false, reason: 'unsupported' }
    if (provider === 'openai') {
      const key = deps.apiKey('openai')
      if (!key) return { ok: false, reason: 'no-key' }
      return { ok: true, text: (await (deps.openaiTranscribe ?? defaultOpenAi)(key, audio)).trim() }
    }
    const result = await generateText({
      model: deps.getModel(),
      maxRetries: 0,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Schreibe nur den gesprochenen Text dieser Aufnahme wörtlich auf Deutsch auf, ohne Kommentar.' },
            { type: 'file', data: audio, mediaType }
          ]
        }
      ]
    })
    return { ok: true, text: result.text.trim() }
  } catch (error) {
    if (error instanceof MissingKeyError) return { ok: false, reason: 'no-key' }
    return { ok: false, reason: classifyLlmError(error) }
  }
}
