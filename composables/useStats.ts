import { daysInMonth, localDay, scheduledOn, shiftDate, weekdayOf } from './useDates.ts'

export interface StatHabit { id: number; name: string; created_at: string; color?: string | null; icon?: string | null; days?: number | null }
export interface StatEntry { habit_id: number; date: string; status: string; reason_tag_id: number | null }

export interface MonthStats {
  slots: number
  kept: number
  completion: number
  consistency: number
  topReasonId: number | null
  topReasonCount: number
}

const maxDate = (...d: (string | null | undefined)[]) =>
  d.map(localDay).filter(Boolean).sort().pop() ?? ''

// A day is a "slot" only if the habit could plausibly have been kept that day:
// inside the month, on/after the habit was created and the challenge started,
// and before today, which only counts once it is marked. Days the user marked anyway (past days can be filled
// in by hand) always count, so consistency can never exceed 100%.
export function monthStats(input: {
  habits: StatHabit[]
  entries: StatEntry[]
  year: number
  month: number
  today: string
  challengeStart: string | null
}): MonthStats {
  const { habits, entries, year, month, today, challengeStart } = input
  const mm = String(month).padStart(2, '0')
  const last = daysInMonth(year, month)
  const day = (d: number) => `${year}-${mm}-${String(d).padStart(2, '0')}`

  const active = new Set(habits.map(h => h.id))
  const scoped = entries.filter(e => active.has(e.habit_id))
  const rested = new Set(scoped.filter(e => e.status === 'rest').map(e => `${e.habit_id}-${e.date}`))
  const own = scoped.filter(e => e.status !== 'rest')
  const marked = new Set(own.map(e => `${e.habit_id}-${e.date}`))

  let slots = 0
  for (const h of habits) {
    const from = maxDate(day(1), h.created_at, challengeStart)
    for (let d = 1; d <= last; d++) {
      const date = day(d)
      if (rested.has(`${h.id}-${date}`)) continue
      if (marked.has(`${h.id}-${date}`) || (date >= from && date < today && scheduledOn(h.days, date))) slots++
    }
  }

  const done = own.filter(e => e.status === 'done').length
  const partial = own.filter(e => e.status === 'partial').length

  const tally = new Map<number, number>()
  for (const e of own) {
    if (e.reason_tag_id != null) tally.set(e.reason_tag_id, (tally.get(e.reason_tag_id) ?? 0) + 1)
  }
  let topReasonId: number | null = null
  let topReasonCount = 0
  for (const [id, n] of tally) if (n > topReasonCount) { topReasonId = id; topReasonCount = n }

  return {
    slots,
    kept: done + partial,
    completion: slots ? Math.round(((done + partial * 0.5) / slots) * 100) : 0,
    consistency: slots ? Math.round(((done + partial) / slots) * 100) : 0,
    topReasonId,
    topReasonCount,
  }
}

export interface PeriodSummary {
  kept: number
  activeDays: number
  bestRun: number
  consistency: number
}

export function periodSummary(input: {
  habits: StatHabit[]
  entries: StatEntry[]
  year: number
  month: number | null
  today: string
  challengeStart: string | null
}): PeriodSummary {
  const { habits, entries, year, month, today, challengeStart } = input
  const months = month ? [month] : Array.from({ length: 12 }, (_, i) => i + 1)
  const active = new Set(habits.map(h => h.id))
  let slots = 0
  let shown = 0
  const keptDates: string[] = []
  let kept = 0
  for (const m of months) {
    const prefix = `${year}-${String(m).padStart(2, '0')}`
    const own = entries.filter(e => e.date.startsWith(prefix) && active.has(e.habit_id))
    const stats = monthStats({ habits, entries: own, year, month: m, today, challengeStart })
    slots += stats.slots
    shown += stats.kept
    for (const e of own) {
      if (e.status !== 'done' && e.status !== 'partial') continue
      kept++
      keptDates.push(e.date)
    }
  }
  const days = [...new Set(keptDates)].sort()
  let bestRun = 0
  let run = 0
  days.forEach((d, i) => {
    run = i && shiftDate(days[i - 1], 1) === d ? run + 1 : 1
    bestRun = Math.max(bestRun, run)
  })
  return {
    kept,
    activeDays: days.length,
    bestRun,
    consistency: slots ? Math.round((shown / slots) * 100) : 0,
  }
}

export function hardestWeekday(days: { date: string; value: number }[]): number | null {
  if (!days.length) return null
  const byDay = new Map<number, number[]>()
  for (const { date, value } of days) byDay.set(weekdayOf(date), [...(byDay.get(weekdayOf(date)) ?? []), value])
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length
  const known = [...byDay].filter(([, list]) => list.length >= 2).map(([day, list]) => ({ day, value: mean(list) }))
  if (known.length < 3) return null
  const low = known.reduce((a, b) => (b.value < a.value ? b : a))
  return mean(days.map(d => d.value)) - low.value >= 0.1 ? low.day : null
}

// Today still being unmarked must not read as a broken streak — at 9am you
// haven't had the chance yet. The count starts from yesterday in that case.
export function currentStreaks(
  habits: StatHabit[], entries: StatEntry[], today: string,
): { name: string; days: number; best: number; color: string | null; icon: string | null }[] {
  const kept = new Map<number, Set<string>>()
  const rest = new Map<number, Set<string>>()
  for (const e of entries) {
    const bucket = e.status === 'done' || e.status === 'partial' ? kept : e.status === 'rest' ? rest : null
    if (!bucket) continue
    if (!bucket.has(e.habit_id)) bucket.set(e.habit_id, new Set())
    bucket.get(e.habit_id)!.add(e.date)
  }
  return habits.map(h => {
    const k = kept.get(h.id) ?? new Set<string>()
    const r = rest.get(h.id) ?? new Set<string>()
    const counts = (d: string) => k.has(d) || r.has(d) || !scheduledOn(h.days, d)
    const bridged = (from: string, to: string) => {
      for (let d = shiftDate(from, 1); d < to; d = shiftDate(d, 1)) if (scheduledOn(h.days, d)) return false
      return true
    }
    let cursor = counts(today) ? today : shiftDate(today, -1)
    let days = 0
    while (counts(cursor)) {
      if (k.has(cursor)) days++
      cursor = shiftDate(cursor, -1)
    }
    let best = 0
    let run = 0
    let prev: string | null = null
    for (const d of [...new Set([...k, ...r])].sort()) {
      if (!prev || !bridged(prev, d)) run = 0
      if (k.has(d)) run++
      best = Math.max(best, run)
      prev = d
    }
    return { name: h.name, days, best, color: h.color ?? null, icon: h.icon ?? null }
  })
}
