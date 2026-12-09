import { Button } from '@renderer/components/ui/button'
import { Mic, Square } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Provider } from '../../../shared/settings'
import type { TranscribeResult } from '../../../shared/voice'

const MAX_MS = 2 * 60_000

export const VOICE_ERROR: Record<Exclude<TranscribeResult, { ok: true }>['reason'], string> = {
  unsupported: 'Spracheingabe ist mit Anthropic nicht verfügbar.',
  'no-key': 'Für den gewählten KI-Anbieter ist kein Key gespeichert.',
  'invalid-key': 'Der Key wurde abgelehnt.',
  quota: 'Das Kontingent beim KI-Anbieter ist erschöpft.',
  unavailable: 'Der KI-Anbieter ist gerade nicht erreichbar.',
  unknown: 'Die Aufnahme konnte nicht umgewandelt werden.'
}

/** Records with MediaRecorder; the audio is transcribed by the active provider (never Chromium's speech service). */
export function MicButton({ provider, onText, onError }: { provider: Provider; onText: (t: string) => void; onError: (m: string) => void }): React.JSX.Element {
  const [state, setState] = useState<'idle' | 'recording' | 'transcribing'>('idle')
  const recorder = useRef<MediaRecorder | null>(null)
  const disabled = provider === 'anthropic'

  async function start(): Promise<void> {
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      return onError('Kein Zugriff auf das Mikrofon.')
    }
    const chunks: Blob[] = []
    const rec = new MediaRecorder(stream)
    recorder.current = rec
    rec.ondataavailable = (e) => chunks.push(e.data)
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop())
      setState('transcribing')
      const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' })
      const r = await window.api.voice.transcribe(new Uint8Array(await blob.arrayBuffer()), blob.type.split(';')[0]!)
      setState('idle')
      if (r.ok) onText(r.text)
      else onError(VOICE_ERROR[r.reason])
    }
    rec.start()
    setState('recording')
    setTimeout(() => rec.state === 'recording' && rec.stop(), MAX_MS)
  }

  const label = disabled ? 'Spracheingabe ist mit Anthropic nicht verfügbar' : state === 'recording' ? 'Aufnahme beenden' : 'Spracheingabe'
  return (
    <Button
      variant={state === 'recording' ? 'destructive' : 'outline'}
      size="icon"
      aria-label={label}
      title={label}
      disabled={disabled || state === 'transcribing'}
      onClick={() => (state === 'recording' ? recorder.current?.stop() : void start())}
    >
      {state === 'recording' ? <Square /> : <Mic />}
    </Button>
  )
}
