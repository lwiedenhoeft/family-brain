import { expect, test } from 'vitest'
import { isDue, lastScheduledBefore } from './schedule'

const sun18 = { weekday: 0, time: '18:00' }
// 2026-12-13 is a Sunday.
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m)

test('last slot before now', () => {
  expect(lastScheduledBefore(at(13, 18, 0), sun18)).toEqual(at(13, 18))
  expect(lastScheduledBefore(at(13, 17, 59), sun18)).toEqual(at(6, 18))
  expect(lastScheduledBefore(at(15, 9), sun18)).toEqual(at(13, 18))
})

test('on time', () => {
  expect(isDue(at(13, 18, 1), at(6, 18, 1), sun18)).toBe(true)
})

test('computer was off for weeks: due once, then done', () => {
  expect(isDue(at(29, 9), at(1, 10), sun18)).toBe(true)
  expect(isDue(at(29, 9, 5), at(29, 9), sun18)).toBe(false)
})

test('already done this week', () => {
  expect(isDue(at(14, 8), at(13, 18, 2), sun18)).toBe(false)
})

test('never run is due', () => {
  expect(isDue(at(9, 12), null, sun18)).toBe(true)
})

test('DST change week keeps local time', () => {
  // 2027-03-28 is a Sunday with the spring-forward switch in Europe.
  expect(lastScheduledBefore(new Date(2027, 2, 29, 9), sun18)).toEqual(new Date(2027, 2, 28, 18))
})
