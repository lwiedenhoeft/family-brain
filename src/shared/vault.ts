export type WriteSource = 'user' | 'llm'

export interface NoteSummary {
  id: string
  title: string
  modified: number
}

export interface SearchHit {
  id: string
  title: string
  /** Matches are wrapped in [ and ]. */
  snippet: string
}
