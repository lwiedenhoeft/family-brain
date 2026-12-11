import { describe, expect, test } from 'vitest'
import fixtures from './fixtures/notion-mcp.json'
import { createMcpTable, parseDatabaseUrl, parseRows, parseSchema, schemaDdl, schemaProblems, NotionFormatError, type McpCall } from './mcp-table'
import { NotionLimitError, NotionSchemaError } from './table'

// Fixtures are real mcp.notion.com answers (recorded 2026-12-09, ids replaced).

const DS = '11111111-2222-3333-4444-555555555555'

function replay(overrides: Partial<Record<string, string>> = {}, names = { a: 'Anna', b: 'Ben' }) {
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
  let url: string | null = null
  const table = createMcpTable({
    call,
    names: () => names,
    dataSource: { get: () => stored, set: (id) => void (stored = id) },
    databaseUrl: { get: () => url, set: (u) => void (url = u) }
  })
  return { table, calls, stored: () => stored, url: () => url, setStored: (id: string | null) => (stored = id) }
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
  expect(() => parseRows(JSON.stringify({ results: [], has_more: true }))).toThrow(NotionLimitError)
  expect(() => parseSchema('{"result": "no state here"}')).toThrow(NotionFormatError)
  expect(() => parseSchema('{"result": "<data-source-state>{broken</data-source-state>"}')).toThrow(NotionFormatError)
  const row = JSON.parse(fixtures.queryRows).results[1]
  expect(() => parseRows(JSON.stringify({ results: [{ ...row, Erledigt: true }] }))).toThrow('Unknown checkbox value')
  expect(() => parseRows(JSON.stringify({ results: [{ ...row, Geändert: undefined }] }))).toThrow('Row without edit time')
})

test('a page id that is not a Notion id is rejected', async () => {
  const r = replay({ 'notion-create-pages': JSON.stringify({ pages: [{ id: '' }] }) })
  await expect(r.table.create({ title: 'x', due: null, assignee: 'Anna', done: false, recurrence: '', fbId: '1' })).rejects.toThrow(NotionFormatError)
})

test('repair keeps names rows still carry, quotes names and escapes a foreign title column', async () => {
  const original = JSON.parse(fixtures.fetchDataSource) as { text: string }
  const schema = parseSchema(fixtures.fetchDataSource)
  const renamed = { ...schema, 'Was "genau"': schema['Aufgabe']! }
  delete (renamed as Record<string, unknown>)['Aufgabe']
  const text = original.text.replace(/<data-source-state>[\s\S]*?<\/data-source-state>/, () => `<data-source-state>\n${JSON.stringify({ schema: renamed })}\n</data-source-state>`)
  const r = replay({ 'notion-fetch': JSON.stringify({ ...original, text }) }, { a: "Anna O'Connor", b: 'Ben' })
  await r.table.repair()
  expect(r.calls.at(-1)?.[1]).toEqual({
    data_source_id: DS,
    statements: `RENAME COLUMN "Was ""genau""" TO "Aufgabe"; ALTER COLUMN "Zuständig" SET SELECT('Anna O''Connor', 'Ben', 'Gemeinsam', 'Anna')`
  })
})

describe('database url', () => {
  const DB_URL = 'https://app.notion.com/p/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'

  test('creating the database remembers its web address', async () => {
    const r = replay()
    await r.table.list()
    expect(r.url()).toBe(DB_URL)
  })

  test('an existing installation learns the address on its next sync', async () => {
    const r = replay()
    r.setStored(DS)
    await r.table.list()
    expect(r.calls.some(([t]) => t === 'notion-create-database')).toBe(false)
    expect(r.url()).toBe(DB_URL)
  })

  test('removing the copy forgets the address', async () => {
    const r = replay()
    await r.table.list()
    await r.table.drop()
    expect(r.url()).toBeNull()
  })

  test.each([
    ['https://app.notion.com/p/abc', 'https://app.notion.com/p/abc'],
    ['https://www.notion.so/abc', 'https://www.notion.so/abc'],
    ['https://notion.so/abc', 'https://notion.so/abc'],
    ['http://app.notion.com/p/abc', null],
    ['https://app.notion.com.evil.example/p/abc', null],
    ['https://evil.example/?next=https://app.notion.com', null],
    ['https://user:pw@app.notion.com/p/abc', null],
    ['javascript:alert(1)', null]
  ])('only official Notion addresses count: %s', (raw, expected) => {
    expect(parseDatabaseUrl(`<database url="${raw}" inline="false">`)).toBe(expected)
  })

  test('a foreign address in an answer is not stored', async () => {
    const evil = fixtures.fetchDataSource.replaceAll('https://app.notion.com/p/', 'https://evil.example/p/')
    const r = replay({ 'notion-fetch': evil })
    r.setStored(DS)
    await r.table.list()
    expect(r.url()).toBeNull()
  })
})
