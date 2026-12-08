import { Checkbox } from '@renderer/components/ui/checkbox'
import type { Settings } from '../../../shared/settings'
import type { Task } from '../../../shared/tasks'
import { assigneeText, dayText, recurrenceText } from './task-format'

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
    <ul className="space-y-1" aria-label={label}>
      {tasks.map((t) => (
        <li key={t.id} className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-accent">
          <Checkbox
            aria-label={`${t.title} erledigt`}
            checked={t.doneAt !== null}
            disabled={t.doneAt !== null}
            onCheckedChange={() => onComplete(t.id)}
          />
          <div className="min-w-0 flex-1">
            <div className={t.doneAt ? 'text-muted-foreground line-through' : ''}>{t.title}</div>
            <div className="text-xs text-muted-foreground">
              {[dayText(t.due), assigneeText(t, settings), recurrenceText(t.recurrence)].filter(Boolean).join(' · ')}
            </div>
          </div>
          {children?.(t)}
        </li>
      ))}
    </ul>
  )
}
