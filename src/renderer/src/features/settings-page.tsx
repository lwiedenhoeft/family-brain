import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Input } from '@renderer/components/ui/input'
import { Label } from '@renderer/components/ui/label'
import { useState } from 'react'
import { DEFAULT_MODELS, type Settings, type Tier } from '../../../shared/settings'
import { CrashReportInfo } from './crash-report-info'
import { ProviderForm } from './provider-form'
import { SyncFolderWarning } from './sync-warning'

const TIER_LABEL: Record<Tier, string> = { fast: 'Modell „schnell“', reasoning: 'Modell „gründlich“' }

export function SettingsPage({ settings, onChange }: { settings: Settings; onChange: (s: Settings) => void }): React.JSX.Element {
  const [models, setModels] = useState(settings.models)
  const [saved, setSaved] = useState(false)
  const provider = settings.provider

  async function saveModels(): Promise<void> {
    onChange(await window.api.settings.update({ models }))
    setSaved(true)
  }

  return (
    <div className="max-w-2xl space-y-10">
      <SyncFolderWarning />

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">KI-Anbieter</h2>
        <ProviderForm
          provider={provider}
          onChange={(p) => onChange({ ...settings, provider: p })}
        />
        <p className="text-sm text-muted-foreground">Aktiv ist der gewählte Anbieter, sobald für ihn ein Key gespeichert ist.</p>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Modelle</h2>
        <p className="text-sm text-muted-foreground">Leer lassen, um das Standardmodell zu verwenden.</p>
        {(['fast', 'reasoning'] as const).map((tier) => (
          <div key={tier} className="space-y-1">
            <Label htmlFor={`model-${tier}`}>{TIER_LABEL[tier]}</Label>
            <Input
              id={`model-${tier}`}
              placeholder={DEFAULT_MODELS[provider][tier]}
              value={models[provider][tier]}
              onChange={(e) => {
                setSaved(false)
                setModels({ ...models, [provider]: { ...models[provider], [tier]: e.target.value.trim() } })
              }}
            />
          </div>
        ))}
        <Button onClick={saveModels}>Modelle speichern</Button>
        {saved && <p role="status">Gespeichert.</p>}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Fehlerberichte</h2>
        <CrashReportInfo />
        <div className="flex items-center gap-2">
          <Checkbox
            id="settings-crash-reports"
            checked={settings.crashReports}
            onCheckedChange={async (v) => onChange(await window.api.settings.update({ crashReports: v === true }))}
          />
          <Label htmlFor="settings-crash-reports">Anonyme Fehlerberichte senden</Label>
        </div>
        <p className="text-sm text-muted-foreground">Änderungen wirken ab dem nächsten Start der App.</p>
      </section>
    </div>
  )
}
