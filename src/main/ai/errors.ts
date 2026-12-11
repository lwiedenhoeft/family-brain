import { APICallError } from 'ai'
import type { LlmErrorKind, Provider } from '../../shared/settings'
import { log } from '../log'
import { ChatGptSignedOutError, ChatGptUnavailableError } from './chatgpt-auth'

const NETWORK =
  /fetch failed|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|ECONNRESET|EAI_AGAIN|network|timeout/i

// `||`, not `??`: an empty body must fall back to the message.
const reasonOf = (error: APICallError): string => error.responseBody || error.message

const PLAN_CODES: Record<string, LlmErrorKind> = {
  subscription_sharing_usage_limit_exceeded: 'plan-quota',
  subscription_sharing_user_not_eligible: 'not-eligible',
  subscription_sharing_invalid_user: 'signed-out',
  subscription_sharing_usage_unavailable: 'unavailable',
  subscription_sharing_user_unavailable: 'unavailable'
}

// The plan route sends its error code in a stream event (HTTP 200, reported by the SDK as 400) or in the body.
function planErrorOf(error: APICallError): { code?: string; param?: string | null } {
  const fromData = (error.data as { error?: { code?: string; param?: string | null } } | undefined)?.error
  if (fromData?.code) return fromData
  try {
    return (JSON.parse(error.responseBody ?? '') as { error?: { code?: string; param?: string | null } }).error ?? {}
  } catch {
    return {}
  }
}

function classifyChatGpt(error: APICallError): LlmErrorKind {
  const { code, param } = planErrorOf(error)
  if (code === 'subscription_sharing_unsupported_capability') return param === 'model' ? 'plan-model' : 'unknown'
  if (code) return PLAN_CODES[code] ?? 'unknown'
  // Before a stream opens the route may answer only `{"detail": …}`: the status is all there is.
  const status = error.statusCode
  if (status === 401) return 'signed-out'
  if (status === 403) return 'not-eligible'
  if (status === 429) return 'plan-quota'
  if (status === undefined || status >= 500) return 'unavailable'
  return 'unknown'
}

export function classifyLlmError(error: unknown, provider?: Provider): LlmErrorKind {
  if (error instanceof ChatGptSignedOutError) return 'signed-out'
  if (error instanceof ChatGptUnavailableError) return 'unavailable'
  if (provider === 'chatgpt' && APICallError.isInstance(error)) return classifyChatGpt(error)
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
export function reportLlmError(error: unknown, provider?: Provider): LlmErrorKind {
  const kind = classifyLlmError(error, provider)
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
