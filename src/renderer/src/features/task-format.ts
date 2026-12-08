import type { Settings } from '../../../shared/settings'
import type { Recurrence, Task, TaskDraft } from '../../../shared/tasks'

const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag']

export function recurrenceText(r: Recurrence | null): string {
  if (!r) return ''
  switch (r.kind) {
    case 'daily':
      return 'täglich'
    case 'weeks':
      return r.n === 1 ? 'jede Woche' : `alle ${r.n} Wochen`
    case 'weekday':
      return `jeden ${WEEKDAYS[r.day]}`
    case 'monthday':
      return `monatlich am ${r.day}.`
  }
}

export const dayText = (day: string | null): string =>
  day ? new Date(`${day}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' }) : 'ohne Datum'

export const assigneeText = (t: TaskDraft | Task, settings: Settings): string =>
  t.assignee === 'shared' ? 'Gemeinsam' : settings.profiles[t.assignee]
