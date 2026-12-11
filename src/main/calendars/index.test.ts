import { expect, test } from 'vitest'
import type { CalendarResult, EventView } from '../../shared/calendar'
import { createCalendarSource, type CalendarSource } from './index'

const ev = (id: string, calendarId: string, start: string, allDay = false): EventView => ({
  id,
  calendarId,
  title: id,
  start,
  end: allDay ? start : start.replace('T10', 'T11'),
  allDay
})
const range: [Date, Date] = [new Date('2027-12-06T00:00:00Z'), new Date('2027-12-13T00:00:00Z')]

const source = (
  google: CalendarResult<EventView[]>,
  feedEvents: EventView[],
  enabled = feedEvents.length > 0
): CalendarSource =>
  createCalendarSource({
    google: async (): Promise<CalendarResult<EventView[]>> => google,
    feeds: { eventsBetween: () => feedEvents, hasEnabled: () => enabled }
  })

test('Google and feed events come back as one list sorted by start', async () => {
  const r = await source(
    { ok: true, value: [ev('elternabend', 'primary', '2027-12-08T10:00:00Z')] },
    [ev('bio', 'ics:1', '2027-12-07', true)]
  ).events(...range)
  expect(r).toEqual({
    ok: true,
    value: [
      ev('bio', 'ics:1', '2027-12-07', true),
      ev('elternabend', 'primary', '2027-12-08T10:00:00Z')
    ]
  })
})

test.each(['disconnected', 'reauth', 'unavailable'] as const)(
  'without Google (%s) feed events still show, with the reason',
  async (reason) => {
    const r = await source({ ok: false, reason }, [ev('bio', 'ics:1', '2027-12-07', true)]).events(
      ...range
    )
    expect(r).toEqual({ ok: true, value: [ev('bio', 'ics:1', '2027-12-07', true)], google: reason })
  }
)

test('an enabled feed with no events this week still counts as a calendar', async () => {
  expect(await source({ ok: false, reason: 'disconnected' }, [], true).events(...range)).toEqual({
    ok: true,
    value: [],
    google: 'disconnected'
  })
})

test('without Google and without feeds the Google problem stays the answer', async () => {
  expect(await source({ ok: false, reason: 'disconnected' }, []).events(...range)).toEqual({
    ok: false,
    reason: 'disconnected'
  })
})
