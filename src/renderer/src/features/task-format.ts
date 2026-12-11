import type { Settings } from '../../../shared/settings'
import type { Task, TaskDraft } from '../../../shared/tasks'
export { recurrenceText } from '../../../shared/tasks'

export const dayText = (day: string | null): string =>
  day
    ? new Date(`${day}T12:00:00`).toLocaleDateString('de-DE', {
        weekday: 'short',
        day: 'numeric',
        month: 'numeric'
      })
    : 'ohne Datum'

export const assigneeText = (t: TaskDraft | Task, settings: Settings): string =>
  t.assignee === 'shared' ? 'Gemeinsam' : settings.profiles[t.assignee]
