import { useFocusSync } from '@renderer/lib/use-focus-sync'
import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Input } from '@renderer/components/ui/input'
import { Label } from '@renderer/components/ui/label'
import { Pencil, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { ProfileId, Settings } from '../../../shared/settings'
import type { Recurrence, Task, TaskDraft } from '../../../shared/tasks'
import { TaskList } from './task-list'

type RepeatKind = 'none' | Recurrence['kind']

const EMPTY: TaskDraft = { title: '', due: null, assignee: 'shared', recurrence: null }

function toRecurrence(kind: RepeatKind, n: number, due: string | null): Recurrence | null {
  const date = due ? new Date(`${due}T12:00:00`) : new Date()
  switch (kind) {
    case 'none':
      return null
    case 'daily':
      return { kind }
    case 'weeks':
      return { kind, n }
    case 'weekday':
      return { kind, day: date.getDay() }
    case 'monthday':
      return { kind, day: date.getDate() }
  }
}

const selectClass = 'h-9 rounded-md border bg-background px-2 text-sm'

export function TasksPage({ settings }: { settings: Settings }): React.JSX.Element {
  const [tasks, setTasks] = useState<Task[]>([])
  const [showDone, setShowDone] = useState(false)
  const [draft, setDraft] = useState<TaskDraft>(EMPTY)
  const [editing, setEditing] = useState<number | null>(null)
  const [repeat, setRepeat] = useState<RepeatKind>('none')
  const [weeks, setWeeks] = useState(2)

  const refresh = useCallback(
    async () => setTasks(await window.api.tasks.list(showDone)),
    [showDone]
  )
  useEffect(() => void refresh(), [refresh])
  useFocusSync(refresh)

  function edit(t: Task): void {
    setEditing(t.id)
    setDraft({ title: t.title, due: t.due, assignee: t.assignee, recurrence: t.recurrence })
    setRepeat(t.recurrence?.kind ?? 'none')
    if (t.recurrence?.kind === 'weeks') setWeeks(t.recurrence.n)
  }

  async function save(): Promise<void> {
    if (!draft.title.trim()) return
    const full = { ...draft, recurrence: toRecurrence(repeat, weeks, draft.due) }
    if (editing === null) await window.api.tasks.create(full)
    else await window.api.tasks.update(editing, full)
    setDraft(EMPTY)
    setEditing(null)
    setRepeat('none')
    await refresh()
  }

  return (
    <div className="max-w-3xl space-y-8">
      <form
        className="space-y-3 panel p-5"
        aria-label={editing === null ? 'Neue Aufgabe' : 'Aufgabe bearbeiten'}
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <div className="space-y-1">
          <Label htmlFor="task-title">Aufgabe</Label>
          <Input
            id="task-title"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="task-due">Fällig am</Label>
            <Input
              id="task-due"
              type="date"
              value={draft.due ?? ''}
              onChange={(e) => setDraft({ ...draft, due: e.target.value || null })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="task-assignee">Zuständig</Label>
            <select
              id="task-assignee"
              className={selectClass}
              value={draft.assignee}
              onChange={(e) => setDraft({ ...draft, assignee: e.target.value as ProfileId })}
            >
              <option value="a">{settings.profiles.a}</option>
              <option value="b">{settings.profiles.b}</option>
              <option value="shared">Gemeinsam</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="task-repeat">Wiederholung</Label>
            <select
              id="task-repeat"
              className={selectClass}
              value={repeat}
              onChange={(e) => setRepeat(e.target.value as RepeatKind)}
            >
              <option value="none">Keine</option>
              <option value="daily">Täglich</option>
              <option value="weeks">Alle N Wochen</option>
              <option value="weekday">Jede Woche am selben Wochentag</option>
              <option value="monthday">Monatlich am selben Tag</option>
            </select>
          </div>
          {repeat === 'weeks' && (
            <div className="space-y-1">
              <Label htmlFor="task-weeks">Wochen</Label>
              <Input
                id="task-weeks"
                type="number"
                min={1}
                max={52}
                className="w-20"
                value={weeks}
                onChange={(e) => setWeeks(Number(e.target.value) || 1)}
              />
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <Button type="submit" disabled={!draft.title.trim()}>
            {editing === null ? 'Aufgabe anlegen' : 'Änderungen speichern'}
          </Button>
          {editing !== null && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setEditing(null)
                setDraft(EMPTY)
                setRepeat('none')
              }}
            >
              Abbrechen
            </Button>
          )}
        </div>
      </form>

      <div className="panel space-y-3 p-5">
        <div className="flex items-center gap-2">
          <Checkbox
            id="show-done"
            checked={showDone}
            onCheckedChange={(v) => setShowDone(v === true)}
          />
          <Label htmlFor="show-done">Erledigte anzeigen</Label>
        </div>
        {tasks.length === 0 ? (
          <p className="text-muted-foreground">Keine Aufgaben. Legen Sie oben die erste an.</p>
        ) : (
          <TaskList
            label="Aufgabenliste"
            tasks={tasks}
            settings={settings}
            onComplete={async (id) => {
              await window.api.tasks.complete(id)
              await refresh()
            }}
          >
            {(t) => (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`${t.title} bearbeiten`}
                  onClick={() => edit(t)}
                >
                  <Pencil />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`${t.title} löschen`}
                  onClick={async () => {
                    if (!window.confirm(`„${t.title}“ löschen?`)) return
                    await window.api.tasks.delete(t.id)
                    await refresh()
                  }}
                >
                  <Trash2 />
                </Button>
              </>
            )}
          </TaskList>
        )}
      </div>
    </div>
  )
}
