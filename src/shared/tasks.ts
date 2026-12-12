import type { ProfileId } from './settings'

export type Recurrence =
  | { kind: 'daily' }
  | { kind: 'weeks'; n: number }
  | { kind: 'weekday'; day: number }
  | { kind: 'monthday'; day: number }

/** A calendar day in local time, `YYYY-MM-DD`. */
export type Day = string

export interface TaskDraft {
  title: string
  due: Day | null
  assignee: ProfileId
  recurrence: Recurrence | null
  link?: string | null
}

export interface Task extends TaskDraft {
  id: number
  doneAt: string | null
  /** ISO time of the last local change. */
  updatedAt: string
  /** Came in from Notion (written on a phone); third-party text for the chat. */
  external: boolean
}

export interface DueBuckets {
  overdue: Task[]
  today: Task[]
}

/** Same limit on the desktop and for rows coming from Notion, so an exported title always comes back valid. */
export const MAX_TITLE = 200

/** The task fields mirrored to Notion. */
export interface SyncedFields {
  title: string
  due: Day | null
  assignee: ProfileId
  done: boolean
}

const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag']

export function recurrenceText(r: Recurrence | null): string {
  if (!r) return ''
  switch (r.kind) {
    case 'daily':
      return 'täglich'
    case 'weeks':
      return r.n === 1 ? 'jede Woche' : `alle ${r.n} Wochen`
    case 'weekday':
      return `jeden ${WEEKDAYS[r.day]}`
    case 'monthday':
      return `monatlich am ${r.day}.`
  }
}
