import { cn } from '@renderer/lib/utils'
import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Label } from '@renderer/components/ui/label'
import { useEffect, useState } from 'react'
import type { Provider, Settings } from '../../../shared/settings'
import { CalendarConnect } from './calendar-connect'
import { CrashReportInfo } from './crash-report-info'
import { MobileSetupWizard } from './mobile-setup-wizard'
import { ProviderForm } from './provider-form'
import { SyncFolderWarning } from './sync-warning'

const STEPS = ['Willkommen', 'KI-Anbieter', 'Google-Kalender', 'Auf dem Handy', 'Fehlerberichte', 'Fertig'] as const
const PHONE = 3

export function Onboarding({ settings, onDone }: { settings: Settings; onDone: () => void }): React.JSX.Element {
  const [step, setStep] = useState(0)
  const [provider, setProvider] = useState<Provider>(settings.provider)
  const [keyReady, setKeyReady] = useState(false)
  const [crashReports, setCrashReports] = useState(settings.crashReports)
  // The phone guide saves as it goes; coming back to its step must show those values.
  const [phoneSettings, setPhoneSettings] = useState(settings)
  // Mobile access stays off unless the family goes through Notion here; until then the step offers only „Später“.
  const [phoneConnected, setPhoneConnected] = useState(false)

  useEffect(() => {
    void window.api.llm.activate(settings.provider).then(setKeyReady)
  }, [settings.provider])

  const canContinue = step !== 1 || keyReady

  async function finish(): Promise<void> {
    await window.api.settings.update({ provider, crashReports, onboardingDone: true })
    onDone()
  }

  return (
    <div className="mx-auto flex h-screen max-w-2xl flex-col gap-6 p-8">
      <ol className="flex flex-wrap gap-1.5 text-sm" aria-label="Fortschritt">
        {STEPS.map((name, i) => (
          <li
            key={name}
            aria-current={i === step ? 'step' : undefined}
            className={cn(
              'rounded-full px-3 py-1',
              i === step ? 'bg-primary font-semibold text-primary-foreground' : i < step ? 'bg-secondary text-foreground' : 'text-muted-foreground'
            )}
          >
            {i + 1}. {name}
          </li>
        ))}
      </ol>

      <h1 className="text-3xl">{STEPS[step]}</h1>

      <div className="panel min-h-0 space-y-4 overflow-auto p-6">
        {step === 0 && (
          <>
            <p>
              Willkommen bei Family Brain! In wenigen Schritten richten wir die App ein. Ihre Daten bleiben auf diesem
              Rechner – nur für KI-Antworten wird der nötige Ausschnitt an den von Ihnen gewählten KI-Anbieter gesendet.
            </p>
            <SyncFolderWarning />
          </>
        )}
        {step === 1 && (
          <ProviderForm
            provider={provider}
            onChange={(p, ready) => {
              setProvider(p)
              setKeyReady(ready)
            }}
          />
        )}
        {step === 2 && (
          <>
            <p>
              Verbinden Sie Ihren Google-Kalender, damit Family Brain Ihre Termine zeigt und neue Termine vorschlagen kann. Termine werden
              nur nach Ihrer Bestätigung eingetragen. Das geht auch später in den Einstellungen.
            </p>
            <CalendarConnect settings={settings} onSettings={() => undefined} showChoice={false} />
          </>
        )}
        {step === PHONE && (
          <>
            <p>
              Aufgaben unterwegs in Claude, ChatGPT oder Gemini sehen – auch wenn dieser Rechner aus ist. Das ist freiwillig und
              geht auch später in den Einstellungen.
            </p>
            <MobileSetupWizard
              settings={phoneSettings}
              start={phoneConnected ? 3 : 1}
              onSettings={setPhoneSettings}
              onConnected={() => setPhoneConnected(true)}
            />
          </>
        )}
        {step === 4 && (
          <>
            <p>Sie können uns helfen, Abstürze zu finden. Das ist freiwillig und jederzeit in den Einstellungen änderbar.</p>
            <CrashReportInfo />
            <div className="flex items-center gap-2">
              <Checkbox id="crash-reports" checked={crashReports} onCheckedChange={(v) => setCrashReports(v === true)} />
              <Label htmlFor="crash-reports">Anonyme Fehlerberichte senden, um die App zu verbessern</Label>
            </div>
          </>
        )}
        {step === 5 && <p>Alles eingerichtet. Viel Freude mit Family Brain!</p>}
      </div>

      <div className="mt-auto flex justify-between">
        <Button variant="outline" onClick={() => setStep(step - 1)} disabled={step === 0}>
          Zurück
        </Button>
        {step < STEPS.length - 1 ? (
          <div className="flex gap-2">
            {(step === 2 || (step === PHONE && !phoneConnected)) && (
              <Button variant="ghost" onClick={() => setStep(step + 1)}>
                Später
              </Button>
            )}
            {(step !== PHONE || phoneConnected) && (
              <Button onClick={() => setStep(step + 1)} disabled={!canContinue}>
                Weiter
              </Button>
            )}
          </div>
        ) : (
          <Button onClick={finish}>Los geht’s</Button>
        )}
      </div>
    </div>
  )
}
