import { z } from 'zod'
import { validProfileNames } from '../shared/mobile'
import { PHONE_APPS, PROVIDERS, THEME_MODES, type Settings } from '../shared/settings'
import { isValidSlot } from './briefing/schedule'

export class InvalidSettingsError extends Error {}

// Free text that ends up in API requests and the DB: bounded, single line.
// eslint-disable-next-line no-control-regex
const SINGLE_LINE = /^[^\u0000-\u001f]*$/
const line = (max: number): z.ZodString => z.string().max(max).regex(SINGLE_LINE)
const tiers = z.strictObject({ fast: line(200), reasoning: line(200) })

/**
 * What the renderer may change. Keys the app sets itself (rampupDone, trayHintShown, notionDataSource, notionDatabaseUrl)
 * are absent, and a backup folder can only be switched off here; choosing one goes through the native dialog.
 */
const patchSchema = z
  .strictObject({
    provider: z.enum(PROVIDERS),
    models: z.strictObject(
      Object.fromEntries(PROVIDERS.map((p) => [p, tiers])) as Record<
        (typeof PROVIDERS)[number],
        typeof tiers
      >
    ),
    crashReports: z.boolean(),
    onboardingDone: z.boolean(),
    profiles: z.strictObject({ a: line(60), b: line(60) }).refine(validProfileNames),
    activeProfile: z.enum(['a', 'b', 'shared']),
    autoApproveLocal: z.boolean(),
    calendars: z.strictObject({
      visible: z.array(line(300)).max(100),
      writeTo: line(300).nullable()
    }),
    briefing: z.strictObject({ weekday: z.number(), time: z.string() }).refine(isValidSlot),
    autostart: z.boolean(),
    backupFolder: z.null(),
    theme: z.enum(THEME_MODES),
    mobileGuide: z.strictObject({
      app: z.enum(PHONE_APPS),
      partnerShared: z.boolean(),
      tested: z.boolean(),
      dismissedHint: z.boolean()
    })
  })
  .partial()

/** Trust boundary for `settings:update`: throws on anything the settings page would never send. */
export function parseSettingsPatch(patch: unknown): Partial<Settings> {
  const r = patchSchema.safeParse(patch)
  if (!r.success)
    throw new InvalidSettingsError(
      `Invalid settings: ${r.error.issues.map((i) => i.path.join('.') || i.code).join(', ')}`
    )
  // `.partial()` keeps `{ key: undefined }`; it would fail the NOT NULL value and trigger the `'key' in patch` side effects.
  return Object.fromEntries(
    Object.entries(r.data).filter(([, v]) => v !== undefined)
  ) as Partial<Settings>
}
