import { expect, test } from 'vitest'
import type { EventView } from '../../shared/calendar'
import { createFakeCalendar, endOf, isAuthError, mergeEventLists } from './calendar'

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

test('one failing calendar does not hide the others; auth errors and total failure still throw', () => {
  const ok = (title: string, start: string): PromiseSettledResult<EventView[]> => ({
    status: 'fulfilled',
    value: [{ id: title, calendarId: 'c', title, start, end: start, allDay: true }]
  })
  const gone: PromiseSettledResult<EventView[]> = { status: 'rejected', reason: { response: { status: 404 } } }
  const expired: PromiseSettledResult<EventView[]> = { status: 'rejected', reason: { response: { status: 401 } } }
  expect(mergeEventLists([ok('b', '2026-12-11'), gone, ok('a', '2026-12-10')]).map((e) => e.title)).toEqual(['a', 'b'])
  expect(() => mergeEventLists([ok('a', '2026-12-10'), expired])).toThrow()
  expect(() => mergeEventLists([gone])).toThrow()
  expect(mergeEventLists([])).toEqual([])
})

test('events sort by actual time across UTC offsets', () => {
  const ev = (title: string, start: string): EventView => ({ id: title, calendarId: 'c', title, start, end: start, allDay: false })
  const sorted = mergeEventLists([{ status: 'fulfilled', value: [ev('09:30 UTC', '2026-12-10T10:30:00+01:00'), ev('10:00 UTC', '2026-12-10T10:00:00Z')] }])
  expect(sorted.map((e) => e.title)).toEqual(['09:30 UTC', '10:00 UTC'])
})
