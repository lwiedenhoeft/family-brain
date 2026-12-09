import { useFocusSync } from '@renderer/lib/use-focus-sync'
import { useCallback, useEffect, useState } from 'react'
import type { Settings } from '../../../shared/settings'
import type { DueBuckets } from '../../../shared/tasks'
import { TaskList } from './task-list'
import { WeekView } from './week-view'
import { BriefingCard } from './briefing-card'

export function Dashboard({
  settings,
  onOpenSettings
}: {
  settings: Settings
  onOpenSettings: () => void
}): React.JSX.Element {
  const [buckets, setBuckets] = useState<DueBuckets>({ overdue: [], today: [] })
  const refresh = useCallback(async () => setBuckets(await window.api.tasks.dueBuckets()), [])
  useEffect(() => void refresh(), [refresh])
  useFocusSync(refresh)

  const complete = async (id: number): Promise<void> => {
    await window.api.tasks.complete(id)
    await refresh()
  }

  return (
    <div className="grid max-w-4xl gap-6 md:grid-cols-2">
      <div className="md:col-span-2">
        <BriefingCard onOpenSettings={onOpenSettings} />
      </div>
      <section className="space-y-2 rounded-lg border p-4 md:col-span-2">
        <h2 className="font-semibold">Diese Woche</h2>
        <WeekView onOpenSettings={onOpenSettings} />
      </section>
      <section className="space-y-2 rounded-lg border p-4">
        <h2 className="font-semibold">Überfällig</h2>
        {buckets.overdue.length ? (
          <TaskList
            label="Überfällig"
            tasks={buckets.overdue}
            settings={settings}
            onComplete={complete}
          />
        ) : (
          <p className="text-sm text-muted-foreground">Nichts überfällig.</p>
        )}
      </section>
      <section className="space-y-2 rounded-lg border p-4">
        <h2 className="font-semibold">Heute fällig</h2>
        {buckets.today.length ? (
          <TaskList
            label="Heute fällig"
            tasks={buckets.today}
            settings={settings}
            onComplete={complete}
          />
        ) : (
          <p className="text-sm text-muted-foreground">Heute steht nichts an.</p>
        )}
      </section>
    </div>
  )
}
