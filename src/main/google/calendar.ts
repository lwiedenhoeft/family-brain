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

/** All-day dates count from local midnight; timed events carry their own offset, so strings don't sort across zones. */
export const startTime = (e: Pick<EventView, 'start' | 'allDay'>): number => Date.parse(e.allDay ? `${e.start}T00:00:00` : e.start)
const endTime = (e: Pick<EventView, 'end' | 'allDay'>): number => Date.parse(e.allDay ? `${e.end}T00:00:00` : e.end)

/** A deleted or unshared calendar must not hide the others; auth errors and total failure still surface. */
export function mergeEventLists(lists: PromiseSettledResult<EventView[]>[]): EventView[] {
  const failed = lists.filter((l): l is PromiseRejectedResult => l.status === 'rejected')
  const authFailure = failed.find((l) => isAuthError(l.reason))
  if (authFailure) throw authFailure.reason
  if (failed.length > 0 && failed.length === lists.length) throw failed[0]!.reason
  return lists.flatMap((l) => (l.status === 'fulfilled' ? l.value : [])).sort((a, b) => startTime(a) - startTime(b))
}

const toView = (calendarId: string, e: calendar_v3.Schema$Event): EventView => ({
  id: e.id ?? '',
  calendarId,
  title: e.summary ?? '(ohne Titel)',
  start: e.start?.dateTime ?? e.start?.date ?? '',
  end: e.end?.dateTime ?? e.end?.date ?? '',
  allDay: !e.start?.dateTime
})

/** `onAuthError` runs for every expired grant, whichever call hit it, so the UI can offer a new login. */
export function createGoogleCalendar(auth: OAuth2Client, onAuthError: () => void = () => undefined): CalendarApi {
  const api = new calendar_v3.Calendar({ auth })
  const wrap = async <T>(fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn()
    } catch (error) {
      if (isAuthError(error)) {
        onAuthError()
        throw new CalendarAuthError('Google authorization expired')
      }
      throw error
    }
  }
  return {
    listCalendars: () =>
      wrap(async () => {
        const { data } = await api.calendarList.list({ minAccessRole: 'reader' })
        return (data.items ?? []).map((c) => ({
          id: c.id ?? '',
          name: c.summaryOverride ?? c.summary ?? c.id ?? '',
          primary: !!c.primary,
          writable: c.accessRole === 'writer' || c.accessRole === 'owner'
        }))
      }),
    listEvents: (calendarIds, from, to) =>
      wrap(async () => {
        const lists = await Promise.allSettled(
          calendarIds.map(async (id) => {
            const { data } = await api.events.list({ calendarId: id, timeMin: from, timeMax: to, singleEvents: true, orderBy: 'startTime', maxResults: 250 })
            return (data.items ?? []).filter((e) => e.status !== 'cancelled').map((e) => toView(id, e))
          })
        )
        return mergeEventLists(lists)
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
      { id: 'primary', name: 'Mein Kalender', primary: true, writable: true },
      { id: 'familie', name: 'Familie', primary: false, writable: true },
      { id: 'feiertage', name: 'Feiertage', primary: false, writable: false }
    ],
    listEvents: async (ids, from, to) =>
      events
        .filter((e) => ids.includes(e.calendarId) && endTime(e) > Date.parse(from) && startTime(e) < Date.parse(to))
        .sort((a, b) => startTime(a) - startTime(b)),
    createEvent: async (calendarId, draft) => {
      const e = { id: `fake-${events.length + 1}`, calendarId, title: draft.title, start: draft.start, end: endOf(draft), allDay: draft.allDay }
      events.push(e)
      return e
    }
  }
}
