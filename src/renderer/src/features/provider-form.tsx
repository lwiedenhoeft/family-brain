import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import { Label } from '@renderer/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@renderer/components/ui/radio-group'
import { CheckCircle2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { KeyTestResult, Provider } from '../../../shared/settings'
import { LlmErrorNotice } from './llm-error'

const PROVIDERS: { id: Provider; name: string; recommended?: boolean; steps: string[]; url: string }[] = [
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
    steps: ['Bei OpenAI anmelden.', '„Create new secret key“ wählen.', 'Den Schlüssel kopieren und unten einfügen. Die Nutzung ist kostenpflichtig.']
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    url: 'https://console.anthropic.com/settings/keys',
    steps: ['In der Anthropic Console anmelden.', '„Create Key“ wählen.', 'Den Schlüssel kopieren und unten einfügen. Die Nutzung ist kostenpflichtig.']
  }
]

interface Props {
  initialProvider: Provider
  onSaved?: (provider: Provider) => void
  onOpenSettings?: () => void
}

export function ProviderForm({ initialProvider, onSaved, onOpenSettings }: Props): React.JSX.Element {
  const [provider, setProvider] = useState<Provider>(initialProvider)
  const [hasKey, setHasKey] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [testing, setTesting] = useState(false)
  const [result, setResult] = useState<KeyTestResult | null>(null)

  useEffect(() => {
    setResult(null)
    void window.api.llm.hasKey(provider).then(setHasKey)
  }, [provider])

  const info = PROVIDERS.find((p) => p.id === provider)!

  async function test(): Promise<void> {
    setTesting(true)
    setResult(null)
    const r = await window.api.llm.testKey(provider, apiKey.trim())
    setTesting(false)
    setResult(r)
    if (r.ok) {
      setApiKey('')
      setHasKey(true)
      onSaved?.(provider)
    }
  }

  return (
    <div className="space-y-6">
      <RadioGroup value={provider} onValueChange={(v) => setProvider(v as Provider)} aria-label="KI-Anbieter">
        {PROVIDERS.map((p) => (
          <div key={p.id} className="flex items-center gap-2">
            <RadioGroupItem value={p.id} id={`provider-${p.id}`} />
            <Label htmlFor={`provider-${p.id}`}>
              {p.name}
              {p.recommended && <span className="rounded bg-secondary px-1.5 py-0.5 text-xs">Empfohlen</span>}
            </Label>
          </div>
        ))}
      </RadioGroup>

      <div className="space-y-2 rounded-lg border p-4">
        <p className="font-medium">So bekommen Sie einen Key für {info.name}:</p>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          {info.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <a href={info.url} target="_blank" rel="noreferrer" className="text-sm underline">
          Key-Seite von {info.name} öffnen
        </a>
      </div>

      {hasKey && (
        <p className="flex items-center gap-2 text-sm" data-testid="key-status">
          <CheckCircle2 className="size-4" /> Key gespeichert
        </p>
      )}

      <div className="space-y-2">
        <Label htmlFor="api-key">{hasKey ? 'Neuen Key eingeben (optional)' : 'API-Key'}</Label>
        <div className="flex gap-2">
          <Input id="api-key" type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
          <Button onClick={test} disabled={!apiKey.trim() || testing}>
            {testing ? 'Wird geprüft …' : 'Key testen'}
          </Button>
        </div>
      </div>

      {result?.ok && <p role="status">Key funktioniert und wurde sicher gespeichert.</p>}
      {result && !result.ok && <LlmErrorNotice reason={result.reason} onOpenSettings={onOpenSettings} />}
    </div>
  )
}
