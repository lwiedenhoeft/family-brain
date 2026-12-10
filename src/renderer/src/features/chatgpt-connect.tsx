import { Button } from '@renderer/components/ui/button'
import { CheckCircle2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  CHATGPT_USAGE_URL,
  type ChatGptSignInResult,
  type ChatGptStatus,
  type LlmErrorKind
} from '../../../shared/settings'
import { LlmErrorNotice } from './llm-error'

type SignInFailure = Extract<ChatGptSignInResult, { ok: false }>['reason']

const SIGN_IN_TEXT: Partial<Record<SignInFailure, string>> = {
  cancelled: 'Die Anmeldung wurde abgebrochen.',
  timeout: 'Die Anmeldung hat zu lange gedauert. Bitte erneut starten.',
  failed: 'Die Anmeldung ist fehlgeschlagen. Bitte erneut versuchen.',
  'no-plan-scope':
    'Ohne Freigabe Ihres ChatGPT-Abos kann Family Brain keine Anfragen stellen. Bitte erneut anmelden und der Nutzung zustimmen.'
}

/** Sign-in instead of a key field; the UI only learns connected/not connected and the e-mail. */
export function ChatGptConnect({
  onReady
}: {
  onReady: (ready: boolean) => void
}): React.JSX.Element {
  const [status, setStatus] = useState<ChatGptStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<SignInFailure | null>(null)
  const [revokeFailed, setRevokeFailed] = useState(false)

  useEffect(() => {
    void window.api.chatgpt.status().then(setStatus)
  }, [])

  async function signIn(): Promise<void> {
    setBusy(true)
    setFailure(null)
    setRevokeFailed(false)
    const r = await window.api.chatgpt.signIn()
    setBusy(false)
    if (!r.ok) return setFailure(r.reason)
    setStatus({ connected: true, email: r.email })
    onReady(true)
  }

  async function signOut(): Promise<void> {
    setBusy(true)
    const r = await window.api.chatgpt.signOut()
    setBusy(false)
    setRevokeFailed(!r.revoked)
    setStatus({ connected: false })
    onReady(false)
  }

  if (!status) return <p className="text-sm text-muted-foreground">Wird geladen …</p>

  return (
    <div className="space-y-3">
      {status.connected ? (
        <>
          <p className="flex items-center gap-2 text-sm" data-testid="chatgpt-status">
            <CheckCircle2 className="size-4" /> Mit ChatGPT verbunden ({status.email})
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" onClick={signOut} disabled={busy}>
              Abmelden
            </Button>
            <a
              href={CHATGPT_USAGE_URL}
              target="_blank"
              rel="noreferrer"
              className="text-sm underline"
            >
              Nutzung ansehen
            </a>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm" data-testid="chatgpt-status">
            Nicht verbunden
          </p>
          <Button onClick={signIn} disabled={busy}>
            {busy
              ? 'Bitte im Browser anmelden …'
              : failure
                ? 'Erneut anmelden'
                : 'Mit ChatGPT anmelden'}
          </Button>
        </>
      )}
      {failure && SIGN_IN_TEXT[failure] && (
        <p role="alert" className="text-sm text-destructive">
          {SIGN_IN_TEXT[failure]}
        </p>
      )}
      {failure && !SIGN_IN_TEXT[failure] && (
        <LlmErrorNotice reason={failure as LlmErrorKind | 'encryption-unavailable'} />
      )}
      {revokeFailed && (
        <p role="status" className="text-sm">
          OpenAI war beim Abmelden nicht erreichbar. Family Brain hat die Anmeldung gelöscht;
          trennen Sie die Verbindung bitte zusätzlich in den{' '}
          {/* OpenAI: app access is managed under Settings → Usage. */}
          <a href={CHATGPT_USAGE_URL} target="_blank" rel="noreferrer" className="underline">
            ChatGPT-Einstellungen
          </a>
          .
        </p>
      )}
    </div>
  )
}
