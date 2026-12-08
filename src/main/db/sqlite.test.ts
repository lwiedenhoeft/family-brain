import Database from 'better-sqlite3'
import { expect, test } from 'vitest'

test('better-sqlite3 loads', () => {
  const db = new Database(':memory:')
  expect(db.prepare('select 1 as one').get()).toEqual({ one: 1 })
})
