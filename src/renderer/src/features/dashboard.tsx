import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import { useFocusSync } from '@renderer/lib/use-focus-sync'
import { Send } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { Settings } from '../../../shared/settings'
import type { DueBuckets } from '../../../shared/tasks'
import { TaskList } from './task-list'
import { WeekView } from './week-view'
import { BriefingCard } from './briefing-card'
import { MicButton, VoiceHint } from './mic-button'
import { pastedFiles } from './attachments'

export function Dashboard({
  settings,
  onOpenSettings,
  onAsk,
  onFiles
}: {
  settings: Settings
  onOpenSettings: () => void
  /** Hands the text to the chat, which handles it under the usual approval rules. */
  onAsk: (text: string) => void
  /** A pasted screenshot: attached in the chat, not sent. */
  onFiles: (files: File[]) => void
}): React.JSX.Element {
  const [ask, setAsk] = useState('')
  const [voiceError, setVoiceError] = useState<string | null>(null)
  const [buckets, setBuckets] = useState<DueBuckets>({ overdue: [], today: [] })
  const refresh = useCallback(async () => setBuckets(await window.api.tasks.dueBuckets()), [])
  useEffect(() => void refresh(), [refresh])
  useFocusSync(refresh)

  const complete = async (id: number): Promise<void> => {
    await window.api.tasks.complete(id)
    await refresh()
  }

  return (
    <div className="grid max-w-6xl gap-6 md:grid-cols-2">
      <form
        className="space-y-2 panel p-5 md:col-span-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (ask.trim()) onAsk(ask.trim())
        }}
      >
        <label htmlFor="dashboard-ask" className="font-medium">
          Was steht an?
        </label>
        <div className="flex gap-2">
          <Input
            id="dashboard-ask"
            placeholder="z. B. „Freitag Turnbeutel waschen“ oder „Merk dir: Lena hat Schuhgröße 32“"
            value={ask}
            onChange={(e) => setAsk(e.target.value)}
            onPaste={(e) => {
              const files = pastedFiles(e)
              if (files.length) onFiles(files)
            }}
          />
          <MicButton
            provider={settings.provider}
            onText={(t) => {
              setVoiceError(null)
              setAsk((cur) => (cur ? `${cur} ${t}` : t))
            }}
            onError={setVoiceError}
          />
          <Button type="submit" aria-label="An Family Brain senden" disabled={!ask.trim()}>
            <Send />
          </Button>
        </div>
        {voiceError && (
          <p role="alert" className="text-sm text-destructive">
            {voiceError}
          </p>
        )}
        <VoiceHint provider={settings.provider} onOpenSettings={onOpenSettings} />
      </form>
      <div className="md:col-span-2">
        <BriefingCard onOpenSettings={onOpenSettings} />
      </div>
      <section className="space-y-3 panel p-5 md:col-span-2">
        <h2>Diese Woche</h2>
        <WeekView onOpenSettings={onOpenSettings} />
      </section>
      <section className="space-y-3 panel p-5">
        <h2 className="text-destructive">Überfällig</h2>
        {buckets.overdue.length ? (
          <TaskList
            label="Überfällig"
            tasks={buckets.overdue}
            settings={settings}
            onComplete={complete}
          />
        ) : (
          <p className="text-sm text-muted-foreground">Nichts überfällig. Gut gemacht!</p>
        )}
      </section>
      <section className="space-y-3 panel p-5">
        <h2>Heute fällig</h2>
        {buckets.today.length ? (
          <TaskList
            label="Heute fällig"
            tasks={buckets.today}
            settings={settings}
            onComplete={complete}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Heute steht nichts an. Oben einfach eintragen, was ansteht.
          </p>
        )}
      </section>
    </div>
  )
}
