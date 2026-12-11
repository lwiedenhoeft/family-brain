import { simulateStreamingMiddleware, wrapLanguageModel, type LanguageModel } from 'ai'

type Prompt = { role: string; content: unknown }[]

const lastUserText = (prompt: Prompt): string => {
  const user = [...prompt].reverse().find((m) => m.role === 'user')
  const parts = Array.isArray(user?.content)
    ? (user.content as { type: string; text?: string }[])
    : []
  return parts
    .filter((p) => p.type === 'text')
    .map((p) => p.text)
    .join(' ')
}

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 }
}

/**
 * Deterministic stand-in for a provider, for E2E tests without network or keys.
 * "elternbrief" → two tasks and an event in one answer; "merk dir: <text>" → proposes a note; "aufgabe: <text>" → proposes a task; "termin: <text>" → proposes an event tomorrow 17:00; "fertig" in ramp-up → closes the module; anything else → echoes.
 */
export function createTestModel(): LanguageModel {
  // Callers stream (completeText); the script is written as single responses and streamed by the middleware.
  const scripted = {
    specificationVersion: 'v4',
    provider: 'test',
    modelId: 'scripted',
    supportedUrls: {},
    async doGenerate(options: { prompt: Prompt; tools?: { name: string }[] }) {
      const last = options.prompt.at(-1)
      if (last?.role === 'tool') {
        return {
          content: [{ type: 'text', text: 'Ich habe es als Vorschlag notiert.' }],
          finishReason: { unified: 'stop', raw: 'stop' },
          usage,
          warnings: []
        }
      }
      const text = lastUserText(options.prompt)
      if (text.includes('"kalenderHinweis"')) {
        return {
          content: [{ type: 'text', text: 'Diese Woche: alles im Griff.' }],
          finishReason: { unified: 'stop', raw: 'stop' },
          usage,
          warnings: []
        }
      }
      if (/^fertig/i.test(text) && options.tools?.some((t) => t.name === 'modul_abschliessen')) {
        const input = JSON.stringify({
          abschnitt: '## Essen & Haushalt\n\n- Lena: keine Nüsse',
          zusammenfassung: 'Abschnitt „Essen & Haushalt“ ergänzen'
        })
        return {
          content: [
            { type: 'tool-call', toolCallId: 'call-4', toolName: 'modul_abschliessen', input }
          ],
          finishReason: { unified: 'tool-calls', raw: 'tool_calls' },
          usage,
          warnings: []
        }
      }
      if (/^elternbrief/i.test(text)) {
        const friday = new Date()
        friday.setDate(friday.getDate() + 3)
        const day = `${friday.getFullYear()}-${String(friday.getMonth() + 1).padStart(2, '0')}-${String(friday.getDate()).padStart(2, '0')}`
        const task = (titel: string): string =>
          JSON.stringify({
            titel,
            faellig: null,
            zustaendig: 'shared',
            wiederholung: null,
            zusammenfassung: `Aufgabe: ${titel}`
          })
        return {
          content: [
            {
              type: 'tool-call',
              toolCallId: 'call-5a',
              toolName: 'aufgabe_anlegen',
              input: task('5 € mitgeben')
            },
            {
              type: 'tool-call',
              toolCallId: 'call-5b',
              toolName: 'aufgabe_anlegen',
              input: task('Regenjacke einpacken')
            },
            {
              type: 'tool-call',
              toolCallId: 'call-5c',
              toolName: 'termin_anlegen',
              input: JSON.stringify({
                titel: 'Zooausflug',
                beginn: day,
                ende: null,
                ganztaegig: true,
                zusammenfassung: 'Termin: Zooausflug'
              })
            }
          ],
          finishReason: { unified: 'tool-calls', raw: 'tool_calls' },
          usage,
          warnings: []
        }
      }
      const event = text.match(/termin:?\s*(.+)/i)
      if (event) {
        const start = new Date()
        start.setDate(start.getDate() + 1)
        start.setHours(17, 0, 0, 0)
        const input = JSON.stringify({
          titel: event[1],
          beginn: start.toISOString(),
          ende: null,
          ganztaegig: false,
          zusammenfassung: 'Termin eintragen'
        })
        return {
          content: [{ type: 'tool-call', toolCallId: 'call-3', toolName: 'termin_anlegen', input }],
          finishReason: { unified: 'tool-calls', raw: 'tool_calls' },
          usage,
          warnings: []
        }
      }
      const task = text.match(/aufgabe:?\s*(.+)/i)
      if (task) {
        const input = JSON.stringify({
          titel: task[1],
          faellig: null,
          zustaendig: 'shared',
          wiederholung: null,
          zusammenfassung: 'Aufgabe anlegen'
        })
        return {
          content: [
            { type: 'tool-call', toolCallId: 'call-2', toolName: 'aufgabe_anlegen', input }
          ],
          finishReason: { unified: 'tool-calls', raw: 'tool_calls' },
          usage,
          warnings: []
        }
      }
      const remember = text.match(/merk dir:?\s*(.+)/i)
      if (remember) {
        const input = JSON.stringify({
          titel: 'Merkzettel',
          inhalt: `# Merkzettel\n\n${remember[1]}`,
          zusammenfassung: `Notiz „Merkzettel“ anlegen`
        })
        return {
          content: [{ type: 'tool-call', toolCallId: 'call-1', toolName: 'notiz_anlegen', input }],
          finishReason: { unified: 'tool-calls', raw: 'tool_calls' },
          usage,
          warnings: []
        }
      }
      return {
        content: [{ type: 'text', text: `Test-Antwort auf: ${text}` }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage,
        warnings: []
      }
    },
  }
  return wrapLanguageModel({
    model: scripted as unknown as Parameters<typeof wrapLanguageModel>[0]['model'],
    middleware: simulateStreamingMiddleware()
  })
}
