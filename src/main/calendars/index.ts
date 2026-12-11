import type { CalendarResult, EventView, EventsResult } from '../../shared/calendar'
import { startTime } from '../google/calendar'
import type { FeedStore } from './feeds'

/**
 * One source of events for the week view, the chat and the briefing: Google plus enabled .ics feeds.
 * Feeds keep working without a Google account; a Google problem then travels along instead of hiding them.
 */
export interface CalendarSource {
  events(from: Date, to: Date): Promise<EventsResult>
}

export function createCalendarSource(deps: {
  google: (from: Date, to: Date) => Promise<CalendarResult<EventView[]>>
  feeds: Pick<FeedStore, 'eventsBetween' | 'hasEnabled'>
}): CalendarSource {
  return {
    async events(from: Date, to: Date): Promise<EventsResult> {
      const google = await deps.google(from, to)
      const feeds = deps.feeds.eventsBetween(from, to)
      if (google.ok)
        return {
          ok: true,
          value: [...google.value, ...feeds].sort((a, b) => startTime(a) - startTime(b))
        }
      if (!deps.feeds.hasEnabled()) return google
      return { ok: true, value: feeds, google: google.reason }
    }
  }
}
