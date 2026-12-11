export interface WeeklySlot {
  /** 0 = Sunday. */
  weekday: number
  /** `HH:MM`, local time. */
  time: string
}

/** Most recent scheduled moment at or before `now`, in local time (DST handled by Date). */
export function lastScheduledBefore(now: Date, slot: WeeklySlot): Date {
  const [h, m] = slot.time.split(':').map(Number) as [number, number]
  // Pick the day first, then the time: setting 02:30 on a spring-forward day would shift it to 03:30 for good.
  const d = new Date(now)
  d.setDate(d.getDate() - ((d.getDay() - slot.weekday + 7) % 7))
  d.setHours(h, m, 0, 0)
  if (d > now) {
    d.setDate(d.getDate() - 7)
    d.setHours(h, m, 0, 0)
  }
  return d
}

export const isValidSlot = (slot: WeeklySlot): boolean =>
  Number.isInteger(slot.weekday) &&
  slot.weekday >= 0 &&
  slot.weekday <= 6 &&
  /^([01]\d|2[0-3]):[0-5]\d$/.test(slot.time)

/** Due once per slot: missed weeks collapse into a single catch-up run. */
export function isDue(now: Date, lastRun: Date | null, slot: WeeklySlot): boolean {
  return lastRun === null || lastRun < lastScheduledBefore(now, slot)
}
