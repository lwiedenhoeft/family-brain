import { mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { MAX_UPLOAD_BYTES } from '../../shared/chat'
import { createUploads } from './uploads'

const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(32).fill(0)])
const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0)
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a)
const WEBP = bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50)
const PDF = bytes(0x25, 0x50, 0x44, 0x46, 0x2d, 0x31)
const EXE = bytes(0x4d, 0x5a, 0x90)

const dir = () => mkdtempSync(join(tmpdir(), 'fb-uploads-'))

test.each([
  ['brief.jpg', JPEG, 'jpg'],
  ['scan.png', PNG, 'png'],
  ['foto.webp', WEBP, 'webp'],
  ['Elternbrief März.pdf', PDF, 'pdf'],
  ['renamed.exe', PNG, 'png'],
  [
    'Schulmail.eml',
    new Uint8Array(Buffer.from('From: Schule <s@schule.de>\r\nSubject: Ausflug\r\n\r\nHallo')),
    'eml'
  ]
])('%s is stored as %s', (name, data, ext) => {
  const d = dir()
  const r = createUploads(d).save(name, data)
  expect(r.ok).toBe(true)
  if (r.ok) {
    expect(r.id.endsWith(`.${ext}`)).toBe(true)
    expect(readdirSync(d)).toEqual([r.id])
  }
})

test('executable is rejected', () => {
  expect(createUploads(dir()).save('evil.jpg', EXE)).toEqual({
    ok: false,
    reason: 'unsupported-type'
  })
})

test('too large is rejected', () => {
  const big = new Uint8Array(MAX_UPLOAD_BYTES + 1)
  big.set([0xff, 0xd8, 0xff])
  expect(createUploads(dir()).save('big.jpg', big)).toEqual({ ok: false, reason: 'too-large' })
})

test('load rejects path tricks', () => {
  const u = createUploads(dir())
  expect(() => u.load('../family-brain.db')).toThrow()
  const r = u.save('brief.pdf', PDF)
  if (r.ok) expect(u.load(r.id).kind.part).toBe('file')
})

test('an e-mail loads as text for the model, never as a file', () => {
  const u = createUploads(dir())
  const r = u.save(
    'mail.eml',
    new Uint8Array(Buffer.from('From: Schule <s@schule.de>\r\nSubject: Ausflug\r\n\r\nHallo'))
  )
  if (!r.ok) throw new Error('save failed')
  expect(u.load(r.id).kind).toMatchObject({ ext: 'eml', part: 'text' })
})

test('plain text that is not a mail is still rejected', () => {
  expect(
    createUploads(dir()).save('notiz.eml', new Uint8Array(Buffer.from('Milch\nBrot\n')))
  ).toEqual({ ok: false, reason: 'unsupported-type' })
})
