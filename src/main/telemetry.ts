import type { ErrorEvent } from '@sentry/electron/main'

// Allowlist: everything not rebuilt here is dropped, so a new Sentry field can never leak content.
export function scrubEvent(event: ErrorEvent, llmProvider: string): ErrorEvent {
  const mapImages = event.debug_meta?.images
    ?.filter((img) => img.type === 'sourcemap')
    .map((img) => ({
      type: 'sourcemap' as const,
      debug_id: img.debug_id,
      code_file: img.code_file && stripPath(img.code_file)
    }))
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
    ...(mapImages?.length ? { debug_meta: { images: mapImages } } : {}),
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
  // Idempotent: frames arrive already normalized by Sentry, debug_meta keeps the absolute path; both must end up equal.
  if (normalized.startsWith('app:///')) return normalized
  const inApp = normalized.match(/app\.asar\/(.*)$/) ?? normalized.match(/.*\/(out\/.*)$/)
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

/**
 * Allowlist of Sentry integrations. Everything else stays off: minidumps (raw memory and paths as
 * attachments that bypass beforeSend), sessions (usage data on every exit), renderer and breadcrumb hooks.
 */
export const ALLOWED_INTEGRATIONS = new Set([
  'OnUncaughtException',
  'OnUnhandledRejection',
  'LinkedErrors',
  'Dedupe',
  'FunctionToString',
  'InboundFilters',
  'NormalizePaths',
  'ElectronContext'
])

export function pickIntegrations<T extends { name: string }>(defaults: T[]): T[] {
  return defaults.filter((i) => ALLOWED_INTEGRATIONS.has(i.name))
}

export async function initCrashReports(options: CrashReportOptions): Promise<boolean> {
  if (!shouldInitCrashReports(options)) return false
  const Sentry = await import('@sentry/electron/main')
  Sentry.init({
    dsn: options.dsn,
    release: options.release,
    // Protocol mode must register before app ready; we init after ready and only report from main.
    ipcMode: Sentry.IPCMode.Classic,
    integrations: pickIntegrations,
    tracesSampleRate: 0,
    maxBreadcrumbs: 0,
    beforeSend: (event) => scrubEvent(event, options.getProvider())
  })
  return true
}
