import { expect, test } from 'vitest'
import { greeting } from './greeting'

const s = { activeProfile: 'a' as const, profiles: { a: 'Anna', b: 'Ben' } }
const at = (h: number): Date => new Date(2026, 11, 10, h, 30)

test('time of day and name', () => {
  expect(greeting(at(8), s)).toBe('Guten Morgen, Anna')
  expect(greeting(at(4), s)).toBe('Gute Nacht, Anna')
  expect(greeting(at(11), s)).toBe('Hallo, Anna')
  expect(greeting(at(18), s)).toBe('Guten Abend, Anna')
  expect(greeting(at(8), { ...s, activeProfile: 'shared' })).toBe('Guten Morgen, ihr beiden')
})
