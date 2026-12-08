import { expect, test } from 'vitest'
import { addDays, isDay, localToday, nextDue } from './dates'

test('every 2 weeks counts from completion', () => {
  expect(nextDue({ kind: 'weeks', n: 2 }, '2026-12-01', '2026-12-05')).toBe('2026-12-19')
})

test('daily counts from completion', () => {
  expect(nextDue({ kind: 'daily' }, '2026-12-01', '2026-12-05')).toBe('2026-12-06')
})

test('weekly on Tuesday counts from the plan', () => {
  // 2026-12-01 is a Tuesday
  expect(nextDue({ kind: 'weekday', day: 2 }, '2026-12-01', '2026-12-03')).toBe('2026-12-08')
})

test('weekday without due date starts after completion', () => {
  expect(nextDue({ kind: 'weekday', day: 5 }, null, '2026-12-09')).toBe('2026-12-11')
})

test.each([
  ['2026-01-31', 31, '2026-02-28'],
  ['2028-01-31', 31, '2028-02-29'],
  ['2026-12-01', 1, '2027-01-01'],
  ['2026-03-15', 15, '2026-04-15']
])('monthly from %s on day %s → %s', (planned, day, expected) => {
  expect(nextDue({ kind: 'monthday', day }, planned, '2026-12-09')).toBe(expected)
})

test('DST weekend does not shift days', () => {
  expect(addDays('2026-03-28', 1)).toBe('2026-03-29')
  expect(addDays('2026-03-29', 1)).toBe('2026-03-30')
  expect(addDays('2026-10-24', 7)).toBe('2026-10-31')
})

test('isDay validates real dates', () => {
  expect(isDay('2026-02-28')).toBe(true)
  expect(isDay('2026-02-30')).toBe(false)
  expect(isDay('morgen')).toBe(false)
})

test('localToday uses local calendar day', () => {
  expect(localToday(new Date(2026, 11, 9, 23, 59))).toBe('2026-12-09')
})
