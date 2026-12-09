export interface WeeklySlot {
  /** 0 = Sunday. */
  weekday: number
  /** `HH:MM`, local time. */
  time: string
}

/** Most recent scheduled moment at or before `now`, in local time (DST handled by Date). */
export function lastScheduledBefore(now: Date, slot: WeeklySlot): Date {
  const [h, m] = slot.time.split(':').map(Number) as [number, number]
  const d = new Date(now)
  d.setHours(h, m, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() - slot.weekday + 7) % 7))
  if (d > now) d.setDate(d.getDate() - 7)
  return d
}

/** Due once per slot: missed weeks collapse into a single catch-up run. */
export function isDue(now: Date, lastRun: Date | null, slot: WeeklySlot): boolean {
  return lastRun === null || lastRun < lastScheduledBefore(now, slot)
}
