import type { ErrorEvent } from '@sentry/electron/main'
import { expect, test } from 'vitest'
import { pickIntegrations, scrubEvent, shouldInitCrashReports, stripPath } from './telemetry'

const leaky: ErrorEvent = {
  type: undefined,
  event_id: 'e1',
  message: 'Notiz: Arzttermin Anna Dienstag',
  user: { id: 'anna', email: 'anna@example.org' },
  extra: { note: 'Arzttermin' },
  breadcrumbs: [{ message: 'opened note Arzttermin' }],
  request: { url: 'file:///C:/Users/Anna/x' },
  contexts: { os: { name: 'Windows' }, app: { app_version: '0.1.0' }, device: { name: 'ANNAS-PC' } },
  exception: {
    values: [
      {
        type: 'TypeError',
        value: 'Cannot read Arzttermin of undefined (Bearer at-TOKEN-MARKER)',
        stacktrace: {
          frames: [
            { filename: 'C:\\Users\\Anna\\AppData\\Local\\Programs\\family-brain\\resources\\app.asar\\out\\main\\index.js', lineno: 3, function: 'start' },
            { filename: '/home/anna/secret/thing.js', lineno: 1 }
          ]
        }
      }
    ]
  }
}

test('scrubbed event contains no personal content', () => {
  const json = JSON.stringify(scrubEvent(leaky, 'gemini'))
  for (const forbidden of ['Anna', 'anna', 'Arzttermin', 'ANNAS-PC', 'example.org', 'secret', 'at-TOKEN-MARKER']) {
    expect(json).not.toContain(forbidden)
  }
})

test('keeps technical fields', () => {
  const e = scrubEvent(leaky, 'gemini')
  expect(e.exception?.values?.[0]?.type).toBe('TypeError')
  expect(e.exception?.values?.[0]?.stacktrace?.frames?.[0]).toMatchObject({ filename: 'app:///out/main/index.js', lineno: 3, function: 'start' })
  expect(e.contexts?.os).toEqual({ name: 'Windows' })
  expect(e.tags).toEqual({ llm_provider: 'gemini' })
})

test.each([
  ['/opt/Family Brain/resources/app.asar/out/main/index.js', 'app:///out/main/index.js'],
  ['C:\\Program Files\\Family Brain\\resources\\app.asar\\out\\main\\index.js', 'app:///out/main/index.js'],
  ['/home/lars/dev/family-brain/out/main/index.js', 'app:///out/main/index.js'],
  ['app:///out/main/index.js', 'app:///out/main/index.js'],
  ['app:///main/index.js', 'app:///main/index.js'],
  ['C:\\Users\\Bob\\file.js', 'file.js']
])('stripPath %s', (input, expected) => {
  expect(stripPath(input)).toBe(expected)
  // Sentry may normalize a frame before scrubbing; a second pass must not change it.
  expect(stripPath(stripPath(input))).toBe(expected)
})

test('no init without consent or DSN', () => {
  expect(shouldInitCrashReports({ consent: false, dsn: 'https://x' })).toBe(false)
  expect(shouldInitCrashReports({ consent: true, dsn: undefined })).toBe(false)
  expect(shouldInitCrashReports({ consent: true, dsn: 'https://x' })).toBe(true)
})

test('drops minidump, session and renderer integrations', () => {
  const names = ['OnUncaughtException', 'SentryMinidump', 'ElectronMinidump', 'MainProcessSession', 'PreloadInjection', 'Screenshots', 'ElectronBreadcrumbs', 'ElectronNet', 'LinkedErrors']
  expect(pickIntegrations(names.map((name) => ({ name }))).map((i) => i.name)).toEqual(['OnUncaughtException', 'LinkedErrors'])
})

test('keeps only scrubbed sourcemap debug_meta entries', () => {
  const withMaps: ErrorEvent = {
    ...leaky,
    debug_meta: {
      images: [
        { type: 'sourcemap', debug_id: 'abc-123', code_file: '/home/anna/app.asar/out/main/index.js' },
        { type: 'macho', debug_id: 'drop-me', code_file: '/Users/Anna/native.dylib' } as never
      ]
    }
  }
  const scrubbed = scrubEvent(withMaps, 'gemini')
  expect(scrubbed.debug_meta).toEqual({
    images: [{ type: 'sourcemap', debug_id: 'abc-123', code_file: 'app:///out/main/index.js' }]
  })
  expect(JSON.stringify(scrubbed)).not.toContain('Anna')
  expect(JSON.stringify(scrubbed)).not.toContain('anna')
})

test('frame filename and sourcemap code_file match after scrubbing', () => {
  // NormalizePaths rewrites frame.filename, while debug_meta keeps the absolute abs_path.
  const event: ErrorEvent = {
    ...leaky,
    exception: {
      values: [{ type: 'TypeError', stacktrace: { frames: [{ filename: 'app:///out/main/index.js', lineno: 3 }] } }]
    },
    debug_meta: {
      images: [{ type: 'sourcemap', debug_id: 'abc-123', code_file: '/opt/Family Brain/resources/app.asar/out/main/index.js' }]
    }
  }
  const scrubbed = scrubEvent(event, 'gemini')
  expect(scrubbed.exception?.values?.[0]?.stacktrace?.frames?.[0]?.filename).toBe(scrubbed.debug_meta?.images?.[0]?.code_file)
})
