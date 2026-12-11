import type { FeedFetcher } from './feeds'
import { FeedFetchError } from './ics'

const day = (offset: number): string => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
}

/**
 * Stands in for the network in E2E runs; never used in packaged builds.
 * `https://feeds.example.test/muell.ics` serves a bin calendar relative to today, `/offline.ics` is down.
 */
export function createFakeFeedFetcher(): FeedFetcher {
  return async (url) => {
    if (url.hostname !== 'feeds.example.test' || url.pathname === '/offline.ics')
      throw new FeedFetchError('unreachable')
    const text = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'UID:bio',
      `DTSTART;VALUE=DATE:${day(1)}`,
      'SUMMARY:Biotonne',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:schwimmen',
      // Floating (no zone): 16:30 wherever the test machine is; zones are covered by ics.test.ts.
      `DTSTART:${day(2)}T163000`,
      'RRULE:FREQ=WEEKLY',
      'SUMMARY:Schwimmverein',
      'END:VEVENT',
      'END:VCALENDAR',
      ''
    ].join('\r\n')
    return { status: 'ok', text }
  }
}
