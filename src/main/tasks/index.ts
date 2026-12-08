import { and, asc, isNotNull, isNull, lt, eq, sql } from 'drizzle-orm'
import type { DueBuckets, Task, TaskDraft } from '../../shared/tasks'
import type { Db } from '../db'
import { tasks } from '../db/schema'
import { isDay, localToday, nextDue } from './dates'

export class TaskValidationError extends Error {}

export function validateTaskDraft(draft: TaskDraft): TaskDraft {
  const title = draft.title.trim()
  if (!title) throw new TaskValidationError('Titel fehlt')
  if (draft.due !== null && !isDay(draft.due)) throw new TaskValidationError(`Ungültiges Datum: ${draft.due}`)
  const r = draft.recurrence
  if (r && ((r.kind === 'weeks' && !(r.n >= 1 && r.n <= 52)) || (r.kind === 'weekday' && !(r.day >= 0 && r.day <= 6)) || (r.kind === 'monthday' && !(r.day >= 1 && r.day <= 31)))) {
    throw new TaskValidationError('Ungültige Wiederholung')
  }
  return { ...draft, title, link: draft.link ?? null }
}

const toTask = (row: typeof tasks.$inferSelect): Task => ({
  id: row.id,
  title: row.title,
  due: row.due,
  assignee: row.assignee,
  recurrence: row.recurrence ?? null,
  link: row.link,
  doneAt: row.doneAt
})

export function createTaskStore(db: Db, now: () => Date = () => new Date()) {
  const insert = (draft: TaskDraft): Task => {
    const d = validateTaskDraft(draft)
    return toTask(db.insert(tasks).values({ ...d, createdAt: now().toISOString() }).returning().get())
  }

  return {
    create: insert,

    update(id: number, draft: TaskDraft): Task {
      const d = validateTaskDraft(draft)
      const row = db.update(tasks).set(d).where(eq(tasks.id, id)).returning().get()
      if (!row) throw new TaskValidationError(`Unbekannte Aufgabe ${id}`)
      return toTask(row)
    },

    /** Marks done; a routine gets its next instance in the same transaction. Returns the next instance, if any. */
    complete(id: number): Task | null {
      return db.transaction((tx) => {
        const row = tx.select().from(tasks).where(and(eq(tasks.id, id), isNull(tasks.doneAt))).get()
        if (!row) throw new TaskValidationError(`Offene Aufgabe ${id} nicht gefunden`)
        tx.update(tasks).set({ doneAt: now().toISOString() }).where(eq(tasks.id, id)).run()
        if (!row.recurrence) return null
        const due = nextDue(row.recurrence, row.due, localToday(now()))
        const next = { title: row.title, due, assignee: row.assignee, recurrence: row.recurrence, link: row.link, createdAt: now().toISOString() }
        return toTask(tx.insert(tasks).values(next).returning().get())
      })
    },

    delete(id: number): void {
      db.delete(tasks).where(eq(tasks.id, id)).run()
    },

    list(includeDone: boolean): Task[] {
      return db
        .select()
        .from(tasks)
        .where(includeDone ? undefined : isNull(tasks.doneAt))
        .orderBy(sql`${tasks.doneAt} is not null`, sql`${tasks.due} is null`, asc(tasks.due), asc(tasks.id))
        .all()
        .map(toTask)
    },

    dueBuckets(): DueBuckets {
      const today = localToday(now())
      const open = isNull(tasks.doneAt)
      return {
        overdue: db.select().from(tasks).where(and(open, isNotNull(tasks.due), lt(tasks.due, today))).orderBy(asc(tasks.due)).all().map(toTask),
        today: db.select().from(tasks).where(and(open, eq(tasks.due, today))).orderBy(asc(tasks.id)).all().map(toTask)
      }
    }
  }
}

export type TaskStore = ReturnType<typeof createTaskStore>
