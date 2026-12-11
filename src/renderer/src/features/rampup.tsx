import { Button } from '@renderer/components/ui/button'
import { CheckCircle2, Circle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { RAMPUP_MODULES } from '../../../shared/rampup'
import type { Settings } from '../../../shared/settings'
import { ChatPage, useChatSession } from './chat'

export function RampupPage({
  settings,
  onOpenSettings,
  onRefresh
}: {
  settings: Settings
  onOpenSettings: () => void
  onRefresh: () => void
}): React.JSX.Element {
  const [module, setModule] = useState<number | null>(null)
  const session = useChatSession()
  const done = settings.rampupDone
  // A module confirmed in chat updates settings in main; re-read them whenever this page or the overview shows.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => onRefresh(), [module])

  if (module !== null) {
    const m = RAMPUP_MODULES[module - 1]!
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={() => setModule(null)}>
            Zurück zur Übersicht
          </Button>
          <h2>
            Modul {module}: {m.title}
          </h2>
        </div>
        <ChatPage
          session={session}
          provider={settings.provider}
          onOpenSettings={onOpenSettings}
          rampupModule={module}
          placeholder={`${m.topic} Erzählen Sie einfach los.`}
        />
      </div>
    )
  }

  return (
    <div className="max-w-2xl space-y-6">
      <p>
        Damit Family Brain Ihre Familie kennt, beantworten Sie in fünf kurzen Modulen ein paar
        Fragen. Das Ergebnis landet – nach Ihrer Bestätigung – im Familienkompass. Sie können
        jederzeit pausieren.
      </p>
      <p role="status" className="font-medium">
        {done.length} von {RAMPUP_MODULES.length} erledigt
      </p>
      <ol className="space-y-2" aria-label="Module">
        {RAMPUP_MODULES.map((m, i) => (
          <li key={m.title} className="flex items-center gap-3 panel p-4">
            {done.includes(i + 1) ? (
              <CheckCircle2 className="size-5 text-success" aria-label="erledigt" />
            ) : (
              <Circle className="size-5" aria-label="offen" />
            )}
            <div className="flex-1">
              <div className="font-medium">{m.title}</div>
              <div className="text-sm text-muted-foreground">{m.topic}</div>
            </div>
            <Button
              variant={done.includes(i + 1) ? 'outline' : 'default'}
              onClick={() => {
                session.reset()
                setModule(i + 1)
              }}
            >
              {done.includes(i + 1) ? 'Wiederholen' : 'Starten'}
            </Button>
          </li>
        ))}
      </ol>
    </div>
  )
}
