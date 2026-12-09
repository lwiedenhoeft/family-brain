import { Button } from '@renderer/components/ui/button'
import { useEffect, useState } from 'react'
import type { CalendarResult, EventView } from '../../../shared/calendar'

const dayKey = (e: EventView): string => (e.allDay ? e.start : new Date(e.start).toLocaleDateString('sv-SE'))
const dayLabel = (key: string): string =>
  new Date(`${key}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })
const time = (iso: string): string => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })

export function WeekView({ onOpenSettings }: { onOpenSettings: () => void }): React.JSX.Element {
  const [result, setResult] = useState<CalendarResult<EventView[]> | null>(null)
  useEffect(() => void window.api.calendar.week().then(setResult), [])

  if (!result) return <p className="text-sm text-muted-foreground">Termine werden geladen …</p>
  if (!result.ok) {
    const text = {
      disconnected: 'Kein Google-Kalender verbunden.',
      reauth: 'Die Verbindung zu Google muss erneuert werden.',
      unavailable: 'Google ist gerade nicht erreichbar.'
    }[result.reason]
    return (
      <div className="space-y-2 text-sm">
        <p className="text-muted-foreground">{text}</p>
        {result.reason !== 'unavailable' && (
          <Button variant="outline" size="sm" onClick={onOpenSettings}>
            {result.reason === 'reauth' ? 'Neu anmelden' : 'Kalender einrichten'}
          </Button>
        )}
      </div>
    )
  }
  if (result.value.length === 0) return <p className="text-sm text-muted-foreground">Keine Termine in den nächsten 7 Tagen.</p>

  // Events that began before today (multi-day, ongoing) belong under today, not a past heading.
  const today = new Date().toLocaleDateString('sv-SE')
  const days = new Map<string, EventView[]>()
  for (const e of result.value) {
    const key = dayKey(e) < today ? today : dayKey(e)
    days.set(key, [...(days.get(key) ?? []), e])
  }
  return (
    <div className="space-y-3" aria-label="Termine der Woche">
      {[...days].sort(([a], [b]) => a.localeCompare(b)).map(([key, events]) => (
        <div key={key}>
          <h3 className="text-sm font-medium">{dayLabel(key)}</h3>
          <ul className="text-sm" aria-label={dayLabel(key)}>
            {events.map((e) => (
              <li key={`${e.calendarId}-${e.id}`}>{e.allDay ? e.title : `${time(e.start)} ${e.title}`}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
