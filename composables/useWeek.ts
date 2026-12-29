import { shiftDate, weekdayOf } from './useDates.ts'
import { dayFraction, type FillEntry, type FillHabit } from './useDayFill.ts'

export const REVIEW_HOUR = 18
const MIN_PLANNED = 3
const HARD_GAP = 0.34

export interface WeekEntry extends FillEntry { reason_tag_id: number | null }
export interface WeekReview {
  start: string
  days: { date: string; value: number | null }[]
  active: number
  hardest: string | null
  reason: { id: number; count: number } | null
}

export function reviewStart(today: string, hour: number): string | null {
  const weekday = weekdayOf(today)
  if (weekday === 0 && hour >= REVIEW_HOUR) return shiftDate(today, -6)
  return weekday === 1 ? shiftDate(today, -7) : null
}

export function weekReview(habits: FillHabit[], entries: WeekEntry[], start: string, today: string): WeekReview | null {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = shiftDate(start, i)
    return { date, value: dayFraction(habits, entries, date) }
  })
  const own = entries.filter(e => e.date >= start && e.date <= days[6].date)
  const active = new Set(own.filter(e => e.status === 'done' || e.status === 'partial').map(e => e.date)).size
  const planned = days.filter((d): d is { date: string; value: number } => d.value !== null)
  if (!active || planned.length < MIN_PLANNED) return null

  const ranked = planned.filter(d => d.date !== today).sort((a, b) => a.value - b.value)
  const hardest = ranked.length > 1 && ranked[1].value > ranked[0].value && ranked[ranked.length - 1].value - ranked[0].value >= HARD_GAP
    ? ranked[0].date
    : null

  const counts = new Map<number, number>()
  for (const e of own) if (e.status === 'missed' && e.reason_tag_id != null) counts.set(e.reason_tag_id, (counts.get(e.reason_tag_id) ?? 0) + 1)
  const top = [...counts].sort((a, b) => b[1] - a[1])[0]
  return { start, days, active, hardest, reason: top ? { id: top[0], count: top[1] } : null }
}
