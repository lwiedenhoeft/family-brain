import { APICallError } from 'ai'
import type { LlmErrorKind } from '../../shared/settings'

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
    if (status === 429) return 'quota'
    if (status === undefined || status >= 500) return 'unavailable'
    return 'unknown'
  }
  const text =
    error instanceof Error
      ? `${error.message} ${String((error as { cause?: unknown }).cause ?? '')}`
      : String(error)
  return NETWORK.test(text) ? 'unavailable' : 'unknown'
}
