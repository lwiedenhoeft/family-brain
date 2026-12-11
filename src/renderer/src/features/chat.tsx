import { Button } from '@renderer/components/ui/button'
import { Textarea } from '@renderer/components/ui/textarea'
import { Paperclip, Send, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import {
  MAX_UPLOAD_BYTES,
  type ActionView,
  type BulkConfirmResult,
  type ChatMessage
} from '../../../shared/chat'
import type { LlmErrorKind } from '../../../shared/settings'
import { ActionCard } from './action-card'
import { ActionBundle } from './action-bundle'
import { confirmErrorText } from './action-errors'
import { LlmErrorNotice } from './llm-error'
import { MicButton, VoiceHint } from './mic-button'
import { pastedFiles } from './attachments'
import type { Provider } from '../../../shared/settings'

interface Turn extends ChatMessage {
  actions?: ActionView[]
}

interface Attachment {
  id: string
  name: string
}

/**
 * Chat state lives in the app, not the page, so a detour to the settings (e.g. to fix the key)
 * keeps the draft. It is never written to disk.
 */
export function useChatSession() {
  const [turns, setTurns] = useState<Turn[]>([])
  const [input, setInput] = useState('')
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [error, setError] = useState<LlmErrorKind | null>(null)
  /** Text handed over from elsewhere (the dashboard); the chat page sends it once on mount. */
  const [queued, setQueued] = useState<string | null>(null)
  const [uploading, setUploading] = useState(0)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const reset = (): void => {
    setTurns([])
    setInput('')
    setAttachments([])
    setError(null)
  }

  /** Stores the files in main (which checks their bytes) and lists them; resolves to how many were taken. */
  async function attach(files: File[]): Promise<number> {
    setUploadError(null)
    let taken = 0
    for (const file of files) {
      if (file.size > MAX_UPLOAD_BYTES) {
        setUploadError('Die Datei ist größer als 10 MB.')
        continue
      }
      setUploading((n) => n + 1)
      try {
        const r = await window.api.chat.upload(file.name, new Uint8Array(await file.arrayBuffer()))
        if (!r.ok) {
          setUploadError(
            r.reason === 'too-large'
              ? 'Die Datei ist größer als 10 MB.'
              : 'Nur Fotos (JPEG, PNG, WebP), PDF-Dateien und E-Mails (.eml) können angehängt werden.'
          )
          continue
        }
        setAttachments((a) => [...a, { id: r.id, name: file.name }])
        taken++
      } finally {
        setUploading((n) => n - 1)
      }
    }
    return taken
  }

  return {
    attach,
    uploading,
    uploadError,
    setUploadError,
    turns,
    setTurns,
    input,
    setInput,
    attachments,
    setAttachments,
    error,
    setError,
    queued,
    setQueued,
    reset
  }
}

export type ChatSession = ReturnType<typeof useChatSession>

const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf,.eml,message/rfc822'

export function ChatPage({
  session,
  onOpenSettings,
  provider,
  rampupModule,
  placeholder = 'Fragen Sie etwas oder sagen Sie „Merk dir: …“.'
}: {
  session: ChatSession
  onOpenSettings: () => void
  provider: Provider
  rampupModule?: number
  placeholder?: string
}): React.JSX.Element {
  const {
    turns,
    setTurns,
    input,
    setInput,
    attachments,
    setAttachments,
    error,
    setError,
    queued,
    setQueued,
    attach,
    uploading,
    uploadError,
    setUploadError
  } = session
  const [thinking, setThinking] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const [editing, setEditing] = useState<ReadonlySet<string>>(new Set())
  const [bulkErrors, setBulkErrors] = useState<Record<string, string>>({})

  const setCardEditing = (id: string, on: boolean): void =>
    setEditing((cur) => {
      if (cur.has(id) === on) return cur
      const next = new Set(cur)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  function applyBulk(results: BulkConfirmResult[]): void {
    for (const r of results) if (r.ok) updateAction(r.action)
    setBulkErrors((cur) => {
      const next = { ...cur }
      for (const r of results)
        if (r.ok) delete next[r.id]
        else next[r.id] = confirmErrorText(r.error)
      return next
    })
  }

  const updateAction = (updated: ActionView): void =>
    setTurns((all) =>
      all.map((t) =>
        t.actions ? { ...t, actions: t.actions.map((a) => (a.id === updated.id ? updated : a)) } : t
      )
    )

  // Sending waits for uploads: a message must never go out without the attachment the user picked.
  const canSend = input.trim() !== '' && !thinking && uploading === 0

  async function send(handedOver?: string): Promise<void> {
    const text = (handedOver ?? input).trim()
    if (!text || thinking || uploading > 0) return
    // Handed-over text never carries the chat draft's attachments: the user did not see them go out.
    const sentIds = handedOver === undefined ? attachments.map((a) => a.id) : []
    const message: Turn = { role: 'user', text, uploads: sentIds }
    const history = [...turns, message]
    setTurns(history)
    setThinking(true)
    setError(null)
    const r = await window.api.chat.send(
      history.map(({ role, text, uploads, actions, external }) => ({
        role,
        text,
        uploads,
        external,
        actionIds: actions?.map((a) => a.id)
      })),
      rampupModule
    )
    setThinking(false)
    if (!r.ok && r.actions.length === 0) {
      // Nothing happened: drop the turn so the kept input can be retried.
      setTurns(turns)
      // A message handed over from the dashboard is not in the input yet; keep it next to any draft.
      if (handedOver !== undefined) {
        setInput((current) => (current.trim() ? `${current.trimEnd()}\n${text}` : text))
      }
      setError(r.reason)
      return
    }
    // Clear only what was sent; text typed or files attached while waiting stay.
    setInput((current) => (current.trim() === text ? '' : current))
    setAttachments((current) => current.filter((a) => !sentIds.includes(a.id)))
    setTurns([
      ...history,
      { role: 'assistant', text: r.ok ? r.text : '', actions: r.actions, external: r.external }
    ])
    if (!r.ok) setError(r.reason)
  }

  // Ref guard: StrictMode runs mount effects twice, and the message must go out once.
  const sentQueued = useRef(false)
  useEffect(() => {
    if (!queued || sentQueued.current) return
    sentQueued.current = true
    setQueued(null)
    void send(queued)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="flex min-h-0 w-full max-w-3xl flex-1 flex-col gap-4">
      <div className="flex-1 space-y-4 overflow-auto" aria-live="polite">
        {turns.length === 0 && <p className="text-muted-foreground">{placeholder}</p>}
        {turns.map((t, i) => (
          <div
            key={i}
            className={
              t.role === 'user'
                ? 'ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-primary-foreground'
                : 'mr-12 space-y-3'
            }
          >
            {t.text && (
              <div className="space-y-2 text-sm" data-role={t.role}>
                <Markdown>{t.text}</Markdown>
              </div>
            )}
            {t.role === 'user' && (t.uploads?.length ?? 0) > 0 && (
              <p className="text-xs opacity-75">{t.uploads!.length} Anhang/Anhänge</p>
            )}
            {(() => {
              const open = t.actions?.filter((a) => a.status === 'pending') ?? []
              return (
                open.length >= 2 && (
                  <ActionBundle
                    pending={open}
                    editing={open.some((a) => editing.has(a.id))}
                    onResults={applyBulk}
                    onChange={updateAction}
                  />
                )
              )
            })()}
            {t.actions?.map((a) => (
              <ActionCard
                key={a.id}
                action={a}
                onChange={updateAction}
                bulkError={bulkErrors[a.id]}
                onEditingChange={(on) => setCardEditing(a.id, on)}
              />
            ))}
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
      {uploading > 0 && <p className="text-sm text-muted-foreground">Anhang wird geladen …</p>}
      {attachments.length > 0 && (
        <ul className="flex flex-wrap gap-2 text-sm" aria-label="Anhänge">
          {attachments.map((a) => (
            <li key={a.id} className="flex items-center gap-1 rounded bg-muted px-2 py-1">
              {a.name}
              <button
                aria-label={`${a.name} entfernen`}
                onClick={() => setAttachments((list) => list.filter((x) => x.id !== a.id))}
              >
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
            if (file) void attach([file])
          }}
        />
        <Button
          variant="outline"
          size="icon"
          aria-label="Anhang hinzufügen"
          onClick={() => fileInput.current?.click()}
        >
          <Paperclip />
        </Button>
        <MicButton
          provider={provider}
          onText={(t) => setInput((cur) => (cur ? `${cur} ${t}` : t))}
          onError={setUploadError}
        />
        <Textarea
          aria-label="Nachricht"
          placeholder="Nachricht an Family Brain …"
          className="min-h-12"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onPaste={(e) => {
            const files = pastedFiles(e)
            if (files.length) void attach(files)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              void send()
            }
          }}
        />
        <Button aria-label="Senden" onClick={() => void send()} disabled={!canSend}>
          <Send />
        </Button>
      </div>
      <VoiceHint provider={provider} onOpenSettings={onOpenSettings} />
    </div>
  )
}
