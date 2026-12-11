import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

const appCss = readFileSync(join(__dirname, 'main.css'), 'utf8')
const siteCss = readFileSync(join(__dirname, '../../../../site/style.css'), 'utf8')

/** Hex tokens of one CSS block; dark values override light ones. */
function tokens(css: string, blockStart: RegExp): Record<string, string> {
  const start = css.search(blockStart)
  if (start < 0) throw new Error(`block ${blockStart} not found`)
  const block = css.slice(start, css.indexOf('}', start))
  const out: Record<string, string> = {}
  for (const m of block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/gi))
    out[m[1]!] = m[2]!.toLowerCase()
  return out
}

const appLight = tokens(appCss, /^:root \{/m)
const appDark = { ...appLight, ...tokens(appCss, /^:root\.dark \{/m) }
const siteLight = tokens(siteCss, /^:root \{/m)
const siteDark = { ...siteLight, ...tokens(siteCss, /^ {2}:root \{/m) }

// WCAG 2.x relative luminance and contrast ratio.
const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

// Text token on surface token: every pairing the UI actually renders.
const SURFACES = ['background', 'card', 'popover', 'sidebar']
const PAIRS: [string, string][] = [
  ...SURFACES.map((s): [string, string] => ['foreground', s]),
  ['foreground', 'muted'],
  ['foreground', 'accent'],
  ...['background', 'card', 'muted'].map((s): [string, string] => ['muted-foreground', s]),
  ['primary-foreground', 'primary'],
  ['destructive-foreground', 'destructive'],
  ['primary', 'background'],
  ['primary', 'card'],
  // Active nav item and selected note.
  ['primary', 'accent'],
  // Alert variant="warning" body text.
  ['foreground', 'warning-soft'],
  // Task metadata on member-tinted rows.
  ...['member-a-soft', 'member-b-soft', 'member-shared-soft'].map((s): [string, string] => [
    'muted-foreground',
    s
  ]),
  ...['destructive', 'warning', 'success'].flatMap((t): [string, string][] => [
    [t, `${t}-soft`],
    [t, 'card'],
    [t, 'background']
  ]),
  ...['member-a', 'member-b', 'member-shared'].flatMap((m): [string, string][] => [
    [m, `${m}-soft`],
    [m, 'card']
  ]),
  ...[1, 2, 3, 4].map((n): [string, string] => [`cal-${n}`, `cal-${n}-soft`])
]

describe.each([
  ['light', appLight],
  ['dark', appDark]
])('app tokens (%s)', (_, t) => {
  test('core tokens are defined, including popover', () => {
    for (const name of [
      'background',
      'foreground',
      'card',
      'popover',
      'sidebar',
      'muted',
      'muted-foreground',
      'primary',
      'primary-foreground',
      'border',
      'input',
      'ring',
      'destructive',
      'warning',
      'success'
    ])
      expect(t[name], name).toMatch(/^#[0-9a-f]{6}$/)
  })

  test.each(PAIRS)('%s on %s reaches WCAG AA 4.5:1', (fg, bg) => {
    expect(t[fg], fg).toBeDefined()
    expect(t[bg], bg).toBeDefined()
    expect(contrast(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(4.5)
  })
})

test('every app token is also mapped into Tailwind', () => {
  for (const name of Object.keys(appLight)) {
    if (name === 'radius') continue
    expect(appCss, name).toContain(`--color-${name}: var(--${name})`)
  }
})

describe.each([
  ['light', siteLight, appLight],
  ['dark', siteDark, appDark]
])('website matches the app (%s)', (_, site, app) => {
  test.each([
    ['bg', 'background'],
    ['fg', 'foreground'],
    ['muted', 'muted-foreground'],
    ['accent', 'primary'],
    ['accent-fg', 'primary-foreground'],
    ['line', 'border'],
    ['card', 'card'],
    ['warning', 'warning'],
    ['warning-soft', 'warning-soft']
  ])('--%s equals app --%s', (s, a) => {
    expect(site[s]).toBe(app[a])
  })

  test('website text pairs reach 4.5:1', () => {
    expect(contrast(site.fg!, site.bg!)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(site.muted!, site.bg!)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(site.accent!, site.bg!)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(site['accent-fg']!, site.accent!)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(site.fg!, site['warning-soft']!)).toBeGreaterThanOrEqual(4.5)
  })
})

test('the website loads nothing from other hosts', () => {
  for (const file of ['index.html', 'datenschutz.html', 'impressum.html']) {
    const html = readFileSync(join(__dirname, '../../../../site', file), 'utf8')
    // Links to other sites are fine; anything the browser fetches by itself is not.
    expect(html, file).not.toMatch(/<(link|script|img|iframe|source)\b[^>]*(href|src)=["']https?:/i)
  }
  expect(siteCss).not.toMatch(/url\(|@import/)
})
