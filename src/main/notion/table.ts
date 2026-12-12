/** One row of the family's Notion task database, as the sync sees it. */
export interface NotionRow {
  pageId: string
  title: string
  due: string | null
  /** Display name of a parent, or „Gemeinsam“. */
  assignee: string
  done: boolean
  /** Display only; the desktop owns recurrences. */
  recurrence: string
  /** Local task id; empty for rows created on the phone until the desktop has taken them over. */
  fbId: string
  /** Notion's last edit time (ISO). */
  editedAt: string
}

export type RowFields = Omit<NotionRow, 'pageId' | 'editedAt'>

/** Columns were renamed, removed or retyped in Notion; the sync must stop instead of guessing. */
export class NotionSchemaError extends Error {}

/** Notion answered in a shape the adapter does not know; better to stop than sync wrong data. */
export class NotionFormatError extends Error {}

/** More rows than one query returns; missing rows would look deleted, so the sync stops. */
export class NotionLimitError extends NotionFormatError {}

/** The only place that knows how rows are stored in Notion. */
export interface NotionTaskTable {
  /** Active (not archived) rows. Throws NotionSchemaError when the columns don't match. */
  list(): Promise<NotionRow[]>
  create(fields: RowFields): Promise<NotionRow>
  update(pageId: string, fields: Partial<RowFields>): Promise<void>
  archive(pageId: string): Promise<void>
  /** Moves the whole database to the trash when mobile access ends with "remove copy". */
  drop(): Promise<void>
  /** Restores the expected columns and adds the current parent names to the choices (old names stay until no row uses them). */
  repair(): Promise<void>
}

/** Where the fake database "lives"; a Notion address so the setup guide's checks accept it. */
export const FAKE_NOTION_DATABASE_URL = 'https://www.notion.so/family-brain-aufgaben-e2e'

/** In-memory table for tests and E2E runs; `edit` plays a parent changing a row on the phone. */
export function createFakeTable(now: () => Date = () => new Date()) {
  const rows = new Map<string, NotionRow>()
  const archived = new Set<string>()
  let next = 1
  let dropped = false
  let broken = false
  // Notion edit times only move forward, even within one millisecond.
  let last = 0
  const stamp = (): string => new Date((last = Math.max(now().getTime(), last + 1))).toISOString()
  const table: NotionTaskTable = {
    list: async () => {
      if (broken) throw new NotionSchemaError('Column "Fällig" is missing')
      return [...rows.values()].filter((r) => !archived.has(r.pageId)).map((r) => ({ ...r }))
    },
    create: async (fields) => {
      const row = { ...fields, pageId: `page-${next++}`, editedAt: stamp() }
      rows.set(row.pageId, row)
      return { ...row }
    },
    update: async (pageId, fields) => {
      const row = rows.get(pageId)
      if (!row || archived.has(pageId)) throw new Error(`No row ${pageId}`)
      Object.assign(row, fields, { editedAt: stamp() })
    },
    archive: async (pageId) => void archived.add(pageId),
    drop: async () => {
      dropped = true
    },
    repair: async () => {
      broken = false
    }
  }
  return {
    table,
    rows,
    archived,
    dropped: () => dropped,
    /** Creates a row the way the phone would: no fbId. */
    add: (fields: Partial<RowFields> & { title: string }) => table.create({ due: null, assignee: 'Gemeinsam', done: false, recurrence: '', fbId: '', ...fields }),
    edit: (pageId: string, fields: Partial<RowFields>) => table.update(pageId, fields),
    remove: (pageId: string) => void archived.add(pageId),
    /** Plays someone renaming a column in Notion. */
    breakSchema: () => void (broken = true)
  }
}

export type FakeTable = ReturnType<typeof createFakeTable>
