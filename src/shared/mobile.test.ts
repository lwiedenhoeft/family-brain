import { expect, test } from 'vitest'
import { buildMobilePrompt } from './mobile'

test('the phone instruction names the database, both parents, "Gemeinsam" and the confirm rule', () => {
  const text = buildMobilePrompt({ a: 'Anna', b: 'Ben' })
  for (const part of ['Family Brain – Aufgaben', 'Anna', 'Ben', 'Gemeinsam'])
    expect(text).toContain(part)
  expect(text).toMatch(/vor jeder Änderung/i)
  // Short enough for a project instruction field, and plain text.
  expect(text.length).toBeLessThan(900)
  expect(text).not.toMatch(/[<>]/)
})

test('surrounding spaces in names do not end up in the instruction', () => {
  expect(buildMobilePrompt({ a: '  Anna ', b: 'Ben' })).toContain('„Anna“')
})
