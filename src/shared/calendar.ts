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

export type CalendarProblem = 'reauth' | 'disconnected' | 'unavailable'
export type CalendarResult<T> = { ok: true; value: T } | { ok: false; reason: CalendarProblem }

/** Google and .ics events together; `google` names a Google problem while feed events still show. */
export type EventsResult =
  | { ok: true; value: EventView[]; google?: CalendarProblem }
  | { ok: false; reason: CalendarProblem }

export type FeedErrorReason =
  'invalid-url' | 'blocked-address' | 'unreachable' | 'too-large' | 'auth' | 'not-ics'

export interface FeedView {
  id: number
  name: string
  /** Only the host: share links often carry a token in the path. */
  host: string
  enabled: boolean
  hasAuth: boolean
  lastSuccessAt: string | null
  lastError: FeedErrorReason | null
}

export interface FeedInput {
  name: string
  url: string
  auth?: { user: string; pass: string }
}

export type FeedResult =
  | { ok: true; feed: FeedView }
  | { ok: false; reason: FeedErrorReason | 'invalid-name' | 'encryption-unavailable' }
