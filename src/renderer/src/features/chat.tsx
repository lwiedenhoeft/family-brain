import { Button } from '@renderer/components/ui/button'
import { Textarea } from '@renderer/components/ui/textarea'
import { Paperclip, Send, X } from 'lucide-react'
import { useRef, useState } from 'react'
import Markdown from 'react-markdown'
import { MAX_UPLOAD_BYTES, type ActionView, type ChatMessage } from '../../../shared/chat'
import type { LlmErrorKind } from '../../../shared/settings'
import { ActionCard } from './action-card'
import { LlmErrorNotice } from './llm-error'

interface Turn extends ChatMessage {
  actions?: ActionView[]
}

const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf'

export function ChatPage({ onOpenSettings }: { onOpenSettings: () => void }): React.JSX.Element {
  const [turns, setTurns] = useState<Turn[]>([])
  const [input, setInput] = useState('')
  const [attachments, setAttachments] = useState<{ id: string; name: string }[]>([])
  const [thinking, setThinking] = useState(false)
  const [error, setError] = useState<LlmErrorKind | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  async function attach(file: File): Promise<void> {
    setUploadError(null)
    if (file.size > MAX_UPLOAD_BYTES) return setUploadError('Die Datei ist größer als 10 MB.')
    const r = await window.api.chat.upload(file.name, new Uint8Array(await file.arrayBuffer()))
    if (!r.ok) {
      return setUploadError(
        r.reason === 'too-large' ? 'Die Datei ist größer als 10 MB.' : 'Nur Fotos (JPEG, PNG, WebP) und PDF-Dateien können angehängt werden.'
      )
    }
    setAttachments((a) => [...a, { id: r.id, name: file.name }])
  }

  async function send(): Promise<void> {
    const text = input.trim()
    if (!text || thinking) return
    const message: Turn = { role: 'user', text, uploads: attachments.map((a) => a.id) }
    const history = [...turns, message]
    setTurns(history)
    setThinking(true)
    setError(null)
    const r = await window.api.chat.send(history.map(({ role, text, uploads }) => ({ role, text, uploads })))
    setThinking(false)
    if (!r.ok) {
      // Keep the user's text so they can retry after fixing the settings.
      setTurns(turns)
      setError(r.reason)
      return
    }
    setInput('')
    setAttachments([])
    setTurns([...history, { role: 'assistant', text: r.text, actions: r.actions }])
  }

  return (
    <div className="flex h-full max-w-3xl flex-col gap-4">
      <div className="flex-1 space-y-4 overflow-auto" aria-live="polite">
        {turns.length === 0 && <p className="text-muted-foreground">Fragen Sie etwas oder sagen Sie „Merk dir: …“.</p>}
        {turns.map((t, i) => (
          <div key={i} className={t.role === 'user' ? 'ml-12 rounded-lg bg-secondary p-3' : 'mr-12 space-y-3'}>
            <div className="space-y-2 text-sm" data-role={t.role}>
              <Markdown>{t.text}</Markdown>
            </div>
            {t.role === 'user' && (t.uploads?.length ?? 0) > 0 && (
              <p className="text-xs text-muted-foreground">{t.uploads!.length} Anhang/Anhänge</p>
            )}
            {t.actions?.map((a) => <ActionCard key={a.id} action={a} />)}
          </div>
        ))}
        {thinking && <p className="text-sm text-muted-foreground">Denkt nach …</p>}
        {error && <LlmErrorNotice reason={error} onOpenSettings={onOpenSettings} />}
      </div>

      {uploadError && (
        <p role="alert" className="text-sm text-destructive">
          {uploadError}
        </p>
      )}
      {attachments.length > 0 && (
        <ul className="flex flex-wrap gap-2 text-sm" aria-label="Anhänge">
          {attachments.map((a) => (
            <li key={a.id} className="flex items-center gap-1 rounded bg-muted px-2 py-1">
              {a.name}
              <button aria-label={`${a.name} entfernen`} onClick={() => setAttachments((list) => list.filter((x) => x.id !== a.id))}>
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-end gap-2">
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPT}
          className="hidden"
          aria-label="Datei anhängen"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void attach(file)
          }}
        />
        <Button variant="outline" size="icon" aria-label="Anhang hinzufügen" onClick={() => fileInput.current?.click()}>
          <Paperclip />
        </Button>
        <Textarea
          aria-label="Nachricht"
          placeholder="Nachricht an Family Brain …"
          className="min-h-12"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              void send()
            }
          }}
        />
        <Button aria-label="Senden" onClick={send} disabled={!input.trim() || thinking}>
          <Send />
        </Button>
      </div>
    </div>
  )
}
