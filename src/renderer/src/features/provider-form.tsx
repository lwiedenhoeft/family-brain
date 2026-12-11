import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import { Label } from '@renderer/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@renderer/components/ui/radio-group'
import { Badge } from '@renderer/components/ui/badge'
import { CheckCircle2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { KeyTestResult, Provider } from '../../../shared/settings'
import { ChatGptConnect } from './chatgpt-connect'
import { LlmErrorNotice } from './llm-error'

const PROVIDERS: {
  id: Provider
  name: string
  recommended?: boolean
  /** Shown next to the name in the choice list. */
  note?: string
  steps: string[]
  /** Key page; absent for the ChatGPT plan, which signs in instead. */
  url?: string
  /** Shown when the provider has no voice input. */
  noVoice?: string
}[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    recommended: true,
    url: 'https://aistudio.google.com/app/apikey',
    steps: [
      'Google AI Studio öffnen und mit Ihrem Google-Konto anmelden.',
      '„API-Schlüssel erstellen“ wählen.',
      'Den Schlüssel kopieren und unten einfügen. Der Schlüssel ist kostenlos.'
    ]
  },
  {
    id: 'openai',
    name: 'OpenAI',
    url: 'https://platform.openai.com/api-keys',
    steps: [
      'Bei OpenAI anmelden.',
      '„Create new secret key“ wählen.',
      'Den Schlüssel kopieren und unten einfügen. Die Nutzung ist kostenpflichtig.'
    ]
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    url: 'https://console.anthropic.com/settings/keys',
    steps: [
      'In der Anthropic Console anmelden.',
      '„Create Key“ wählen.',
      'Den Schlüssel kopieren und unten einfügen. Die Nutzung ist kostenpflichtig.'
    ],
    noVoice: 'Hinweis: Mit Anthropic gibt es keine Spracheingabe. Dafür OpenAI oder Gemini wählen.'
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT-Abo',
    note: 'für ChatGPT Plus oder Pro, kein Key nötig',
    steps: [
      '„Mit ChatGPT anmelden“ wählen. Ihr Browser öffnet sich.',
      'Mit Ihrem ChatGPT-Konto anmelden und der Nutzung durch Family Brain zustimmen.',
      'Zurück zu Family Brain wechseln. Nötig ist ChatGPT Plus oder Pro; die Nutzung zählt zum Kontingent Ihres Abos.'
    ],
    noVoice:
      'Hinweis: Spracheingabe ist mit dem ChatGPT-Abo nicht verfügbar. Dafür OpenAI oder Gemini wählen.'
  }
]

interface Props {
  provider: Provider
  /** Called on every selection and after a successful key test; `ready` = a key is stored and active. */
  onChange: (provider: Provider, ready: boolean) => void
  onOpenSettings?: () => void
}

export function ProviderForm({ provider, onChange, onOpenSettings }: Props): React.JSX.Element {
  const [hasKey, setHasKey] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [testing, setTesting] = useState(false)
  const [signingIn, setSigningIn] = useState(false)
  const [result, setResult] = useState<KeyTestResult | null>(null)

  useEffect(() => {
    let current = true
    setResult(null)
    setHasKey(false)
    if (provider === 'chatgpt') return
    void window.api.llm.hasKey(provider).then((stored) => current && setHasKey(stored))
    return () => {
      current = false
    }
  }, [provider])

  const info = PROVIDERS.find((p) => p.id === provider)!

  async function select(next: Provider): Promise<void> {
    onChange(next, false)
    // A provider with a stored key becomes active right away; no need to re-enter it.
    if (await window.api.llm.activate(next)) onChange(next, true)
  }

  async function test(): Promise<void> {
    const tested = provider
    setTesting(true)
    setResult(null)
    const r = await window.api.llm.testKey(tested, apiKey.trim())
    setTesting(false)
    setResult(r)
    if (r.ok) {
      setApiKey('')
      setHasKey(true)
      onChange(tested, true)
    }
  }

  return (
    <div className="space-y-6">
      {/* Locked while testing or signing in so a late result can never land on another provider. */}
      <RadioGroup
        value={provider}
        onValueChange={(v) => void select(v as Provider)}
        disabled={testing || signingIn}
        aria-label="KI-Anbieter"
      >
        {PROVIDERS.map((p) => (
          <div key={p.id} className="flex items-center gap-2">
            <RadioGroupItem value={p.id} id={`provider-${p.id}`} />
            <Label htmlFor={`provider-${p.id}`}>
              {p.name}
              {p.recommended && <Badge variant="success">Empfohlen</Badge>}
              {p.note && <span className="text-xs text-muted-foreground">({p.note})</span>}
            </Label>
          </div>
        ))}
      </RadioGroup>

      <div className="space-y-2 panel p-5">
        <p className="font-medium">
          {info.url
            ? `So bekommen Sie einen Key für ${info.name}:`
            : 'So melden Sie sich mit Ihrem ChatGPT-Abo an:'}
        </p>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          {info.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        {info.url && (
          <a href={info.url} target="_blank" rel="noreferrer" className="text-sm underline">
            Key-Seite von {info.name} öffnen
          </a>
        )}
        {info.noVoice && <p className="text-sm text-muted-foreground">{info.noVoice}</p>}
      </div>

      {provider === 'chatgpt' ? (
        <ChatGptConnect
          key={provider}
          onReady={(ready) => onChange('chatgpt', ready)}
          onBusy={setSigningIn}
        />
      ) : (
        <>
          {hasKey && (
            <p
              className="flex items-center gap-2 text-sm font-medium text-success"
              data-testid="key-status"
            >
              <CheckCircle2 className="size-4" /> Key gespeichert
            </p>
          )}

          <div className="space-y-2">
            <Label htmlFor="api-key">{hasKey ? 'Neuen Key eingeben (optional)' : 'API-Key'}</Label>
            <div className="flex gap-2">
              <Input
                id="api-key"
                type="password"
                autoComplete="off"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
              <Button onClick={test} disabled={!apiKey.trim() || testing}>
                {testing ? 'Wird geprüft …' : 'Key testen'}
              </Button>
            </div>
          </div>

          {result?.ok && (
            <p role="status" className="flex items-center gap-2 text-sm font-medium text-success">
              <CheckCircle2 className="size-4" /> Key funktioniert und wurde sicher gespeichert.
            </p>
          )}
          {result && !result.ok && (
            <LlmErrorNotice reason={result.reason} onOpenSettings={onOpenSettings} />
          )}
        </>
      )}
    </div>
  )
}
