import { eq, isNotNull } from 'drizzle-orm'
import { MAX_TITLE, recurrenceText, type SyncedFields, type Task } from '../../shared/tasks'
import type { ProfileId } from '../../shared/settings'
import { SHARED_NAME, type SyncField, type SyncNotice } from '../../shared/mobile'
import type { Db } from '../db'
import { notionLinks } from '../db/schema'
import { isDay } from '../tasks/dates'
import type { TaskStore } from '../tasks'
import type { NotionRow, NotionTaskTable, RowFields } from './table'
import { NotionAuthError } from './auth'

export { SHARED_NAME }
// Notion returns at most 100 rows per query; finished tasks leave Notion after two weeks so the list stays small.
const KEEP_DONE_DAYS = 14
const FIELDS = ['title', 'due', 'assignee', 'done'] as const satisfies readonly SyncField[]
type Field = SyncField
type Link = typeof notionLinks.$inferSelect

// Control characters and bidi overrides can hide or reorder text in the chat and in notices.
// eslint-disable-next-line no-control-regex
const UNSAFE_CHARS = /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/

export interface SyncDeps {
  db: Db
  tasks: TaskStore
  table: NotionTaskTable
  /** Current parent names; Notion shows names, not profile ids. */
  names: () => { a: string; b: string }
  now?: () => Date
}

const fieldsOf = (t: Task): SyncedFields => ({ title: t.title, due: t.due, assignee: t.assignee, done: t.doneAt !== null })
const clip = (s: string): string => s.replace(new RegExp(UNSAFE_CHARS, 'g'), ' ').trim().slice(0, 80)
const ms = (iso: string): number => Date.parse(iso) || 0

/**
 * Notion text is data from outside: only a clean title, a real date and a known person get in.
 * `seen` is the assignee text this row had at the last sync; unchanged, it keeps its old meaning even after a rename.
 */
function parseRow(row: NotionRow, names: { a: string; b: string }, seen?: { text: string; id: ProfileId }): { ok: true; fields: SyncedFields } | { ok: false; reason: string } {
  const title = row.title.trim()
  if (!title) return { ok: false, reason: 'Titel fehlt' }
  if (title.length > MAX_TITLE) return { ok: false, reason: 'Titel zu lang' }
  if (UNSAFE_CHARS.test(title)) return { ok: false, reason: 'Titel enthält Steuerzeichen' }
  if (row.due !== null && !isDay(row.due)) return { ok: false, reason: `Ungültiges Datum: ${clip(row.due)}` }
  const assignee: ProfileId | undefined =
    seen && row.assignee === seen.text ? seen.id : row.assignee === names.a ? 'a' : row.assignee === names.b ? 'b' : row.assignee === SHARED_NAME ? 'shared' : undefined
  if (!assignee) return { ok: false, reason: `Unbekannte Zuständigkeit: ${clip(row.assignee) || 'leer'}` }
  return { ok: true, fields: { title, due: row.due, assignee, done: row.done } }
}

