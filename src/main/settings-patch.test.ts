import { expect, test } from 'vitest'
import { DEFAULT_SETTINGS } from '../shared/settings'
import { InvalidSettingsError, parseSettingsPatch } from './settings-patch'

test.each([
  { provider: 'chatgpt', crashReports: true, onboardingDone: true },
  { models: { ...DEFAULT_SETTINGS.models, openai: { fast: 'gpt-x', reasoning: '' } } },
  { profiles: { a: 'Anna', b: 'Ben' } },
  { activeProfile: 'b' },
  { autoApproveLocal: true, autostart: false },
  { calendars: { visible: ['primary', 'familie@group.calendar.google.com'], writeTo: null } },
  { briefing: { weekday: 5, time: '07:30' } },
  { theme: 'dark' },
  { backupFolder: null },
  { mobileGuide: { app: 'gemini', partnerShared: true, tested: false, dismissedHint: true } }
])('accepts what the settings page sends: %o', (patch) => {
  expect(parseSettingsPatch(patch)).toEqual(patch)
})

test.each([
  ['unknown key', { evil: 1 }],
  ['app-owned key', { notionDataSource: 'ds-1' }],
  ['app-owned key', { rampupDone: [1, 2, 3, 4, 5] }],
  ['app-owned key', { trayHintShown: true }],
  ['app-owned key', { notionDatabaseUrl: 'https://evil.example/p/x' }],
  ['unknown phone app', { mobileGuide: { app: 'siri', partnerShared: false, tested: false, dismissedHint: false } }],
  ['partial phone guide', { mobileGuide: { app: 'claude' } }],
  // A folder is chosen only through the native dialog in main.
  ['backup folder other than off', { backupFolder: '\\\\evil\\share' }],
  ['unknown provider', { provider: 'x' }],
  ['wrong type', { autoApproveLocal: 'yes' }],
  ['unknown theme', { theme: 'blue' }],
  ['invalid briefing slot', { briefing: { weekday: 9, time: '25:00' } }],
  ['duplicate profile names', { profiles: { a: 'Anna', b: 'Anna' } }],
  [
    'model id with a line break',
    { models: { ...DEFAULT_SETTINGS.models, gemini: { fast: 'x\ny', reasoning: '' } } }
  ],
  ['not an object', null]
])('rejects %s', (_, patch) => {
  expect(() => parseSettingsPatch(patch)).toThrow(InvalidSettingsError)
})

test('explicit undefined values are dropped, so no key reaches the store without a value', () => {
  const r = parseSettingsPatch({ provider: undefined, theme: 'dark' })
  expect(r).toEqual({ theme: 'dark' })
  expect('provider' in r).toBe(false)
})
