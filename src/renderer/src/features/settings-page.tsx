import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Input } from '@renderer/components/ui/input'
import { Label } from '@renderer/components/ui/label'
import { Switch } from '@renderer/components/ui/switch'
import { useState } from 'react'
import { DEFAULT_MODELS, type Settings, type Tier } from '../../../shared/settings'
import { SHARED_NAME, validProfileNames } from '../../../shared/mobile'
import { BackupSection } from './backup-section'
import { CalendarConnect } from './calendar-connect'
import { MobileAccessSection } from './mobile-access'
import { CrashReportInfo } from './crash-report-info'
import { ProviderForm } from './provider-form'
import { SyncFolderWarning } from './sync-warning'

const TIER_LABEL: Record<Tier, string> = { fast: 'Modell „schnell“', reasoning: 'Modell „gründlich“' }

export function SettingsPage({ settings, onChange }: { settings: Settings; onChange: (s: Settings) => void }): React.JSX.Element {
  const [models, setModels] = useState(settings.models)
  const [saved, setSaved] = useState(false)
  const [names, setNames] = useState(settings.profiles)
  const profileDraft = { a: names.a.trim() || 'Elternteil A', b: names.b.trim() || 'Elternteil B' }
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
        <p className="text-sm text-muted-foreground">Aktiv ist der gewählte Anbieter, sobald für ihn ein Key gespeichert oder die ChatGPT-Anmeldung erfolgt ist.</p>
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
        <h2 className="text-lg font-semibold">Google-Kalender</h2>
        <CalendarConnect settings={settings} onSettings={onChange} />
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Mobiler Zugriff (Pilot)</h2>
        <MobileAccessSection />
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Wochenbriefing & Hintergrund</h2>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="briefing-day">Wochentag</Label>
            <select
              id="briefing-day"
              className="h-9 rounded-md border bg-background px-2 text-sm"
              value={settings.briefing.weekday}
              onChange={async (e) => onChange(await window.api.settings.update({ briefing: { ...settings.briefing, weekday: Number(e.target.value) } }))}
            >
              {['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'].map((d, i) => (
                <option key={d} value={i}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="briefing-time">Uhrzeit</Label>
            <Input
              id="briefing-time"
              type="time"
              className="w-32"
              value={settings.briefing.time}
              onChange={async (e) => e.target.value && onChange(await window.api.settings.update({ briefing: { ...settings.briefing, time: e.target.value } }))}
            />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Switch id="autostart" checked={settings.autostart} onCheckedChange={async (v) => onChange(await window.api.settings.update({ autostart: v }))} />
          <Label htmlFor="autostart">Beim Anmelden starten</Label>
        </div>
        <p className="text-sm text-muted-foreground">
          Family Brain läuft im Hintergrund weiter, wenn Sie das Fenster schließen, damit das Briefing pünktlich entsteht. War der Rechner
          aus, wird es beim nächsten Start nachgeholt.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Familie</h2>
        {(['a', 'b'] as const).map((id) => (
          <div key={id} className="space-y-1">
            <Label htmlFor={`profile-${id}`}>{id === 'a' ? 'Name Elternteil 1' : 'Name Elternteil 2'}</Label>
            <Input id={`profile-${id}`} value={names[id]} onChange={(e) => setNames({ ...names, [id]: e.target.value })} />
          </div>
        ))}
        {!validProfileNames(profileDraft) && (
          <p className="text-sm text-destructive">Bitte zwei verschiedene Namen ohne Komma verwenden; „{SHARED_NAME}“ ist für gemeinsame Aufgaben reserviert.</p>
        )}
        <Button disabled={!validProfileNames(profileDraft)} onClick={async () => onChange(await window.api.settings.update({ profiles: profileDraft }))}>
          Namen speichern
        </Button>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Änderungen durch die KI</h2>
        <div className="flex items-center gap-3">
          <Switch
            id="auto-approve"
            checked={settings.autoApproveLocal}
            onCheckedChange={async (v) => onChange(await window.api.settings.update({ autoApproveLocal: v }))}
          />
          <Label htmlFor="auto-approve">Lokale Änderungen ohne Rückfrage übernehmen</Label>
        </div>
        <p className="text-sm text-muted-foreground">
          Gilt nur für Notizen, die Sie selbst im Chat beauftragen. Sobald ein Foto oder Dokument angehängt ist und für alles, was den
          Rechner verlässt (z. B. Kalender), fragt die App immer nach.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Backup, Updates & Hilfe</h2>
        <BackupSection />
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
