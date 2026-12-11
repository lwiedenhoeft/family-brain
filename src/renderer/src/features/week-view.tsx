import { Button } from '@renderer/components/ui/button'
import { cn } from '@renderer/lib/utils'
import { useEffect, useState } from 'react'
import type { CalendarProblem, EventsResult, EventView } from '../../../shared/calendar'

const dayKey = (e: EventView): string =>
  e.allDay ? e.start : new Date(e.start).toLocaleDateString('sv-SE')
const dayLabel = (key: string): string =>
  new Date(`${key}T12:00:00`).toLocaleDateString('de-DE', {
    weekday: 'short',
    day: 'numeric',
    month: 'numeric'
  })
const time = (iso: string): string =>
  new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })

function GoogleNotice({
  reason,
  onOpenSettings
}: {
  reason: CalendarProblem
  onOpenSettings: () => void
}): React.JSX.Element {
  const text = {
    disconnected: 'Kein Google-Kalender verbunden.',
    reauth: 'Die Verbindung zu Google muss erneuert werden.',
    unavailable: 'Google ist gerade nicht erreichbar.'
  }[reason]
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <p className="text-muted-foreground">{text}</p>
      {reason !== 'unavailable' && (
        <Button variant="outline" size="sm" onClick={onOpenSettings}>
          {reason === 'reauth' ? 'Neu anmelden' : 'Kalender einrichten'}
        </Button>
      )}
    </div>
  )
}

export function WeekView({ onOpenSettings }: { onOpenSettings: () => void }): React.JSX.Element {
  const [result, setResult] = useState<EventsResult | null>(null)
  useEffect(() => void window.api.calendar.week().then(setResult), [])

  if (!result) return <p className="text-sm text-muted-foreground">Termine werden geladen …</p>
  if (!result.ok) return <GoogleNotice reason={result.reason} onOpenSettings={onOpenSettings} />
  // Feed events show without Google; the missing account is then only a quiet line below.
  const notice = result.google && (
    <GoogleNotice reason={result.google} onOpenSettings={onOpenSettings} />
  )
  if (result.value.length === 0)
    return (
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Keine Termine in den nächsten 7 Tagen.</p>
        {notice}
      </div>
    )

  // Events that began before today (multi-day, ongoing) belong under today, not a past heading.
  const today = new Date()
  const keys = Array.from({ length: 7 }, (_, i) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() + i).toLocaleDateString('sv-SE')
  )
  const days = new Map<string, EventView[]>(keys.map((k) => [k, []]))
  for (const e of result.value) {
    const key = dayKey(e) < keys[0]! ? keys[0]! : dayKey(e)
    days.get(key)?.push(e)
  }
  // Each calendar gets its own colour, deliberately not a member colour: a school calendar is not a parent.
  const calendars = [...new Set(result.value.map((e) => e.calendarId))]
  const tints = [
    'bg-cal-1-soft text-cal-1',
    'bg-cal-2-soft text-cal-2',
    'bg-cal-3-soft text-cal-3',
    'bg-cal-4-soft text-cal-4'
  ]
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-7 gap-2" aria-label="Termine der Woche">
        {[...days].map(([key, events], i) => (
          <div
            key={key}
            className={cn('min-h-32 min-w-0 rounded-xl p-2', i === 0 ? 'bg-accent' : 'bg-muted/60')}
          >
            <h3
              className={cn(
                'mb-2 text-xs font-semibold',
                i === 0 ? 'text-primary' : 'text-muted-foreground'
              )}
            >
              {dayLabel(key)}
            </h3>
            <ul className="space-y-1.5 text-xs" aria-label={dayLabel(key)}>
              {events.map((e) => (
                <li
                  key={`${e.calendarId}-${e.id}`}
                  className={cn(
                    'rounded-lg px-2 py-1.5 font-semibold break-words hyphens-auto',
                    tints[calendars.indexOf(e.calendarId) % tints.length]
                  )}
                >
                  {e.allDay ? (
                    e.title
                  ) : (
                    <>
                      <span className="tabular-nums">{time(e.start)}</span> {e.title}
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {notice}
    </div>
  )
}
