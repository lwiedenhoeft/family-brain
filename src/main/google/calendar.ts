import { calendar_v3 } from '@googleapis/calendar'
import type { OAuth2Client } from 'google-auth-library'
import type { CalendarInfo, EventDraft, EventView } from '../../shared/calendar'
import { addDays } from '../tasks/dates'

export class CalendarAuthError extends Error {}

export interface CalendarApi {
  listCalendars(): Promise<CalendarInfo[]>
  listEvents(calendarIds: string[], from: string, to: string): Promise<EventView[]>
  createEvent(calendarId: string, draft: EventDraft): Promise<EventView>
}

/** Expired or revoked grants surface as invalid_grant or 401; the user has to log in again. */
export function isAuthError(error: unknown): boolean {
  const e = error as { code?: number | string; status?: number; response?: { status?: number; data?: { error?: string } }; message?: string }
  return (
    e?.response?.data?.error === 'invalid_grant' ||
    e?.response?.status === 401 ||
    e?.status === 401 ||
    e?.code === 401 ||
    /invalid_grant/.test(e?.message ?? '')
  )
}

export function endOf(draft: EventDraft): string {
  if (draft.end) return draft.end
  // All-day end is exclusive in Google; timed events default to one hour.
  if (draft.allDay) return addDays(draft.start, 1)
  return new Date(new Date(draft.start).getTime() + 60 * 60_000).toISOString()
}

const toView = (calendarId: string, e: calendar_v3.Schema$Event): EventView => ({
  id: e.id ?? '',
  calendarId,
  title: e.summary ?? '(ohne Titel)',
  start: e.start?.dateTime ?? e.start?.date ?? '',
  end: e.end?.dateTime ?? e.end?.date ?? '',
  allDay: !e.start?.dateTime
})

export function createGoogleCalendar(auth: OAuth2Client): CalendarApi {
  const api = new calendar_v3.Calendar({ auth })
  const wrap = async <T>(fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn()
    } catch (error) {
      if (isAuthError(error)) throw new CalendarAuthError('Google authorization expired')
      throw error
    }
  }
  return {
    listCalendars: () =>
      wrap(async () => {
        const { data } = await api.calendarList.list({ minAccessRole: 'reader' })
        return (data.items ?? []).map((c) => ({ id: c.id ?? '', name: c.summaryOverride ?? c.summary ?? c.id ?? '', primary: !!c.primary }))
      }),
    listEvents: (calendarIds, from, to) =>
      wrap(async () => {
        const lists = await Promise.all(
          calendarIds.map(async (id) => {
            const { data } = await api.events.list({ calendarId: id, timeMin: from, timeMax: to, singleEvents: true, orderBy: 'startTime', maxResults: 250 })
            return (data.items ?? []).filter((e) => e.status !== 'cancelled').map((e) => toView(id, e))
          })
        )
        return lists.flat().sort((a, b) => a.start.localeCompare(b.start))
      }),
    createEvent: (calendarId, draft) =>
      wrap(async () => {
        const end = endOf(draft)
        const requestBody: calendar_v3.Schema$Event = draft.allDay
          ? { summary: draft.title, start: { date: draft.start }, end: { date: end } }
          : { summary: draft.title, start: { dateTime: draft.start }, end: { dateTime: end } }
        const { data } = await api.events.insert({ calendarId, requestBody })
        return toView(calendarId, data)
      })
  }
}

/** In-memory calendar for tests and E2E runs; never used in packaged builds. */
export function createFakeCalendar(seed: EventView[] = []): CalendarApi & { events: EventView[] } {
  const events = [...seed]
  return {
    events,
    listCalendars: async () => [
      { id: 'primary', name: 'Mein Kalender', primary: true },
      { id: 'familie', name: 'Familie', primary: false }
    ],
    listEvents: async (ids, from, to) =>
      events.filter((e) => ids.includes(e.calendarId) && e.end > from && e.start < to).sort((a, b) => a.start.localeCompare(b.start)),
    createEvent: async (calendarId, draft) => {
      const e = { id: `fake-${events.length + 1}`, calendarId, title: draft.title, start: draft.start, end: endOf(draft), allDay: draft.allDay }
      events.push(e)
      return e
    }
  }
}
