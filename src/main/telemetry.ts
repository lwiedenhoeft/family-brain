import type { ErrorEvent } from '@sentry/electron/main'

// Allowlist: everything not rebuilt here is dropped, so a new Sentry field can never leak content.
export function scrubEvent(event: ErrorEvent, llmProvider: string): ErrorEvent {
  return {
    type: event.type,
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    level: event.level,
    release: event.release,
    environment: event.environment,
    contexts: { os: event.contexts?.os, app: event.contexts?.app },
    tags: { llm_provider: llmProvider },
    exception: {
      values: event.exception?.values?.map((ex) => ({
        type: ex.type,
        mechanism: ex.mechanism,
        stacktrace: ex.stacktrace && {
          frames: ex.stacktrace.frames?.map((f) => ({
            function: f.function,
            lineno: f.lineno,
            colno: f.colno,
            in_app: f.in_app,
            filename: f.filename && stripPath(f.filename)
          }))
        }
      }))
    }
  }
}

/** Keeps the path below the app bundle; anything else collapses to the file name (drops user names). */
export function stripPath(path: string): string {
  const normalized = path.replace(/\\/g, '/')
  const inApp = normalized.match(/(?:app\.asar|\/out)\/(.*)$/)
  if (inApp) return `app:///${inApp[1]}`
  return normalized.split('/').pop() ?? ''
}

export interface CrashReportOptions {
  consent: boolean
  dsn: string | undefined
  release: string
  getProvider: () => string
}

export function shouldInitCrashReports({ consent, dsn }: Pick<CrashReportOptions, 'consent' | 'dsn'>): boolean {
  return consent && Boolean(dsn)
}

export async function initCrashReports(options: CrashReportOptions): Promise<boolean> {
  if (!shouldInitCrashReports(options)) return false
  const Sentry = await import('@sentry/electron/main')
  Sentry.init({
    dsn: options.dsn,
    release: options.release,
    tracesSampleRate: 0,
    maxBreadcrumbs: 0,
    // sendDefaultPii defaults to false in this SDK; beforeSend is the real guard.
    beforeSend: (event) => scrubEvent(event, options.getProvider())
  })
  return true
}
