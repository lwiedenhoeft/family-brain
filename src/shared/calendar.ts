export interface CalendarInfo {
  id: string
  name: string
  primary: boolean
  /** Read-only calendars (holidays, birthdays) cannot take new events. */
  writable: boolean
}

export interface EventView {
  id: string
  calendarId: string
  title: string
  /** ISO date-time, or `YYYY-MM-DD` when allDay. */
  start: string
  end: string
  allDay: boolean
}

export interface EventDraft {
  title: string
  /** ISO date-time with offset, or `YYYY-MM-DD` for all-day events. */
  start: string
  end?: string | null
  allDay: boolean
}

export type CalendarStatus =
  | { state: 'unconfigured' }
  | { state: 'disconnected' }
  | { state: 'connected'; email: string }
  | { state: 'reauth'; email: string }

export type CalendarResult<T> = { ok: true; value: T } | { ok: false; reason: 'reauth' | 'disconnected' | 'unavailable' }
