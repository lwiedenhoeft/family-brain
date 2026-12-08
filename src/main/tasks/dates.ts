import type { Day, Recurrence } from '../../shared/tasks'

// Days are computed on UTC noon so DST switches never shift a calendar day.
const parse = (day: Day): Date => new Date(`${day}T12:00:00Z`)
const format = (d: Date): Day => d.toISOString().slice(0, 10)

export const isDay = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s) && format(parse(s)) === s

export function addDays(day: Day, n: number): Day {
  const d = parse(day)
  d.setUTCDate(d.getUTCDate() + n)
  return format(d)
}

export function localToday(now = new Date()): Day {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

const daysInMonth = (year: number, month0: number): number => new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate()

/** Next due day of a routine. daily/weeks count from completion, weekday/monthday from the plan. */
export function nextDue(rule: Recurrence, plannedDue: Day | null, completedOn: Day): Day {
  switch (rule.kind) {
    case 'daily':
      return addDays(completedOn, 1)
    case 'weeks':
      return addDays(completedOn, 7 * rule.n)
    case 'weekday': {
      const from = plannedDue ?? completedOn
      const diff = (rule.day - parse(from).getUTCDay() + 7) % 7
      return addDays(from, diff === 0 ? 7 : diff)
    }
    case 'monthday': {
      const from = parse(plannedDue ?? completedOn)
      const year = from.getUTCFullYear() + (from.getUTCMonth() === 11 ? 1 : 0)
      const month = (from.getUTCMonth() + 1) % 12
      return format(new Date(Date.UTC(year, month, Math.min(rule.day, daysInMonth(year, month)), 12)))
    }
  }
}
