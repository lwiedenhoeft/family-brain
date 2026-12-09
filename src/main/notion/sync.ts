import { eq, isNotNull } from 'drizzle-orm'
import { recurrenceText, type SyncedFields, type Task } from '../../shared/tasks'
import type { ProfileId } from '../../shared/settings'
import type { SyncField, SyncNotice } from '../../shared/mobile'
import type { Db } from '../db'
import { notionLinks } from '../db/schema'
import { isDay } from '../tasks/dates'
import type { TaskStore } from '../tasks'
import type { NotionRow, NotionTaskTable, RowFields } from './table'

export const SHARED_NAME = 'Gemeinsam'
const MAX_TITLE = 200
// Notion returns at most 100 rows per query; finished tasks leave Notion after two weeks so the list stays small.
const KEEP_DONE_DAYS = 14
const FIELDS = ['title', 'due', 'assignee', 'done'] as const satisfies readonly SyncField[]
type Field = SyncField

export interface SyncDeps {
  db: Db
  tasks: TaskStore
  table: NotionTaskTable
  /** Current parent names; Notion shows names, not profile ids. */
  names: () => { a: string; b: string }
  now?: () => Date
}

const fieldsOf = (t: Task): SyncedFields => ({ title: t.title, due: t.due, assignee: t.assignee, done: t.doneAt !== null })

/** Notion text is data from outside: only a clean title, a real date and a known person get in. */
function parseRow(row: NotionRow, names: { a: string; b: string }, old: { a: string; b: string }[] = []): { ok: true; fields: SyncedFields } | { ok: false; reason: string } {
  const title = row.title.trim()
  if (!title) return { ok: false, reason: 'Titel fehlt' }
  if (title.length > MAX_TITLE) return { ok: false, reason: 'Titel zu lang' }
  if (row.due !== null && !isDay(row.due)) return { ok: false, reason: `Ungültiges Datum: ${row.due}` }
  const known = [names, ...old]
  const assignee: ProfileId | undefined = known.some((n) => n.a === row.assignee)
    ? 'a'
    : known.some((n) => n.b === row.assignee)
      ? 'b'
      : row.assignee === SHARED_NAME
        ? 'shared'
        : undefined
  if (!assignee) return { ok: false, reason: `Unbekannte Zuständigkeit: ${row.assignee || 'leer'}` }
  return { ok: true, fields: { title, due: row.due, assignee, done: row.done } }
}

