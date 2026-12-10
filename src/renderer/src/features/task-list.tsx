import { Checkbox } from '@renderer/components/ui/checkbox'
import type { Settings } from '../../../shared/settings'
import type { Task } from '../../../shared/tasks'
import { assigneeText, dayText, recurrenceText } from './task-format'

// Fridge-magnet colour per family member, so who-does-what reads at a glance.
export const memberDot = { a: 'bg-member-a', b: 'bg-member-b', shared: 'bg-member-shared' } as const

export function TaskList({
  tasks,
  settings,
  onComplete,
  label,
  children
}: {
  tasks: Task[]
  settings: Settings
  onComplete: (id: number) => void
  label: string
  children?: (t: Task) => React.ReactNode
}): React.JSX.Element {
  return (
    <ul className="-mx-2 space-y-0.5" aria-label={label}>
      {tasks.map((t) => (
        <li key={t.id} className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent">
          <Checkbox
            aria-label={`${t.title} erledigt`}
            checked={t.doneAt !== null}
            disabled={t.doneAt !== null}
            onCheckedChange={() => onComplete(t.id)}
          />
          <div className="min-w-0 flex-1">
            <div className={t.doneAt ? 'text-muted-foreground line-through' : ''}>{t.title}</div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span aria-hidden className={`size-2 rounded-full ${memberDot[t.assignee]}`} />
              {[assigneeText(t, settings), dayText(t.due), recurrenceText(t.recurrence)].filter(Boolean).join(' · ')}
            </div>
          </div>
          {children?.(t)}
        </li>
      ))}
    </ul>
  )
}
