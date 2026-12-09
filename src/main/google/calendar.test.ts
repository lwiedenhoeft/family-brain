import { expect, test } from 'vitest'
import { createFakeCalendar, endOf, isAuthError } from './calendar'

test.each([
  [{ response: { data: { error: 'invalid_grant' } } }, true],
  [{ response: { status: 401 } }, true],
  [{ code: 401 }, true],
  [new Error('invalid_grant: Token has been expired or revoked.'), true],
  [{ response: { status: 500 } }, false],
  [new Error('fetch failed'), false]
])('isAuthError %#', (error, expected) => {
  expect(isAuthError(error)).toBe(expected)
})

test('end defaults: +1 hour, all-day next day', () => {
  expect(endOf({ title: 'x', start: '2026-12-10T15:00:00.000Z', allDay: false })).toBe('2026-12-10T16:00:00.000Z')
  expect(endOf({ title: 'x', start: '2026-12-31', allDay: true })).toBe('2027-01-01')
})

test('fake calendar filters by calendar and range', async () => {
  const cal = createFakeCalendar()
  await cal.createEvent('primary', { title: 'Elternabend', start: '2026-12-10T15:00:00.000Z', allDay: false })
  await cal.createEvent('familie', { title: 'Oma', start: '2026-12-11', allDay: true })
  await cal.createEvent('primary', { title: 'Später', start: '2027-02-01T10:00:00.000Z', allDay: false })
  const list = await cal.listEvents(['primary'], '2026-12-09T00:00:00.000Z', '2026-12-16T00:00:00.000Z')
  expect(list.map((e) => e.title)).toEqual(['Elternabend'])
})
