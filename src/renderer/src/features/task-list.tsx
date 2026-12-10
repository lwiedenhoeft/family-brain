import { Checkbox } from '@renderer/components/ui/checkbox'
import { cn } from '@renderer/lib/utils'
import type { ProfileId, Settings } from '../../../shared/settings'
import type { Task } from '../../../shared/tasks'
import { assigneeText, dayText, recurrenceText } from './task-format'

// One pastel colour per family member, so who-does-what reads at a glance, as on a wall calendar.
const tint: Record<ProfileId, { soft: string; strong: string; ring: string }> = {
  a: { soft: 'bg-member-a-soft', strong: 'text-member-a', ring: 'ring-member-a' },
  b: { soft: 'bg-member-b-soft', strong: 'text-member-b', ring: 'ring-member-b' },
  shared: { soft: 'bg-member-shared-soft', strong: 'text-member-shared', ring: 'ring-member-shared' }
}

export function MemberAvatar({ who, name, className }: { who: ProfileId; name: string; className?: string }): React.JSX.Element {
  return (
    <span
      title={name}
      className={cn('grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold ring-2 ring-offset-2 ring-offset-card', tint[who].soft, tint[who].strong, tint[who].ring, className)}
    >
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  )
}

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
    <ul className="space-y-2" aria-label={label}>
      {tasks.map((t) => (
        <li key={t.id} className={cn('flex items-center gap-3 rounded-xl px-3 py-2.5', tint[t.assignee].soft, t.doneAt && 'opacity-60')}>
          <MemberAvatar who={t.assignee} name={assigneeText(t, settings)} className="size-8 ring-0 ring-offset-0 bg-card" />
          <div className="min-w-0 flex-1">
            <div className={cn('font-semibold', t.doneAt && 'line-through')}>{t.title}</div>
            <div className="text-xs text-muted-foreground">
              {[assigneeText(t, settings), dayText(t.due), recurrenceText(t.recurrence)].filter(Boolean).join(' · ')}
            </div>
          </div>
          {children?.(t)}
          <Checkbox
            aria-label={`${t.title} erledigt`}
            className="size-6 rounded-lg border-2 bg-card"
            checked={t.doneAt !== null}
            disabled={t.doneAt !== null}
            onCheckedChange={() => onComplete(t.id)}
          />
        </li>
      ))}
    </ul>
  )
}
