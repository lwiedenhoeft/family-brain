import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Input } from '@renderer/components/ui/input'
import { Label } from '@renderer/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@renderer/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@renderer/components/ui/select'
import { Switch } from '@renderer/components/ui/switch'
import { useEffect, useState } from 'react'
import { DEFAULT_MODELS, type Settings, type ThemeMode, type Tier } from '../../../shared/settings'
import { SHARED_NAME, validProfileNames } from '../../../shared/mobile'
import { BackupSection } from './backup-section'
import { CalendarConnect } from './calendar-connect'
import { CalendarFeeds } from './calendar-feeds'
import { MobileAccessSection } from './mobile-access'
import { CrashReportInfo } from './crash-report-info'
import { ProviderForm } from './provider-form'
import { SyncFolderWarning } from './sync-warning'

const TIER_LABEL: Record<Tier, string> = {
  fast: 'Modell „schnell“',
  reasoning: 'Modell „gründlich“'
}
const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag']
const THEMES: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Hell' },
  { value: 'dark', label: 'Dunkel' }
]

const GROUPS = [
  { id: 'ki', title: 'KI' },
  { id: 'familie', title: 'Familie' },
  { id: 'kalender', title: 'Kalender & Mobil' },
  { id: 'alltag', title: 'Briefing & Darstellung' },
  { id: 'daten', title: 'Daten & Hilfe' }
] as const
export type GroupId = (typeof GROUPS)[number]['id']

/** One card per topic; the heading names the region, so the jump bar and screen readers find it. */
function Group({ id, children }: { id: GroupId; children: React.ReactNode }): React.JSX.Element {
  const title = GROUPS.find((g) => g.id === id)!.title
  return (
    <section
      id={`einstellungen-${id}`}
      aria-labelledby={`einstellungen-${id}-titel`}
      className="scroll-mt-20 space-y-8 panel p-6"
    >
      <h2 id={`einstellungen-${id}-titel`} className="text-xl">
        {title}
      </h2>
      {children}
    </section>
  )
}

function Part({
  title,
  children
}: {
  title: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="space-y-4">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </div>
  )
}

