import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { UnauthorizedError, type OAuthClientProvider } from '@modelcontextprotocol/sdk/client/auth.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import type { FetchLike } from '@modelcontextprotocol/sdk/shared/transport.js'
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
  // The SDK's own errors after a 401 vary (refresh failed, re-registration needed); a 401 on the wire is the reliable signal.
  let rejected = false
  const watch: FetchLike = async (input, init) => {
    const response = await fetch(input, init)
    if (response.status === 401) rejected = true
    return response
  }
  const connect = async (): Promise<Client> => {
    const c = new Client({ name: 'family-brain', version })
    await c.connect(new StreamableHTTPClientTransport(new URL(url), { authProvider, fetch: watch }))
    return c
  }
  return async (tool, args) => {
    rejected = false
    try {
      const c = await (client ??= connect())
      const r = (await c.callTool({ name: tool, arguments: args })) as { isError?: boolean; content?: { type: string; text?: string }[] }
      const text = (r.content ?? []).flatMap((p) => (p.type === 'text' && p.text ? [p.text] : [])).join('\n')
      if (r.isError) throw new Error(`${tool}: ${text.slice(0, 300)}`)
      return text
    } catch (error) {
      // A broken session is rebuilt on the next call.
      client = undefined
      if (rejected || error instanceof UnauthorizedError || error instanceof NotionAuthError) throw new NotionAuthError('Notion authorization expired', { cause: error })
      throw error
    }
  }
}

const sqlQuote = (s: string): string => `'${s.replace(/'/g, '').replace(/,/g, ' ')}'`

export const schemaDdl = (names: { a: string; b: string }): string =>
  `CREATE TABLE ("${COL.title}" TITLE, "${COL.due}" DATE, "${COL.assignee}" SELECT(${[names.a, names.b, SHARED_NAME].map(sqlQuote).join(', ')}), ` +
  `"${COL.done}" CHECKBOX, "${COL.recurrence}" RICH_TEXT COMMENT 'Wird von Family Brain gepflegt', "${COL.fbId}" RICH_TEXT COMMENT 'Nicht ändern', "${COL.edited}" LAST_EDITED_TIME)`

const COLUMN_TYPES: Record<string, string> = {
  [COL.title]: 'title',
  [COL.due]: 'date',
  [COL.assignee]: 'select',
  [COL.done]: 'checkbox',
  [COL.recurrence]: 'text',
  [COL.fbId]: 'text',
  [COL.edited]: 'last_edited_time'
}
const DDL_TYPES: Record<string, string> = { date: 'DATE', checkbox: 'CHECKBOX', text: 'RICH_TEXT', last_edited_time: 'LAST_EDITED_TIME' }

/** Tool results are JSON, sometimes with the actual text under `result`. */
function unwrap(text: string): unknown {
  try {
    const json = JSON.parse(text) as unknown
    return typeof (json as { result?: unknown }).result === 'string' ? (json as { result: string }).result : json
  } catch {
    return text
  }
}

const textOf = (v: unknown): string => (typeof v === 'string' ? v : typeof (v as { text?: unknown })?.text === 'string' ? (v as { text: string }).text : JSON.stringify(v))

export function parseDataSourceId(text: string): string {
  const m = textOf(unwrap(text)).match(/collection:\/\/([0-9a-f-]{32,36})/i)
  if (!m) throw new NotionFormatError('No data source id in create_database result')
  return m[1]!
}

export function parsePageId(text: string): string {
  const id = (unwrap(text) as { pages?: { id?: unknown }[] })?.pages?.[0]?.id
  if (typeof id !== 'string') throw new NotionFormatError('No page id in create_pages result')
  return id.replace(/-/g, '').toLowerCase()
}

type Schema = Record<string, { type?: string }>

/** The column definitions Notion reports inside `<data-source-state>` when a data source is fetched or changed. */
export function parseSchema(text: string): Schema {
  const m = textOf(unwrap(text)).match(/<data-source-state>\s*([\s\S]*?)\s*<\/data-source-state>/)
  if (!m) throw new NotionFormatError('No data source state in result')
  const schema = (JSON.parse(m[1]!) as { schema?: Schema }).schema
  if (!schema) throw new NotionFormatError('Data source state without schema')
  return schema
}

/** Columns that are missing or have another type than the sync relies on. */
export function schemaProblems(schema: Schema): string[] {
  return Object.entries(COLUMN_TYPES)
    .filter(([name, type]) => schema[name]?.type !== type)
    .map(([name]) => name)
}

const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v))

/** Rows-mode results: flat property values per row, the page url, and Notion's own edit time. */
export function parseRows(text: string): NotionRow[] {
  const json = unwrap(text) as { results?: unknown; has_more?: unknown }
  if (!Array.isArray(json?.results)) throw new NotionFormatError('query_data_sources returned no row list')
  // Missing rows would look deleted in Notion and be recreated; better to stop than to duplicate.
  if (json.has_more) throw new NotionFormatError('More than 100 rows in the Notion task database')
  return json.results.map((row: Record<string, unknown>) => {
    const id = str(row['url']).match(/([0-9a-f]{32})(?:[?#].*)?$/i)?.[1]
    if (!id) throw new NotionFormatError('Row without page id')
    const due = str(row[`date:${COL.due}:start`]).slice(0, 10)
    return {
      pageId: id.toLowerCase(),
      title: str(row[COL.title]),
      due: due || null,
      assignee: str(row[COL.assignee]),
      done: row[COL.done] === '__YES__',
      recurrence: str(row[COL.recurrence]),
      fbId: str(row[COL.fbId]),
      editedAt: str(row[COL.edited])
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
      const broken = schemaProblems(parseSchema(await call('notion-fetch', { id: `collection://${id}` })))
      if (broken.length > 0) throw new NotionSchemaError(`Columns changed in Notion: ${broken.join(', ')}`)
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
      const schema = parseSchema(await call('notion-fetch', { id: `collection://${id}` }))
      const n = names()
      const statements = schemaProblems(schema)
        // The title column can be neither added nor retyped; Notion always keeps one.
        .filter((name) => name !== COL.title && name !== COL.assignee)
        .map((name) => `${schema[name] ? 'ALTER' : 'ADD'} COLUMN "${name}" ${schema[name] ? 'SET ' : ''}${DDL_TYPES[COLUMN_TYPES[name]!]}`)
      // A renamed title column can only be renamed back: Notion keeps exactly one title column.
      const title = Object.entries(schema).find(([, c]) => c.type === 'title')?.[0]
      if (title && title !== COL.title) statements.push(`RENAME COLUMN "${title}" TO "${COL.title}"`)
      // Always rewrite the choice list: it follows the current parent names.
      statements.push(`${schema[COL.assignee] ? 'ALTER' : 'ADD'} COLUMN "${COL.assignee}" ${schema[COL.assignee] ? 'SET ' : ''}SELECT(${[n.a, n.b, SHARED_NAME].map(sqlQuote).join(', ')})`)
      await call('notion-update-data-source', { data_source_id: id, statements: statements.join('; ') })
    }
  }
}
