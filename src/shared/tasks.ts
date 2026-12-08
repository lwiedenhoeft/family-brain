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
}

export interface DueBuckets {
  overdue: Task[]
  today: Task[]
}
