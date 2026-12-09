import { blob, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import type { Recurrence } from '../../shared/tasks'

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
  createdAt: text('created_at').notNull()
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
