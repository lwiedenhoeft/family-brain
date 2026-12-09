import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { UnauthorizedError, type OAuthClientProvider } from '@modelcontextprotocol/sdk/client/auth.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { NotionAuthError } from './auth'
import { NotionSchemaError, type NotionRow, type NotionTaskTable, type RowFields } from './table'
import { SHARED_NAME } from './sync'

/** Calls one Notion MCP tool and returns its text; a tool error becomes an exception. */
export type McpCall = (tool: string, args: Record<string, unknown>) => Promise<string>

export const DATABASE_TITLE = 'Family Brain – Aufgaben'
const COL = { title: 'Aufgabe', due: 'Fällig', assignee: 'Zuständig', done: 'Erledigt', recurrence: 'Wiederholung', fbId: 'FB-ID', edited: 'Geändert' } as const

/** Thrown when Notion's answer has a shape this adapter does not know; better to stop than to sync wrong data. */
export class NotionFormatError extends Error {}

export function connectNotionMcp(url: string, authProvider: OAuthClientProvider, version: string): McpCall {
  let client: Promise<Client> | undefined
  const connect = async (): Promise<Client> => {
    const c = new Client({ name: 'family-brain', version })
    await c.connect(new StreamableHTTPClientTransport(new URL(url), { authProvider }))
    return c
  }
  return async (tool, args) => {
    try {
      const c = await (client ??= connect())
      const r = (await c.callTool({ name: tool, arguments: args })) as { isError?: boolean; content?: { type: string; text?: string }[] }
      const text = (r.content ?? []).flatMap((p) => (p.type === 'text' && p.text ? [p.text] : [])).join('\n')
      if (r.isError) throw new Error(`${tool}: ${text.slice(0, 300)}`)
      return text
    } catch (error) {
      // A broken session is rebuilt on the next call.
      client = undefined
      if (error instanceof UnauthorizedError || error instanceof NotionAuthError) throw new NotionAuthError('Notion authorization expired', { cause: error })
      throw error
    }
  }
}

const sqlQuote = (s: string): string => `'${s.replace(/'/g, '').replace(/,/g, ' ')}'`

export const schemaDdl = (names: { a: string; b: string }): string =>
  `CREATE TABLE ("${COL.title}" TITLE, "${COL.due}" DATE, "${COL.assignee}" SELECT(${[names.a, names.b, SHARED_NAME].map(sqlQuote).join(', ')}), ` +
  `"${COL.done}" CHECKBOX, "${COL.recurrence}" RICH_TEXT COMMENT 'Wird von Family Brain gepflegt', "${COL.fbId}" RICH_TEXT COMMENT 'Nicht ändern', "${COL.edited}" LAST_EDITED_TIME)`

const UUID = /([0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12})/i
const normalizeId = (id: string): string => id.replace(/-/g, '').toLowerCase()

export function parseDataSourceId(text: string): string {
  const m = text.match(/collection:\/\/([0-9a-f-]{32,36})/i)
  if (!m) throw new NotionFormatError('No data source id in create_database result')
  return m[1]!
}

export function parsePageId(text: string): string {
  const m = text.match(UUID)
  if (!m) throw new NotionFormatError('No page id in create_pages result')
  return normalizeId(m[1]!)
}

/** The fetched schema must still name every column with the type the sync relies on. */
export function checkSchema(text: string): void {
  for (const name of Object.values(COL)) {
    if (!text.includes(`"${name}"`)) throw new NotionSchemaError(`Column "${name}" is missing`)
  }
}

const str = (v: unknown): string => (typeof v === 'string' ? v : Array.isArray(v) ? v.map(str).join('') : v == null ? '' : String(v))

