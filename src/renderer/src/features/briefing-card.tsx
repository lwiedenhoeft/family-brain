import { Button } from '@renderer/components/ui/button'
import { useEffect, useState } from 'react'
import Markdown from 'react-markdown'
import type { BriefingView } from '../../../shared/briefing'
import { LlmErrorNotice } from './llm-error'

export function BriefingCard({
  onOpenSettings
}: {
  onOpenSettings: () => void
}): React.JSX.Element | null {
  const [briefing, setBriefing] = useState<BriefingView | null>(null)
  const [busy, setBusy] = useState(false)
  // Closing only hides the window, so a briefing made in the background must show up when it reappears.
  useEffect(() => {
    const load = (): void => void window.api.briefing.latest().then(setBriefing)
    load()
    window.addEventListener('focus', load)
    document.addEventListener('visibilitychange', load)
    return () => {
      window.removeEventListener('focus', load)
      document.removeEventListener('visibilitychange', load)
    }
  }, [])

  const runNow = async (): Promise<void> => {
    setBusy(true)
    try {
      setBriefing(await window.api.briefing.runNow())
    } finally {
      setBusy(false)
    }
  }

  if (!briefing) {
    return (
      <Button variant="outline" size="sm" onClick={runNow} disabled={busy}>
        {busy ? 'Briefing wird erstellt …' : 'Wochenbriefing jetzt erstellen'}
      </Button>
    )
  }
  return (
    <section aria-label="Wochenbriefing" className="space-y-3 panel border-l-4 border-primary p-5">
      <div className="flex items-center justify-between">
        <h2>Wochenbriefing</h2>
        <span className="text-xs text-muted-foreground">
          {new Date(briefing.createdAt).toLocaleString('de-DE', {
            dateStyle: 'medium',
            timeStyle: 'short'
          })}
        </span>
      </div>
      {briefing.text ? (
        <div className="space-y-2 text-sm [&_h3]:mt-3 [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5">
          <Markdown components={{ h1: 'h3', h2: 'h3' }}>{briefing.text}</Markdown>
        </div>
      ) : (
        briefing.error && <LlmErrorNotice reason={briefing.error} onOpenSettings={onOpenSettings} />
      )}
      <div className="flex gap-2">
        {briefing.text && (
          <Button
            size="sm"
            onClick={async () => {
              await window.api.briefing.dismiss(briefing.id)
              setBriefing(null)
            }}
          >
            Gelesen
          </Button>
        )}
        {!briefing.text && (
          <Button size="sm" variant="outline" onClick={runNow} disabled={busy}>
            {busy ? 'Wird erstellt …' : 'Jetzt erstellen'}
          </Button>
        )}
      </div>
    </section>
  )
}
