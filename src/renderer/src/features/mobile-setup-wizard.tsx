import { Badge } from '@renderer/components/ui/badge'
import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Label } from '@renderer/components/ui/label'
import { QrCode } from '@renderer/components/qr-code'
import { cn } from '@renderer/lib/utils'
import { Check } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { buildMobilePrompt, MOBILE_CONSENT, type MobileProblem } from '../../../shared/mobile'
import type { MobileGuide, PhoneApp, Settings } from '../../../shared/settings'

const SETUP_ERROR: Record<string, string> = {
  cancelled: 'Anmeldung bei Notion abgebrochen.',
  timeout: 'Die Anmeldung hat zu lange gedauert. Bitte erneut versuchen.',
  failed: 'Die Anmeldung bei Notion ist fehlgeschlagen. Bitte erneut versuchen.',
  'encryption-unavailable':
    'Die Anmeldung kann nicht sicher gespeichert werden, weil kein Schlüsselbund verfügbar ist.'
}

const APPS: Record<
  PhoneApp,
  { name: string; badge: string; variant: 'success' | 'secondary' | 'outline'; summary: string }
> = {
  claude: {
    name: 'Claude',
    badge: 'Empfohlen',
    variant: 'success',
    summary:
      'Aufgaben lesen, anlegen und abhaken, Termine über Google Kalender – direkt in der Claude-App, ohne API-Key.'
  },
  chatgpt: {
    name: 'ChatGPT (OpenAI)',
    badge: 'Verfügbar',
    variant: 'secondary',
    summary:
      'Notion- und Google-Kalender-Connectoren in ChatGPT. Je nach Konto kann ChatGPT unterwegs nur lesen; abhaken geht dann in der Notion-App.'
  },
  gemini: {
    name: 'Gemini (Google)',
    badge: 'Kalender + Notion-App',
    variant: 'outline',
    summary:
      'Termine direkt in Gemini über Google Kalender. Gemini hat keinen eingebauten Notion-Connector: Aufgaben öffnen Sie unterwegs per Direkt-Link in der kostenlosen Notion-App (oder ergänzend in Claude).'
  }
}

const PHONE_STEPS: Record<PhoneApp, string[]> = {
  claude: [
    'Claude-App öffnen → Einstellungen → Connectoren → „Notion“ und „Google Calendar“ verbinden.',
    'Die fertige Anweisung unten kopieren und als neues Projekt „Familie“ einfügen.',
    'Schreibzugriffe jedes Mal einzeln bestätigen, nicht auf „Immer erlauben“ stellen.'
  ],
  chatgpt: [
    'ChatGPT-App öffnen → Einstellungen → Apps & Connectoren → „Notion“ und „Google Calendar“ verbinden.',
    'Die fertige Anweisung unten kopieren und als Projekt oder erste Nachricht einfügen.',
    'Fehlt der Schreibzugriff in Ihrem Konto: Aufgaben direkt in der Notion-App abhaken.'
  ],
  gemini: [
    'In der Gemini-App unter Erweiterungen „Google Workspace“ einschalten – dann kennt Gemini Ihre Termine.',
    'Den QR-Code scannen: Er öffnet „Family Brain – Aufgaben“ in der Notion-App. Am besten als Verknüpfung auf den Startbildschirm legen.',
    'Optional: ein kostenloses Claude-Konto nur fürs Handy, um Aufgaben per Chat zu ändern.'
  ]
}

const CONNECTOR_URL: Record<'claude' | 'chatgpt', string> = {
  claude: 'https://claude.ai/settings/connectors',
  chatgpt: 'https://chatgpt.com/#settings/Connectors'
}

// The phone check reports why the sync failed instead of claiming nothing arrived.
const CHECK_PROBLEM: Record<MobileProblem, string> = {
  reauth: 'Die Verbindung zu Notion muss erneuert werden. Das geht in den Einstellungen.',
  schema: 'In Notion wurden Spalten verändert; der Abgleich ist angehalten.',
  format: 'Notion antwortet anders als erwartet; der Abgleich ist angehalten.',
  'too-many': 'In Notion stehen mehr als 100 Einträge; der Abgleich ist angehalten.',
  unavailable: 'Notion ist gerade nicht erreichbar. Bitte gleich noch einmal prüfen.'
}

