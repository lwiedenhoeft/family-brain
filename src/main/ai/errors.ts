import { APICallError } from 'ai'
import type { LlmErrorKind } from '../../shared/settings'
import { log } from '../log'

const NETWORK =
  /fetch failed|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|ECONNRESET|EAI_AGAIN|network|timeout/i

export function classifyLlmError(error: unknown): LlmErrorKind {
  if (APICallError.isInstance(error)) {
    const status = error.statusCode
    // Gemini rejects bad keys with 400 instead of 401.
    if (
      status === 401 ||
      status === 403 ||
      /API_KEY_INVALID|invalid api key/i.test(error.responseBody ?? error.message)
    ) {
      return 'invalid-key'
    }
    // Anthropic answers an empty prepaid balance with 400 "credit balance is too low".
    if (status === 429 || /credit balance|insufficient_quota/i.test(error.responseBody ?? error.message)) return 'quota'
    if (status === undefined || status >= 500) return 'unavailable'
    // The UI can only say "check the model name"; the provider's own reason goes to the log for support.
    log.warn(`LLM call failed with ${status}: ${(error.responseBody ?? error.message).slice(0, 500)}`)
    return 'unknown'
  }
  const text =
    error instanceof Error
      ? `${error.message} ${String((error as { cause?: unknown }).cause ?? '')}`
      : String(error)
  if (NETWORK.test(text)) return 'unavailable'
  log.warn(`LLM call failed: ${text.slice(0, 500)}`)
  return 'unknown'
}