export function SettingsPage({
  settings,
  onChange,
  focus
}: {
  settings: Settings
  onChange: (s: Settings) => void
  /** Card to scroll to when the page opens, e.g. from the hint under „Aufgaben“. */
  focus?: GroupId
}): React.JSX.Element {
  useEffect(() => {
    if (focus) document.getElementById(`einstellungen-${focus}`)?.scrollIntoView({ block: 'start' })
  }, [focus])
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
    <div className="max-w-3xl space-y-6">
      <SyncFolderWarning />
      <nav
        aria-label="Bereiche der Einstellungen"
        className="sticky -top-6 z-10 -mx-1 flex flex-wrap gap-1 bg-background px-1 pt-6 pb-2"
      >
        {GROUPS.map((g) => (
          <a
            key={g.id}
            href={`#einstellungen-${g.id}`}
            onClick={(e) => {
              // Scroll inside the app; a hash change would mean nothing to the single-page renderer.
              e.preventDefault()
              document.getElementById(`einstellungen-${g.id}`)?.scrollIntoView({ block: 'start' })
            }}
            className="rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {g.title}
          </a>
        ))}
      </nav>

      <Group id="ki">
        <Part title="Anbieter">
          <ProviderForm
            provider={provider}
            onChange={(p) => onChange({ ...settings, provider: p })}
          />
          <p className="text-sm text-muted-foreground">
            Aktiv ist der gewählte Anbieter, sobald für ihn ein Key gespeichert oder die
            ChatGPT-Anmeldung erfolgt ist.
          </p>
        </Part>
        <Part title="Modelle">
          <p className="text-sm text-muted-foreground">
            Leer lassen, um das Standardmodell zu verwenden.
          </p>
          {(['fast', 'reasoning'] as const).map((tier) => (
            <div key={tier} className="space-y-1">
              <Label htmlFor={`model-${tier}`}>{TIER_LABEL[tier]}</Label>
              <Input
                id={`model-${tier}`}
                placeholder={DEFAULT_MODELS[provider][tier]}
                value={models[provider][tier]}
                onChange={(e) => {
                  setSaved(false)
                  setModels({
                    ...models,
                    [provider]: { ...models[provider], [tier]: e.target.value.trim() }
                  })
                }}
              />
            </div>
          ))}
          <Button onClick={saveModels}>Modelle speichern</Button>
          {saved && <p role="status">Gespeichert.</p>}
        </Part>
        <Part title="Änderungen durch die KI">
          <div className="flex items-center gap-3">
            <Switch
              id="auto-approve"
              checked={settings.autoApproveLocal}
              onCheckedChange={async (v) =>
                onChange(await window.api.settings.update({ autoApproveLocal: v }))
              }
            />
            <Label htmlFor="auto-approve">Lokale Änderungen ohne Rückfrage übernehmen</Label>
          </div>
          <p className="text-sm text-muted-foreground">
            Gilt nur für Notizen, die Sie selbst im Chat beauftragen. Sobald ein Foto oder Dokument
            angehängt ist und für alles, was den Rechner verlässt (z. B. Kalender), fragt die App
            immer nach.
          </p>
        </Part>
      </Group>

      <Group id="familie">
        <Part title="Namen">
          {(['a', 'b'] as const).map((id) => (
            <div key={id} className="space-y-1">
              <Label htmlFor={`profile-${id}`}>
                {id === 'a' ? 'Name Elternteil 1' : 'Name Elternteil 2'}
              </Label>
              <Input
                id={`profile-${id}`}
                value={names[id]}
                onChange={(e) => setNames({ ...names, [id]: e.target.value })}
              />
            </div>
          ))}
          {!validProfileNames(profileDraft) && (
            <p className="text-sm text-destructive">
              Bitte zwei verschiedene Namen ohne Komma verwenden; „{SHARED_NAME}“ ist für gemeinsame
              Aufgaben reserviert.
            </p>
          )}
          <Button
            disabled={!validProfileNames(profileDraft)}
            onClick={async () =>
              onChange(await window.api.settings.update({ profiles: profileDraft }))
            }
          >
            Namen speichern
          </Button>
        </Part>
      </Group>

      <Group id="kalender">
        <Part title="Google-Kalender">
          <CalendarConnect settings={settings} onSettings={onChange} />
        </Part>
        <Part title="Weitere Kalender (.ics-Abos)">
          <CalendarFeeds />
        </Part>
        <Part title="Mobiler Zugriff (Pilot)">
          <MobileAccessSection settings={settings} onSettings={onChange} />
        </Part>
      </Group>

      <Group id="alltag">
        <Part title="Wochenbriefing & Hintergrund">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label htmlFor="briefing-day">Wochentag</Label>
              <Select
                value={String(settings.briefing.weekday)}
                onValueChange={async (v) =>
                  onChange(
                    await window.api.settings.update({
                      briefing: { ...settings.briefing, weekday: Number(v) }
                    })
                  )
                }
              >
                <SelectTrigger id="briefing-day" className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WEEKDAYS.map((d, i) => (
                    <SelectItem key={d} value={String(i)}>
                      {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="briefing-time">Uhrzeit</Label>
              <Input
                id="briefing-time"
                type="time"
                className="w-32"
                value={settings.briefing.time}
                onChange={async (e) =>
                  e.target.value &&
                  onChange(
                    await window.api.settings.update({
                      briefing: { ...settings.briefing, time: e.target.value }
                    })
                  )
                }
              />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Switch
              id="autostart"
              checked={settings.autostart}
              onCheckedChange={async (v) =>
                onChange(await window.api.settings.update({ autostart: v }))
              }
            />
            <Label htmlFor="autostart">Beim Anmelden starten</Label>
          </div>
          <p className="text-sm text-muted-foreground">
            Family Brain läuft im Hintergrund weiter, wenn Sie das Fenster schließen, damit das
            Briefing pünktlich entsteht. War der Rechner aus, wird es beim nächsten Start
            nachgeholt.
          </p>
        </Part>
        <Part title="Erscheinungsbild">
          <RadioGroup
            aria-label="Erscheinungsbild"
            className="flex flex-wrap gap-4"
            value={settings.theme}
            onValueChange={async (v) =>
              onChange(await window.api.settings.update({ theme: v as ThemeMode }))
            }
          >
            {THEMES.map((t) => (
              <div key={t.value} className="flex items-center gap-2">
                <RadioGroupItem id={`theme-${t.value}`} value={t.value} />
                <Label htmlFor={`theme-${t.value}`}>{t.label}</Label>
              </div>
            ))}
          </RadioGroup>
          <p className="text-sm text-muted-foreground">
            „System“ folgt der Einstellung von Windows bzw. macOS.
          </p>
        </Part>
      </Group>

      <Group id="daten">
        <Part title="Backup, Updates & Hilfe">
          <BackupSection />
        </Part>
        <Part title="Fehlerberichte">
          <CrashReportInfo />
          <div className="flex items-center gap-2">
            <Checkbox
              id="settings-crash-reports"
              checked={settings.crashReports}
              onCheckedChange={async (v) =>
                onChange(await window.api.settings.update({ crashReports: v === true }))
              }
            />
            <Label htmlFor="settings-crash-reports">Anonyme Fehlerberichte senden</Label>
          </div>
          <p className="text-sm text-muted-foreground">
            Änderungen wirken ab dem nächsten Start der App.
          </p>
        </Part>
      </Group>
    </div>
  )
}
