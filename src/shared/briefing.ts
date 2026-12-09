import type { LlmErrorKind } from './settings'

export interface BriefingView {
  id: number
  createdAt: string
  text: string | null
  error: LlmErrorKind | null
}
