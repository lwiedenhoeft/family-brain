import { expect, test } from 'vitest'
import fixtures from './fixtures/notion-mcp.json'
import { createMcpTable, parseRows, parseSchema, schemaDdl, schemaProblems, NotionFormatError, type McpCall } from './mcp-table'
import { NotionSchemaError } from './table'

// Fixtures are real mcp.notion.com answers (recorded 2026-12-09, ids replaced).

const DS = '11111111-2222-3333-4444-555555555555'

function replay(overrides: Partial<Record<string, string>> = {}) {
  const calls: [string, Record<string, unknown>][] = []
  const answers: Record<string, string> = {
    'notion-create-database': fixtures.createDatabase,
    'notion-fetch': fixtures.fetchDataSource,
    'notion-query-data-sources': fixtures.queryRows,
    'notion-create-pages': fixtures.createPages,
    'notion-update-page': fixtures.updatePage,
    'notion-delete-pages': fixtures.deletePages,
    'notion-update-data-source': fixtures.createDatabase,
    ...overrides
  }
  const call: McpCall = async (tool, args) => {
    calls.push([tool, args])
    return answers[tool]!
  }
  let stored: string | null = null
  const table = createMcpTable({ call, names: () => ({ a: 'Anna', b: 'Ben' }), dataSource: { get: () => stored, set: (id) => void (stored = id) } })
  return { table, calls, stored: () => stored }
}

test('first use creates the database once and remembers its data source', async () => {
  const r = replay()
  await r.table.list()
  await r.table.list()
  expect(r.calls.filter(([t]) => t === 'notion-create-database')).toHaveLength(1)
  expect(r.calls[0]![1]['schema']).toBe(schemaDdl({ a: 'Anna', b: 'Ben' }))
  expect(r.stored()).toBe(DS)
})

test('rows parse into the sync shape, including Notion edit time and a missing date', async () => {
  const rows = await replay().table.list()
  expect(rows).toEqual([
    { pageId: 'cccccccc81f68151846cd499374664e8', title: 'Vom Handy', due: null, assignee: 'Gemeinsam', done: false, recurrence: '', fbId: '', editedAt: '2026-12-09T08:19:52.225Z' },
    {
      pageId: 'bbbbbbbb81f681d7abdcda53021a91e1',
      title: 'Sportbeutel waschen',
      due: '2026-12-11',
      assignee: 'Anna',
      done: true,
      recurrence: 'jeden Montag',
      fbId: '7',
      editedAt: '2026-12-09T08:20:05.554Z'
    }
  ])
})

test('create, update, clear a date and delete send the property format Notion expects', async () => {
  const r = replay()
  const row = await r.table.create({ title: 'Turnbeutel waschen', due: '2026-12-11', assignee: 'Anna', done: false, recurrence: 'jeden Montag', fbId: '7' })
  expect(row.pageId).toBe('bbbbbbbb81f681d7abdcda53021a91e1')
  await r.table.update(row.pageId, { done: true, due: null })
  await r.table.archive(row.pageId)
  const [create, update, del] = r.calls.filter(([t]) => t !== 'notion-create-database')
  expect(create![1]).toMatchObject({
    parent: { type: 'data_source_id', data_source_id: DS },
    pages: [{ properties: { Aufgabe: 'Turnbeutel waschen', 'date:Fällig:start': '2026-12-11', 'date:Fällig:is_datetime': 0, Zuständig: 'Anna', Erledigt: '__NO__', 'FB-ID': '7' } }]
  })
  expect(update![1]).toEqual({ page_id: row.pageId, command: 'update_properties', properties: { Erledigt: '__YES__', 'date:Fällig:start': null }, allow_async: false })
  expect(del).toEqual(['notion-delete-pages', { page_ids: [row.pageId], user_confirmed: true }])
})

test('a renamed or retyped column stops the sync; repair re-adds it and refreshes the names', async () => {
  const schema = parseSchema(fixtures.fetchDataSource)
  expect(schemaProblems(schema)).toEqual([])
  const renamed = { ...schema, 'Bis wann': schema['Fällig']!, Wiederholung: { type: 'number' } }
  delete (renamed as Record<string, unknown>)['Fällig']
  const original = JSON.parse(fixtures.fetchDataSource) as { text: string }
  const text = original.text.replace(/<data-source-state>[\s\S]*?<\/data-source-state>/, () => `<data-source-state>\n${JSON.stringify({ schema: renamed })}\n</data-source-state>`)
  const fetch = JSON.stringify({ ...original, text })
  const r = replay({ 'notion-fetch': fetch })
  await expect(r.table.list()).rejects.toThrow(NotionSchemaError)
  await r.table.repair()
  expect(r.calls.at(-1)).toEqual([
    'notion-update-data-source',
    { data_source_id: DS, statements: `ADD COLUMN "Fällig" DATE; ALTER COLUMN "Wiederholung" SET RICH_TEXT; ALTER COLUMN "Zuständig" SET SELECT('Anna', 'Ben', 'Gemeinsam')` }
  ])
})

test('unknown answers and more than 100 rows stop instead of syncing wrong data', () => {
  expect(() => parseRows('{"rows": []}')).toThrow(NotionFormatError)
  expect(() => parseRows(JSON.stringify({ results: [], has_more: true }))).toThrow('More than 100 rows')
  expect(() => parseSchema('{"result": "no state here"}')).toThrow(NotionFormatError)
})