/** Rows-mode results: JSON with a list of rows, each with its url and properties by name. */
export function parseRows(text: string): NotionRow[] {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new NotionFormatError('query_data_sources did not return JSON')
  }
  const list = (json as { results?: unknown; rows?: unknown }).results ?? (json as { rows?: unknown }).rows
  if (!Array.isArray(list)) throw new NotionFormatError('query_data_sources returned no row list')
  return list.map((item: Record<string, unknown>) => {
    const props = (item['properties'] as Record<string, unknown> | undefined) ?? item
    const url = str(item['url'])
    const id = url.match(/([0-9a-f]{32})(?:[?#].*)?$/i)?.[1] ?? url.match(UUID)?.[1]
    if (!id) throw new NotionFormatError('Row without page id')
    const due = str(props[`date:${COL.due}:start`] ?? props[COL.due]).slice(0, 10)
    const done = props[COL.done]
    return {
      pageId: normalizeId(id),
      title: str(props[COL.title]),
      due: due || null,
      assignee: str(props[COL.assignee]),
      done: done === true || done === '__YES__',
      recurrence: str(props[COL.recurrence]),
      fbId: str(props[COL.fbId]),
      editedAt: str(props[COL.edited])
    }
  })
}

function toProperties(f: Partial<RowFields>): Record<string, string | number | null> {
  const p: Record<string, string | number | null> = {}
  if (f.title !== undefined) p[COL.title] = f.title
  if (f.due !== undefined) {
    p[`date:${COL.due}:start`] = f.due
    // Due dates are whole days, never times.
    if (f.due) p[`date:${COL.due}:is_datetime`] = 0
  }
  if (f.assignee !== undefined) p[COL.assignee] = f.assignee
  if (f.done !== undefined) p[COL.done] = f.done ? '__YES__' : '__NO__'
  if (f.recurrence !== undefined) p[COL.recurrence] = f.recurrence
  if (f.fbId !== undefined) p[COL.fbId] = f.fbId
  return p
}

export interface McpTableDeps {
  call: McpCall
  dataSource: { get: () => string | null; set: (id: string | null) => void }
  names: () => { a: string; b: string }
}

/** The family's task database, reached through the tools of Notion's hosted MCP service. */
export function createMcpTable({ call, dataSource, names }: McpTableDeps): NotionTaskTable {
  async function ensure(): Promise<string> {
    const existing = dataSource.get()
    if (existing) return existing
    const id = parseDataSourceId(await call('notion-create-database', { title: DATABASE_TITLE, schema: schemaDdl(names()) }))
    dataSource.set(id)
    return id
  }

  return {
    async list() {
      const id = await ensure()
      checkSchema(await call('notion-fetch', { id: `collection://${id}` }))
      return parseRows(await call('notion-query-data-sources', { data: { mode: 'rows', data_source_url: `collection://${id}`, limit: 100 } }))
    },
    async create(fields) {
      const id = await ensure()
      const text = await call('notion-create-pages', {
        parent: { type: 'data_source_id', data_source_id: id },
        pages: [{ properties: toProperties(fields) }],
        allow_async: false
      })
      return { ...fields, pageId: parsePageId(text), editedAt: new Date().toISOString() }
    },
    async update(pageId, fields) {
      await call('notion-update-page', { page_id: pageId, command: 'update_properties', properties: toProperties(fields), allow_async: false })
    },
    async archive(pageId) {
      // The family asked for this through the desktop: deleting a task there, or the two-week cleanup they agreed to.
      await call('notion-delete-pages', { page_ids: [pageId], user_confirmed: true })
    },
    async drop() {
      const id = dataSource.get()
      if (id) await call('notion-update-data-source', { data_source_id: id, in_trash: true })
      dataSource.set(null)
    },
    async repair() {
      const id = await ensure()
      const schema = await call('notion-fetch', { id: `collection://${id}` })
      const n = names()
      const missing = [
        [COL.due, 'DATE'],
        [COL.done, 'CHECKBOX'],
        [COL.recurrence, 'RICH_TEXT'],
        [COL.fbId, 'RICH_TEXT'],
        [COL.edited, 'LAST_EDITED_TIME']
      ].filter(([name]) => !schema.includes(`"${name}"`))
      const statements = [
        ...missing.map(([name, type]) => `ADD COLUMN "${name}" ${type}`),
        `${schema.includes(`"${COL.assignee}"`) ? 'ALTER' : 'ADD'} COLUMN "${COL.assignee}" ${schema.includes(`"${COL.assignee}"`) ? 'SET ' : ''}SELECT(${[n.a, n.b, SHARED_NAME].map(sqlQuote).join(', ')})`
      ]
      await call('notion-update-data-source', { data_source_id: id, statements: statements.join('; ') })
    }
  }
}