export function createNotionSync({ db, tasks, table, names, now = () => new Date() }: SyncDeps) {
  // True while the sync writes tasks itself; those writes must not schedule another run.
  let writing = false
  const writeLocal = <T>(fn: () => T): T => {
    writing = true
    try {
      return db.transaction(fn)
    } finally {
      writing = false
    }
  }

  const nameOf = (id: ProfileId): string => (id === 'shared' ? SHARED_NAME : names()[id])
  const toRow = (t: Task): RowFields => {
    return {
      title: t.title,
      due: t.due,
      assignee: nameOf(t.assignee),
      done: t.doneAt !== null,
      recurrence: recurrenceText(t.recurrence),
      fbId: String(t.id)
    }
  }
  const show = (f: Field, v: SyncedFields[Field]): string =>
    f === 'done' ? (v ? 'erledigt' : 'offen') : f === 'assignee' ? nameOf(v as ProfileId) : String(v ?? 'ohne Datum')

  // Always read fresh: every await below lets the family change or delete tasks meanwhile.
  const links = (): Link[] => db.select().from(notionLinks).all()
  const linkOfPage = (pageId: string): Link | undefined => db.select().from(notionLinks).where(eq(notionLinks.pageId, pageId)).get()
  const linkOfTask = (taskId: number): Link | undefined => db.select().from(notionLinks).where(eq(notionLinks.taskId, taskId)).get()
  const unlink = (pageId: string): void => void db.delete(notionLinks).where(eq(notionLinks.pageId, pageId)).run()

  /** Archives a page the desktop no longer wants in Notion; a page already gone there is fine. */
  async function archive(pageId: string): Promise<void> {
    try {
      await table.archive(pageId)
    } catch (error) {
      if (error instanceof NotionAuthError) throw error
      // Already deleted in Notion, most likely; if not, the row comes back with our id and is adopted again.
    }
    unlink(pageId)
  }

  /** Writes merged fields locally; completing goes through the store so routines get their next instance. */
  function applyLocal(task: Task, fields: SyncedFields): void {
    const { title, due, assignee } = fields
    if (title !== task.title || due !== task.due || assignee !== task.assignee) {
      tasks.update(task.id, { title, due, assignee, recurrence: task.recurrence, link: task.link })
    }
    if (fields.done && task.doneAt === null) tasks.complete(task.id)
  }

  async function merge(row: NotionRow, link: Link, task: Task, notices: SyncNotice[]): Promise<void> {
    const base = link.base
    const parsed = parseRow(row, names(), { text: link.seenAssignee, id: base.assignee })
    if (!parsed.ok) return void notices.push({ kind: 'invalid', title: clip(row.title), reason: parsed.reason })
    const local = fieldsOf(task)
    const remote = parsed.fields
    const merged = { ...base }
    for (const f of FIELDS) {
      const lc = local[f] !== base[f]
      const rc = remote[f] !== base[f]
      if (lc && rc && local[f] !== remote[f]) {
        const kept = ms(task.updatedAt) > ms(row.editedAt) ? 'desktop' : 'notion'
        notices.push({ kind: 'conflict', title: clip(task.title), field: f, kept, desktop: clip(show(f, local[f])), notion: clip(show(f, remote[f])) })
        Object.assign(merged, { [f]: kept === 'desktop' ? local[f] : remote[f] })
      } else Object.assign(merged, { [f]: rc ? remote[f] : local[f] })
    }
    // There is no "reopen" locally; a task done on the desktop stays done.
    if (local.done) merged.done = true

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

    const fresh = tasks.get(task.id)
    // Deleted while Notion answered: the link now has no task and the next run archives the page.
    if (!fresh) return
    // Fields edited on the desktop while Notion answered win; with base = merged the next run sends them.
    const final = { ...merged }
    const before = fieldsOf(task)
    const current = fieldsOf(fresh)
    for (const f of FIELDS) if (current[f] !== before[f]) Object.assign(final, { [f]: current[f] })
    if (current.done) final.done = true
    const fromNotion = FIELDS.some((f) => final[f] !== current[f])
    writeLocal(() => {
      // Mark first: completing a routine copies the flag onto its next instance.
      if (fromNotion) tasks.markExternal(fresh.id)
      applyLocal(fresh, final)
      db.update(notionLinks).set({ base: merged, seenAssignee: want.assignee }).where(eq(notionLinks.pageId, row.pageId)).run()
    })
  }

  /** A row without a link: ours after a crash, ours for a task deleted meanwhile, or new from the phone. */
  async function takeOver(row: NotionRow, present: Set<string>, notices: SyncNotice[]): Promise<void> {
    const ours = /^\d+$/.test(row.fbId)
    const own = ours ? tasks.get(Number(row.fbId)) : undefined
    const ownLink = own && linkOfTask(own.id)
    if (own && (!ownLink || !present.has(ownLink.pageId))) {
      // Created before a crash cut off the link, or the replacement for a vanished page: adopt it.
      // Without a known base the newer side wins: the base is set to the older side's values.
      const parsed = parseRow(row, names(), ownLink ? { text: ownLink.seenAssignee, id: ownLink.base.assignee } : undefined)
      const base = parsed.ok && ms(own.updatedAt) > ms(row.editedAt) ? parsed.fields : fieldsOf(own)
      const link: Link = { pageId: row.pageId, taskId: own.id, base, seenAssignee: nameOf(base.assignee) }
      db.transaction((tx) => {
        if (ownLink) tx.delete(notionLinks).where(eq(notionLinks.pageId, ownLink.pageId)).run()
        tx.insert(notionLinks).values(link).run()
      })
      return merge(row, link, own, notices)
    }
    // Our id but no such task any more: it was deleted on the desktop, and deleting is desktop-only.
    if (ours && !own) return void (await table.archive(row.pageId))

    const parsed = parseRow(row, names())
    if (!parsed.ok) return void notices.push({ kind: 'invalid', title: clip(row.title), reason: parsed.reason })
    const { title, due, assignee, done } = parsed.fields
    // Task and link in one transaction: a crash before the fbId write-back finds the link next time.
    const created = writeLocal(() => {
      const t = tasks.create({ title, due, assignee, recurrence: null })
      if (done) tasks.complete(t.id)
      tasks.markExternal(t.id)
      db.insert(notionLinks).values({ pageId: row.pageId, taskId: t.id, base: parsed.fields, seenAssignee: row.assignee }).run()
      return t
    })
    await table.update(row.pageId, { fbId: String(created.id), recurrence: '' })
  }

  /** Creates the Notion row for a task; the link is written only after Notion answered, for the task as it is then. */
  async function push(stale: Task, previous?: Link): Promise<void> {
    // Earlier rows' network calls let the family delete or finish this task meanwhile.
    const task = tasks.get(stale.id)
    if (!task || (!previous && task.doneAt !== null)) return
    const row = await table.create(toRow(task))
    const fresh = tasks.get(task.id)
    db.transaction((tx) => {
      if (previous) tx.delete(notionLinks).where(eq(notionLinks.pageId, previous.pageId)).run()
      // Deleted meanwhile: a link without task makes the next run archive the new page.
      tx.insert(notionLinks).values({ pageId: row.pageId, taskId: fresh ? task.id : null, base: fieldsOf(task), seenAssignee: row.assignee }).run()
    })
  }

  async function run(): Promise<{ notices: SyncNotice[] }> {
    const notices: SyncNotice[] = []

    // Cleanup first, from local data alone: it keeps Notion under the 100 rows one query returns.
    // Old finished rows leave Notion; the task stays on the desktop and is not exported again (only open tasks are).
    const cutoff = now().getTime() - KEEP_DONE_DAYS * 24 * 60 * 60_000
    for (const link of links()) {
      const task = link.taskId === null ? undefined : tasks.get(link.taskId)
      // Deleted on the desktop: deleting is desktop-only, so Notion follows.
      if (!task || (task.doneAt && ms(task.doneAt) < cutoff)) await archive(link.pageId)
    }

    const rows = await table.list()
    const present = new Set(rows.map((r) => r.pageId))
    for (const row of rows) {
      const link = linkOfPage(row.pageId)
      if (!link) {
        await takeOver(row, present, notices)
        continue
      }
      const task = link.taskId === null ? undefined : tasks.get(link.taskId)
      if (!task) await archive(row.pageId)
      else await merge(row, link, task, notices)
    }

    for (const link of links()) {
      if (present.has(link.pageId)) continue
      const task = link.taskId === null ? undefined : tasks.get(link.taskId)
      // Archived or deleted in Notion: deleting is desktop-only, so the row comes back.
      if (task) await push(task, link)
      else unlink(link.pageId)
    }

    const linked = new Set(db.select({ id: notionLinks.taskId }).from(notionLinks).where(isNotNull(notionLinks.taskId)).all().map((l) => l.id))
    for (const task of tasks.list(false)) if (!linked.has(task.id)) await push(task)
    return { notices }
  }

  return {
    run,
    /** True while the sync itself writes tasks; such writes are no reason for another run. */
    writing: (): boolean => writing,
    /** Removes every link, e.g. when mobile access ends; the tasks stay. */
    unlinkAll: (): void => void db.delete(notionLinks).run()
  }
}

export type NotionSync = ReturnType<typeof createNotionSync>