export type WizardStep = 1 | 2 | 3 | 4
const STEP_NAMES = ['App wählen', 'Notion verbinden', 'Handy verbinden', 'Kurz prüfen'] as const

function AppChoice({
  value,
  onChange,
  compact = false
}: {
  value: PhoneApp
  onChange: (app: PhoneApp) => void
  compact?: boolean
}): React.JSX.Element {
  return (
    <div
      role="radiogroup"
      aria-label="Handy-App"
      className={cn('grid gap-2', compact ? 'grid-cols-3' : 'sm:grid-cols-3')}
      onKeyDown={(e) => {
        // Arrow keys move the choice, as in a native radio group.
        const step =
          e.key === 'ArrowRight' || e.key === 'ArrowDown'
            ? 1
            : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
              ? -1
              : 0
        if (!step) return
        e.preventDefault()
        const apps = Object.keys(APPS) as PhoneApp[]
        const next = apps[(apps.indexOf(value) + step + apps.length) % apps.length]!
        onChange(next)
        e.currentTarget.querySelector<HTMLElement>(`[data-app="${next}"]`)?.focus()
      }}
    >
      {(Object.keys(APPS) as PhoneApp[]).map((app) => (
        <button
          key={app}
          type="button"
          role="radio"
          aria-checked={value === app}
          tabIndex={value === app ? 0 : -1}
          data-app={app}
          aria-label={APPS[app].name}
          aria-describedby={compact ? undefined : `phone-app-${app}`}
          onClick={() => onChange(app)}
          className={cn(
            'space-y-1.5 rounded-xl border p-3 text-left transition-colors',
            value === app ? 'border-primary bg-accent/40' : 'hover:bg-muted/60'
          )}
        >
          <span className="flex flex-wrap items-center gap-1.5 font-medium">
            {APPS[app].name}
            {!compact && <Badge variant={APPS[app].variant}>{APPS[app].badge}</Badge>}
          </span>
          {!compact && (
            <span id={`phone-app-${app}`} className="block text-xs text-muted-foreground">
              {APPS[app].summary}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

/**
 * Guided phone setup, used in the onboarding and in the settings. Mobile access stays off until
 * step 2 succeeds; `start={3}` reopens the phone instructions without a new Notion login.
 */
export function MobileSetupWizard({
  settings,
  start = 1,
  loginPending = false,
  onSettings,
  onConnected,
  onDone
}: {
  settings: Settings
  start?: WizardStep
  /** A Notion login started earlier (e.g. before the settings were left) is still open in the browser. */
  loginPending?: boolean
  /** Every saved change goes up, so the app-wide settings never lag behind the guide. */
  onSettings?: (s: Settings) => void
  /** Mobile access was just turned on (step 2). */
  onConnected?: () => void
  /** "Fertig" in the last step; the onboarding has its own buttons and leaves this out. */
  onDone?: () => void
}): React.JSX.Element {
  const [step, setStep] = useState<WizardStep>(loginPending ? 2 : start)
  const [guide, setGuide] = useState<MobileGuide>(settings.mobileGuide)
  const [agreed, setAgreed] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [databaseUrl, setDatabaseUrl] = useState(settings.notionDatabaseUrl)
  const [copied, setCopied] = useState(false)
  const [checking, setChecking] = useState(false)
  const [arrived, setArrived] = useState<{ id: number; title: string } | null>(null)
  const [missed, setMissed] = useState(false)
  const [testDeleted, setTestDeleted] = useState(false)
  const [checkError, setCheckError] = useState<string | null>(null)
  const known = useRef<Set<number> | null>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const saveGuide = (patch: Partial<MobileGuide>): void => {
    const next = { ...guide, ...patch }
    setGuide(next)
    void window.api.settings.update({ mobileGuide: next }).then((s) => onSettings?.(s))
  }

  // The phone check counts only tasks that arrive after this step was opened; it waits for that list.
  const [knownReady, setKnownReady] = useState(false)
  useEffect(() => {
    if (step !== 4 || known.current) return
    void window.api.tasks.list(true).then((all) => {
      known.current = new Set(all.map((t) => t.id))
      if (mounted.current) setKnownReady(true)
    })
  }, [step])

  async function connect(): Promise<void> {
    setConnecting(true)
    setError(null)
    try {
      const r = await window.api.mobile.setup()
      if (!mounted.current) return
      if (!r.ok) return setError(SETUP_ERROR[r.reason] ?? SETUP_ERROR['failed']!)
      const fresh = await window.api.settings.get()
      setDatabaseUrl(fresh.notionDatabaseUrl)
      onSettings?.(fresh)
      onConnected?.()
      setStep(3)
    } catch {
      if (mounted.current) setError(SETUP_ERROR['failed']!)
    } finally {
      if (mounted.current) setConnecting(false)
    }
  }

  async function check(): Promise<void> {
    const before = known.current
    if (!before) return
    setChecking(true)
    setMissed(false)
    setCheckError(null)
    try {
      const status = await window.api.mobile.syncNow()
      if (status.state === 'on' && status.problem) {
        if (mounted.current) setCheckError(CHECK_PROBLEM[status.problem])
        return
      }
      const all = await window.api.tasks.list(true)
      const fresh = all.find((t) => t.external && !before.has(t.id))
      if (!mounted.current) return
      if (fresh) {
        setArrived({ id: fresh.id, title: fresh.title })
        saveGuide({ tested: true })
      } else setMissed(true)
    } catch {
      if (mounted.current) setCheckError(CHECK_PROBLEM.unavailable)
    } finally {
      if (mounted.current) setChecking(false)
    }
  }

  // Also true for a login this guide did not start itself; the old one finishes in the browser.
  const busy = connecting || loginPending
  const app = guide.app
  // Connected installations without a learned address yet still get the connector code.
  const qr =
    app === 'gemini'
      ? databaseUrl && {
          value: databaseUrl,
          label: 'QR-Code: „Family Brain – Aufgaben“ in Notion öffnen'
        }
      : { value: CONNECTOR_URL[app], label: `QR-Code: Connectoren in ${APPS[app].name} öffnen` }

  return (
    <div className="space-y-5 text-sm">
      <ol className="flex flex-wrap gap-1.5 text-xs" aria-label="Schritte der Handy-Einrichtung">
        {STEP_NAMES.map((name, i) => (
          <li
            key={name}
            aria-current={i + 1 === step ? 'step' : undefined}
            className={cn(
              'rounded-full px-2.5 py-0.5',
              i + 1 === step
                ? 'bg-primary font-semibold text-primary-foreground'
                : i + 1 < step
                  ? 'bg-secondary'
                  : 'text-muted-foreground'
            )}
          >
            {i + 1}. {name}
          </li>
        ))}
      </ol>

      {step === 1 && (
        <section aria-label="App wählen" className="space-y-4">
          <p>Mit welcher KI-App auf dem Handy möchten Sie Aufgaben und Termine sehen?</p>
          <AppChoice value={app} onChange={(a) => saveGuide({ app: a })} />
          <div className="space-y-2 rounded-xl border p-4">
            <ul className="list-disc space-y-1 pl-5" aria-label="Was übertragen wird">
              {MOBILE_CONSENT.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <div className="flex items-center gap-2">
              <Checkbox
                id="mobile-consent"
                checked={agreed}
                onCheckedChange={(v) => setAgreed(v === true)}
              />
              <Label htmlFor="mobile-consent">Ich habe das gelesen und bin einverstanden</Label>
            </div>
          </div>
          <Button disabled={!agreed} onClick={() => setStep(2)}>
            Weiter
          </Button>
        </section>
      )}

      {step === 2 && (
        <section aria-label="Notion verbinden" className="space-y-3">
          <p>
            Family Brain legt in Ihrem Notion die Datenbank „Family Brain – Aufgaben“ an. Die
            Anmeldung öffnet sich im Browser.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={!agreed || busy} onClick={() => void connect()}>
              {busy ? 'Warte auf Browser …' : 'Mit Notion verbinden'}
            </Button>
            <Button
              variant="link"
              className="px-0"
              onClick={() => void window.api.mobile.openLink('notion-signup')}
            >
              Noch kein Notion-Konto? Kostenlos anlegen
            </Button>
          </div>
          {busy && (
            <p className="text-muted-foreground">
              Im Browser bei Notion anmelden und „Family Brain“ freigeben …
            </p>
          )}
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => setStep(1)}>
            Zurück
          </Button>
        </section>
      )}

      {step === 3 && (
        <section aria-label="Handy verbinden" className="space-y-4">
          <p role="status" className="font-medium text-primary">
            <Check className="mr-1 inline size-4" />
            Verbunden: Die Datenbank „Family Brain – Aufgaben“ ist bereit.
          </p>
          <AppChoice value={app} onChange={(a) => saveGuide({ app: a })} compact />
          <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
            <ol
              className="list-decimal space-y-2 pl-5"
              aria-label={`Schritte für ${APPS[app].name}`}
            >
              {PHONE_STEPS[app].map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            {qr && (
              <figure className="space-y-1 text-center">
                <QrCode value={qr.value} label={qr.label} />
                <figcaption className="text-xs text-muted-foreground">
                  Mit dem Handy scannen
                </figcaption>
              </figure>
            )}
          </div>
          {app !== 'gemini' && (
            <div className="space-y-2 rounded-xl bg-muted/60 p-4">
              <p className="font-medium">Fertige Anweisung für Ihr Handy</p>
              <pre
                className="font-sans text-xs whitespace-pre-wrap"
                aria-label="Anweisung für das Handy"
              >
                {buildMobilePrompt(settings.profiles)}
              </pre>
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  await window.api.mobile.copyPrompt()
                  setCopied(true)
                }}
              >
                {copied ? 'Kopiert' : 'Anweisung kopieren'}
              </Button>
            </div>
          )}
          <div className="space-y-2 rounded-xl border p-4">
            <p className="font-medium">Zweites Elternteil einladen</p>
            <p>
              In Notion oben rechts auf „Teilen“ klicken und {settings.profiles.b} mit „Kann
              bearbeiten“ einladen.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Button
                variant="outline"
                size="sm"
                disabled={!databaseUrl}
                onClick={() => void window.api.mobile.openLink('database')}
              >
                Datenbank in Notion zum Teilen öffnen
              </Button>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="partner-shared"
                  checked={guide.partnerShared}
                  onCheckedChange={(v) => saveGuide({ partnerShared: v === true })}
                />
                <Label htmlFor="partner-shared">Mit dem zweiten Elternteil geteilt</Label>
              </div>
            </div>
          </div>
          <Button onClick={() => setStep(4)}>Weiter</Button>
        </section>
      )}

      {step === 4 && (
        <section aria-label="Kurz prüfen" className="space-y-3">
          <p>
            Legen Sie auf dem Handy eine Aufgabe an, z. B. „Test vom Handy“ in „Family Brain –
            Aufgaben“. Dann hier prüfen.
          </p>
          {checkError && (
            <p role="alert" className="text-destructive">
              {checkError}
            </p>
          )}
          {arrived ? (
            <div className="space-y-2">
              <Badge variant="success" role="status">
                <Check />
                Angekommen: „{arrived.title}“ – Ihr Handy ist verbunden!
              </Badge>
              <div>
                {testDeleted ? (
                  <p className="text-muted-foreground">Die Testaufgabe ist wieder gelöscht.</p>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await window.api.tasks.delete(arrived.id)
                      setTestDeleted(true)
                    }}
                  >
                    Testaufgabe wieder löschen
                  </Button>
                )}
              </div>
            </div>
          ) : (
            missed && (
              <p role="status" className="text-muted-foreground">
                Noch keine neue Aufgabe aus Notion gesehen. Falls Sie gerade erst gespeichert haben,
                warten Sie 5 Sekunden und prüfen erneut.
              </p>
            )
          )}
          <div className="flex flex-wrap gap-2">
            <Button disabled={checking || !knownReady} onClick={() => void check()}>
              {checking ? 'Prüfe …' : 'Jetzt prüfen'}
            </Button>
            {onDone && (
              <Button variant="ghost" onClick={onDone}>
                {arrived ? 'Fertig' : 'Später testen'}
              </Button>
            )}
            <Button variant="ghost" onClick={() => setStep(3)}>
              Zurück
            </Button>
          </div>
        </section>
      )}
    </div>
  )
}
