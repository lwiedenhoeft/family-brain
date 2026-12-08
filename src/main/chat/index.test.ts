import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test } from 'vitest'
import { DEFAULT_SETTINGS, type Settings } from '../../shared/settings'
import { MissingKeyError } from '../ai'
import { createTestModel } from '../ai/test-model'
import { openDatabase, type OpenResult } from '../db'
import { createVault, type Vault } from '../vault'
import { createActionRegistry } from './actions'
import { createChat, systemPrompt } from './index'
import { createUploads, type Uploads } from './uploads'

let opened: OpenResult
let vault: Vault
let uploads: Uploads

beforeEach(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-chat-'))
  opened = await openDatabase({ file: join(dir, 'db'), migrationsFolder: join(__dirname, '../../../drizzle'), backupDir: join(dir, 'b') })
  vault = createVault(join(dir, 'memory'), opened.sqlite)
  uploads = createUploads(join(dir, 'uploads'))
  return () => opened.sqlite.close()
})

const chatWith = (settings: Partial<Settings> = {}, getModel = createTestModel) =>
  createChat({ getModel, getSettings: () => ({ ...DEFAULT_SETTINGS, ...settings }), vault, actions: createActionRegistry(vault), uploads })

test('plain question gets an answer without actions', async () => {
  const r = await chatWith()([{ role: 'user', text: 'Hallo' }])
  expect(r).toEqual({ ok: true, text: 'Test-Antwort auf: Hallo', actions: [] })
})

test('tool call becomes a pending action; nothing written yet', async () => {
  const r = await chatWith()([{ role: 'user', text: 'Merk dir: Kinderärztin ist Dr. Yilmaz' }])
  expect(r.ok && r.actions.map((a) => [a.kind, a.status])).toEqual([['vault.create', 'pending']])
  expect(vault.search('Yilmaz')).toEqual([])
})

test('auto-approve writes directly for own instructions', async () => {
  const r = await chatWith({ autoApproveLocal: true })([{ role: 'user', text: 'Merk dir: Kinderärztin ist Dr. Yilmaz' }])
  expect(r.ok && r.actions[0]!.status).toBe('auto-applied')
  expect(vault.search('Yilmaz')).toHaveLength(1)
})

test('any upload in the conversation forces confirmation', async () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, ...new Array(32).fill(0)])
  const up = uploads.save('brief.png', png)
  if (!up.ok) throw new Error('upload failed')
  const r = await chatWith({ autoApproveLocal: true })([
    { role: 'user', text: 'Was steht hier?', uploads: [up.id] },
    { role: 'assistant', text: 'Ein Elternbrief.' },
    { role: 'user', text: 'Merk dir: Ausflug am Freitag' }
  ])
  expect(r.ok && r.actions[0]!.status).toBe('pending')
})

test('missing key maps to no-key', async () => {
  const r = await chatWith({}, () => {
    throw new MissingKeyError('none')
  })([{ role: 'user', text: 'Hallo' }])
  expect(r).toEqual({ ok: false, reason: 'no-key' })
})

test('system prompt names the active profile', () => {
  const s = { ...DEFAULT_SETTINGS, profiles: { a: 'Anna', b: 'Ben' }, activeProfile: 'a' as const }
  const p = systemPrompt(s, new Date('2026-12-08T12:00:00Z'))
  expect(p).toContain('Es schreibt gerade: Anna')
  expect(p).toContain('Anna und Ben')
  expect(p).toContain('2026')
})