export function createNotionSync({ db, tasks, table, names, now = () => new Date() }: SyncDeps) {
  const toRow = (t: Task): RowFields => {
    const n = names()
    return {
      title: t.title,
      due: t.due,
      assignee: t.assignee === 'shared' ? SHARED_NAME : n[t.assignee],
      done: t.doneAt !== null,
      recurrence: recurrenceText(t.recurrence),
      fbId: String(t.id)
    }
  }
  const show = (f: Field, v: SyncedFields[Field]): string =>
    f === 'done' ? (v ? 'erledigt' : 'offen') : f === 'assignee' ? (v === 'shared' ? SHARED_NAME : names()[v as 'a' | 'b']) : String(v ?? 'ohne Datum')

  const links = (): (typeof notionLinks.$inferSelect)[] => db.select().from(notionLinks).all()
  // Names before a profile rename: rows still carry them until this run rewrites them.
  let oldNames: { a: string; b: string }[] = []

  /** Writes merged fields locally; completing goes through the store so routines get their next instance. */
  function applyLocal(task: Task, fields: SyncedFields): void {
    const { title, due, assignee } = fields
    if (title !== task.title || due !== task.due || assignee !== task.assignee) {
      tasks.update(task.id, { title, due, assignee, recurrence: task.recurrence, link: task.link })
    }
    if (fields.done && task.doneAt === null) tasks.complete(task.id)
  }

  async function merge(row: NotionRow, link: typeof notionLinks.$inferSelect, task: Task, notices: SyncNotice[]): Promise<void> {
    const parsed = parseRow(row, names(), oldNames)
    if (!parsed.ok) return void notices.push({ kind: 'invalid', title: row.title, reason: parsed.reason })
    const local = fieldsOf(task)
    const remote = parsed.fields
    const base = link.base
    const merged = { ...base }
    for (const f of FIELDS) {
      const lc = local[f] !== base[f]
      const rc = remote[f] !== base[f]
      if (lc && rc && local[f] !== remote[f]) {
        const kept = task.updatedAt > row.editedAt ? 'desktop' : 'notion'
        notices.push({ kind: 'conflict', title: task.title, field: f, kept, desktop: show(f, local[f]), notion: show(f, remote[f]) })
        Object.assign(merged, { [f]: kept === 'desktop' ? local[f] : remote[f] })
      } else Object.assign(merged, { [f]: rc ? remote[f] : local[f] })
    }
    // There is no "reopen" locally; a task done on the desktop stays done.
    if (local.done) merged.done = true
    const fromNotion = FIELDS.some((f) => merged[f] !== local[f])

    const want = toRow({ ...task, ...merged, doneAt: merged.done ? (task.doneAt ?? 'x') : null })
    const patch: Partial<RowFields> = {}
    if (want.title !== row.title) patch.title = want.title
    if (want.due !== row.due) patch.due = want.due
    if (want.assignee !== row.assignee) patch.assignee = want.assignee
    if (want.done !== row.done) patch.done = want.done
    if (want.recurrence !== row.recurrence) patch.recurrence = want.recurrence
    if (want.fbId !== row.fbId) patch.fbId = want.fbId
    // Notion first: if the local write then fails, the next run sees Notion already equal to the merge and only finishes the local side.
    if (Object.keys(patch).length > 0) await table.update(row.pageId, patch)
    db.transaction((tx) => {
      applyLocal(task, merged)
      tx.update(notionLinks).set({ base: merged, imported: link.imported || fromNotion }).where(eq(notionLinks.pageId, row.pageId)).run()
    })
  }

  async function run(): Promise<{ notices: SyncNotice[] }> {
    const notices: SyncNotice[] = []
    const rows = await table.list()
    const byPage = new Map(links().map((l) => [l.pageId, l]))
    const linkedTasks = new Set(links().map((l) => l.taskId))

    for (const row of rows) {
      let link = byPage.get(row.pageId)
      if (!link) {
        // A row we created but crashed before linking carries our id: adopt it instead of importing a duplicate.
        const own = /^\d+$/.test(row.fbId) ? tasks.get(Number(row.fbId)) : undefined
        if (own && !linkedTasks.has(own.id)) {
          link = { pageId: row.pageId, taskId: own.id, base: fieldsOf(own), imported: false }
          db.insert(notionLinks).values(link).run()
          linkedTasks.add(own.id)
        } else {
          const parsed = parseRow(row, names(), oldNames)
          if (!parsed.ok) {
            notices.push({ kind: 'invalid', title: row.title, reason: parsed.reason })
            continue
          }
          const { title, due, assignee, done } = parsed.fields
          // Task and link in one transaction: a crash before the fbId write-back finds the link next time.
          const created = db.transaction((tx) => {
            const t = tasks.create({ title, due, assignee, recurrence: null })
            if (done) tasks.complete(t.id)
            tx.insert(notionLinks).values({ pageId: row.pageId, taskId: t.id, base: parsed.fields, imported: true }).run()
            return tasks.get(t.id)!
          })
          linkedTasks.add(created.id)
          await table.update(row.pageId, { fbId: String(created.id), recurrence: '' })
          continue
        }
      }
      if (link.taskId === null) {
        // Deleted on the desktop: deleting is desktop-only, so Notion follows.
        await table.archive(row.pageId)
        db.delete(notionLinks).where(eq(notionLinks.pageId, row.pageId)).run()
        continue
      }
      await merge(row, link, tasks.get(link.taskId)!, notices)
    }

    // Old finished rows leave Notion; the task stays on the desktop and is not exported again (only open tasks are).
    const cutoff = new Date(now().getTime() - KEEP_DONE_DAYS * 24 * 60 * 60_000).toISOString()
    for (const link of links()) {
      const task = link.taskId === null ? undefined : tasks.get(link.taskId)
      if (!task?.doneAt || task.doneAt > cutoff) continue
      if (rows.some((r) => r.pageId === link.pageId)) await table.archive(link.pageId)
      db.delete(notionLinks).where(eq(notionLinks.pageId, link.pageId)).run()
    }

    const present = new Set(rows.map((r) => r.pageId))
    for (const link of links()) {
      if (present.has(link.pageId)) continue
      if (link.taskId === null) {
        db.delete(notionLinks).where(eq(notionLinks.pageId, link.pageId)).run()
        continue
      }
      // Archived or deleted in Notion: deleting is desktop-only, so the row comes back.
      const task = tasks.get(link.taskId)!
      const row = await table.create(toRow(task))
      db.transaction((tx) => {
        tx.delete(notionLinks).where(eq(notionLinks.pageId, link.pageId)).run()
        tx.insert(notionLinks).values({ pageId: row.pageId, taskId: task.id, base: fieldsOf(task), imported: link.imported }).run()
      })
    }

    const linked = new Set(db.select({ id: notionLinks.taskId }).from(notionLinks).where(isNotNull(notionLinks.taskId)).all().map((l) => l.id))
    for (const task of tasks.list(false)) {
      if (linked.has(task.id)) continue
      const row = await table.create(toRow(task))
      db.insert(notionLinks).values({ pageId: row.pageId, taskId: task.id, base: fieldsOf(task), imported: false }).run()
    }
    oldNames = []
    return { notices }
  }

  return {
    run,
    /** Call before the profile names change, then run: rows are rewritten to the new names. */
    renamed: (previous: { a: string; b: string }): void => void oldNames.push(previous),
    /** Tasks whose text came in from Notion; the chat treats them as external content. */
    importedTaskIds: (): Set<number> =>
      new Set(db.select({ id: notionLinks.taskId }).from(notionLinks).where(eq(notionLinks.imported, true)).all().flatMap((l) => (l.id === null ? [] : [l.id]))),
    /** Removes every link, e.g. when mobile access ends; the tasks stay. */
    unlinkAll: (): void => void db.delete(notionLinks).run()
  }
}

export type NotionSync = ReturnType<typeof createNotionSync>
