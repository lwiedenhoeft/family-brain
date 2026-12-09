import { blob, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import type { Recurrence, SyncedFields } from '../../shared/tasks'

export const secrets = sqliteTable('secrets', {
  name: text('name').primaryKey(),
  value: blob('value', { mode: 'buffer' }).notNull()
})

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull()
})

export const tasks = sqliteTable('tasks', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  due: text('due'),
  assignee: text('assignee', { enum: ['a', 'b', 'shared'] }).notNull(),
  recurrence: text('recurrence', { mode: 'json' }).$type<Recurrence>(),
  link: text('link'),
  doneAt: text('done_at'),
  createdAt: text('created_at').notNull(),
  // Backfilled from created_at by the migration; the Notion sync compares it with the last synced state.
  updatedAt: text('updated_at').notNull().default(''),
  /** Text came in from Notion (or was copied from such a task): external content for the chat. */
  external: integer('external', { mode: 'boolean' }).notNull().default(false)
})

/** One row per task mirrored to Notion. A deleted task keeps its row (task_id null) until the sync archived the page. */
export const notionLinks = sqliteTable('notion_links', {
  pageId: text('page_id').primaryKey(),
  taskId: integer('task_id')
    .unique()
    .references(() => tasks.id, { onDelete: 'set null' }),
  /** Field values both sides agreed on at the last sync: the base of the three-way merge. */
  base: text('base', { mode: 'json' }).$type<SyncedFields>().notNull(),
  /** The assignee text the Notion row had at the last sync; while it is unchanged the row keeps `base.assignee`, even across a profile rename. */
  seenAssignee: text('seen_assignee').notNull().default('')
})

export const jobs = sqliteTable('jobs', {
  name: text('name').primaryKey(),
  lastRun: text('last_run').notNull()
})

export const briefings = sqliteTable('briefings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  createdAt: text('created_at').notNull(),
  text: text('text'),
  error: text('error'),
  dismissed: integer('dismissed', { mode: 'boolean' }).notNull().default(false)
})
