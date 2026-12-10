import { Button } from '@renderer/components/ui/button'
import { Mic, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NO_VOICE_PROVIDERS, type Provider } from '../../../shared/settings'
import type { TranscribeResult } from '../../../shared/voice'

const MAX_MS = 2 * 60_000

export const VOICE_ERROR: Record<Exclude<TranscribeResult, { ok: true }>['reason'], string> = {
  unsupported: 'Spracheingabe ist mit diesem KI-Anbieter nicht verfügbar.',
  'no-key': 'Für den gewählten KI-Anbieter ist kein Key gespeichert.',
  'invalid-key': 'Der Key wurde abgelehnt.',
  quota: 'Das Kontingent beim KI-Anbieter ist erschöpft.',
  unavailable: 'Der KI-Anbieter ist gerade nicht erreichbar.',
  unknown: 'Die Aufnahme konnte nicht umgewandelt werden.',
  // Only reachable through the ChatGPT plan, which never transcribes; kept for a complete mapping.
  'plan-quota': 'Das Kontingent Ihres ChatGPT-Abos ist für den Moment aufgebraucht.',
  'not-eligible': 'Ihr ChatGPT-Konto kann hier nicht genutzt werden.',
  'signed-out': 'Die Verbindung zu ChatGPT wurde getrennt.',
  'plan-model': 'Dieses Modell ist mit Ihrem ChatGPT-Abo nicht verfügbar.'
}

interface Recording {
  stream: MediaStream
  recorder: MediaRecorder
  timer: ReturnType<typeof setTimeout>
  /** Set on unmount: the audio is dropped instead of being sent to the provider. */
  aborted: boolean
}

/** Shown in place of a tooltip: disabled buttons hide their title on hover in many setups. */
export function VoiceHint({
  provider,
  onOpenSettings
}: {
  provider: Provider
  onOpenSettings: () => void
}): React.JSX.Element | null {
  if (!NO_VOICE_PROVIDERS.includes(provider)) return null
  return (
    <p className="text-xs text-muted-foreground">
      Spracheingabe braucht OpenAI oder Gemini.{' '}
      <button type="button" className="underline" onClick={onOpenSettings}>
        In den Einstellungen wechseln
      </button>
    </p>
  )
}

/** Records with MediaRecorder; the audio is transcribed by the active provider (never Chromium's speech service). */
export function MicButton({
  provider,
  onText,
  onError
}: {
  provider: Provider
  onText: (t: string) => void
  onError: (m: string) => void
}): React.JSX.Element {
  const [state, setState] = useState<'idle' | 'starting' | 'recording' | 'transcribing'>('idle')
  const active = useRef<Recording | null>(null)
  const mounted = useRef(true)
  const disabled = NO_VOICE_PROVIDERS.includes(provider)

  // Leaving the page must close the microphone and never upload what was recorded so far.
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      const r = active.current
      if (!r) return
      r.aborted = true
      clearTimeout(r.timer)
      if (r.recorder.state !== 'inactive') r.recorder.stop()
      r.stream.getTracks().forEach((t) => t.stop())
    }
  }, [])

  async function start(): Promise<void> {
    setState('starting')
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setState('idle')
      return onError('Kein Zugriff auf das Mikrofon.')
    }
    if (!mounted.current) return stream.getTracks().forEach((t) => t.stop())
    const chunks: Blob[] = []
    let rec: MediaRecorder
    try {
      rec = new MediaRecorder(stream)
    } catch {
      stream.getTracks().forEach((t) => t.stop())
      setState('idle')
      return onError(VOICE_ERROR.unknown)
    }
    const recording: Recording = {
      stream,
      recorder: rec,
      timer: setTimeout(() => rec.state === 'recording' && rec.stop(), MAX_MS),
      aborted: false
    }
    active.current = recording
    rec.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data)
    rec.onerror = () => rec.state !== 'inactive' && rec.stop()
    rec.onstop = async () => {
      clearTimeout(recording.timer)
      stream.getTracks().forEach((t) => t.stop())
      active.current = null
      if (recording.aborted) return
      if (chunks.length === 0) return setState('idle')
      setState('transcribing')
      try {
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' })
        const r = await window.api.voice.transcribe(
          new Uint8Array(await blob.arrayBuffer()),
          blob.type.split(';')[0]!
        )
        if (!mounted.current) return
        if (r.ok) r.text && onText(r.text)
        else onError(VOICE_ERROR[r.reason])
      } catch {
        if (mounted.current) onError(VOICE_ERROR.unknown)
      } finally {
        if (mounted.current) setState('idle')
      }
    }
    rec.start()
    setState('recording')
  }

  const label = disabled
    ? provider === 'chatgpt'
      ? 'Spracheingabe ist mit dem ChatGPT-Abo nicht verfügbar'
      : 'Spracheingabe ist mit Anthropic nicht verfügbar'
    : state === 'recording'
      ? 'Aufnahme beenden'
      : 'Spracheingabe'
  return (
    <Button
      // Inside a form the default "submit" would make Enter start a recording and a click send the draft.
      type="button"
      variant={state === 'recording' ? 'destructive' : 'outline'}
      size="icon"
      aria-label={label}
      title={label}
      disabled={disabled || state === 'starting' || state === 'transcribing'}
      onClick={() => (state === 'recording' ? active.current?.recorder.stop() : void start())}
    >
      {state === 'recording' ? <Square /> : <Mic />}
    </Button>
  )
}
