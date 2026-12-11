import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { MAX_UPLOAD_BYTES, type UploadResult } from '../../shared/chat'
import { slugify } from '../vault/paths'
import { isEmail } from './email'

export type UploadKind =
  | { ext: 'jpg' | 'png' | 'webp'; mediaType: string; part: 'image' }
  | { ext: 'pdf'; mediaType: 'application/pdf'; part: 'file' }
  // Mails go to the model as cleaned-up text (see email.ts), never as the raw file.
  | { ext: 'eml'; mediaType: 'message/rfc822'; part: 'text' }

// The declared MIME type comes from the renderer and is not trusted; the bytes decide.
export function sniff(bytes: Uint8Array): UploadKind | undefined {
  const at = (offset: number, sig: number[]): boolean =>
    sig.every((b, i) => bytes[offset + i] === b)
  if (at(0, [0xff, 0xd8, 0xff])) return { ext: 'jpg', mediaType: 'image/jpeg', part: 'image' }
  if (at(0, [0x89, 0x50, 0x4e, 0x47])) return { ext: 'png', mediaType: 'image/png', part: 'image' }
  if (at(0, [0x52, 0x49, 0x46, 0x46]) && at(8, [0x57, 0x45, 0x42, 0x50]))
    return { ext: 'webp', mediaType: 'image/webp', part: 'image' }
  if (at(0, [0x25, 0x50, 0x44, 0x46, 0x2d]))
    return { ext: 'pdf', mediaType: 'application/pdf', part: 'file' }
  if (isEmail(bytes)) return { ext: 'eml', mediaType: 'message/rfc822', part: 'text' }
  return undefined
}

const UPLOAD_ID = /^[0-9TZ-]+-[a-z0-9-]+\.(jpg|png|webp|pdf|eml)$/

export function createUploads(dir: string) {
  mkdirSync(dir, { recursive: true })
  return {
    save(name: string, bytes: Uint8Array): UploadResult {
      if (bytes.byteLength > MAX_UPLOAD_BYTES) return { ok: false, reason: 'too-large' }
      const kind = sniff(bytes)
      if (!kind) return { ok: false, reason: 'unsupported-type' }
      const stamp = new Date().toISOString().replace(/[:.]/g, '-')
      const id = `${stamp}-${slugify(name.replace(/\.[^.]*$/, ''))}.${kind.ext}`
      writeFileSync(join(dir, id), bytes)
      return { ok: true, id }
    },

    load(id: string): { bytes: Uint8Array; kind: UploadKind } {
      if (!UPLOAD_ID.test(id) || basename(id) !== id) throw new Error(`Invalid upload id ${id}`)
      const bytes = readFileSync(join(dir, id))
      const kind = sniff(bytes)
      if (!kind) throw new Error(`Upload ${id} has an unsupported type`)
      return { bytes, kind }
    }
  }
}

export type Uploads = ReturnType<typeof createUploads>
