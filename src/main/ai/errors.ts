import { APICallError } from 'ai'
import type { LlmErrorKind } from '../../shared/settings'
import { log } from '../log'

const NETWORK =
  /fetch failed|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|ECONNRESET|EAI_AGAIN|network|timeout/i

// `||`, not `??`: an empty body must fall back to the message.
const reasonOf = (error: APICallError): string => error.responseBody || error.message

export function classifyLlmError(error: unknown): LlmErrorKind {
  if (APICallError.isInstance(error)) {
    const status = error.statusCode
    // Gemini rejects bad keys with 400 instead of 401.
    if (
      status === 401 ||
      status === 403 ||
      /API_KEY_INVALID|invalid api key/i.test(reasonOf(error))
    ) {
      return 'invalid-key'
    }
    // Anthropic answers an empty prepaid balance with 400 "credit balance is too low".
    if (status === 429 || /credit balance|insufficient_quota/i.test(reasonOf(error))) return 'quota'
    if (status === undefined || status >= 500) return 'unavailable'
    return 'unknown'
  }
  return NETWORK.test(textOf(error)) ? 'unavailable' : 'unknown'
}

const textOf = (error: unknown): string =>
  error instanceof Error
    ? `${error.message} ${String((error as { cause?: unknown }).cause ?? '')}`
    : String(error)

/** Classifies a final failure; an unknown one is logged, since the UI can only say "check the model name". */
export function reportLlmError(error: unknown): LlmErrorKind {
  const kind = classifyLlmError(error)
  // Known kinds have their own UI message; the kind alone (no body) still tells a support log what the user saw.
  if (kind !== 'unknown') log.info(`LLM call failed: ${kind}`)
  else {
    const reason = APICallError.isInstance(error)
      ? `${error.statusCode}: ${reasonOf(error)}`
      : textOf(error)
    // Users mail the log via "Log kopieren": one line each, no key-looking query parameters.
    log.warn(
      `LLM call failed with ${reason
        .replace(/\s+/g, ' ')
        .replace(/([?&]key=)[^&\s"]+/gi, '$1***')
        // ChatGPT sign-in: access tokens and ID tokens must not end up in a mailed log either.
        .replace(/(Bearer\s+)[^\s"',]+/gi, '$1***')
        .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '***')
        .slice(0, 500)}`
    )
  }
  return kind
}
