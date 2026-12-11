import type { LlmErrorKind } from './settings'

export type TranscribeResult =
  { ok: true; text: string } | { ok: false; reason: LlmErrorKind | 'unsupported' }
