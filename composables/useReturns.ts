import { shiftDate, todayStr } from './useDates.ts'
import { plannedOn, type FillEntry, type FillHabit } from './useDayFill.ts'
import { amountStatus, fmtAmount, goalStep, parseAmount } from './useGoal.ts'
import type { EntryStatus } from './useEntries.ts'
import { t } from './useI18n.ts'

export interface Comeback { date: string; gap: number; after: string; missed: string }
export interface ReturnState { list: Comeback[]; gap: number; missed: string | null }
export interface ReturnHabit extends FillHabit { until?: string | null }
export interface SmallHabit { kind: string; goal: number | null; unit: string | null; small_step: string | null }

const META_KEY = 'returns'
const RECENT_DAYS = 7
const TREND_SIZE = 4

const isKept = (e: Pick<FillEntry, 'status'>) => e.status === 'done' || e.status === 'partial'

export function scanReturns(habits: ReturnHabit[], entries: FillEntry[], today: string): ReturnState {
  const byDate = new Map<string, FillEntry[]>()
  for (const e of entries) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e])
  const first = entries.filter(isKept).map(e => e.date).sort()[0]
  const list: Comeback[] = []
  let gap = 0
  let missed: string | null = null
  let after = first
  for (let d = first; d && d <= today; d = shiftDate(d, 1)) {
    const own = byDate.get(d) ?? []
    if (own.some(isKept)) {
      if (gap) list.push({ date: d, gap, after, missed: missed! })
      gap = 0
      missed = null
      after = d
      continue
    }
    if (d === today || own.some(e => e.status === 'rest')) continue
    if (own.length || habits.some(h => (!h.until || d <= h.until) && plannedOn(h, d))) {
      gap++
      missed = d
    }
  }
  return { list, gap, missed }
}

export function mergeReturns(stored: Comeback[] | null, scanned: Comeback[], entries: FillEntry[], today: string): Comeback[] {
  if (!stored) return scanned
  const days = [...new Set(entries.filter(isKept).map(e => e.date))].sort()
  const previous = new Map(days.map((d, i) => [d, days[i - 1]]))
  const valid = stored.filter(r => previous.get(r.date) === r.after)
  const known = new Set(valid.map(r => r.date))
  const recent = shiftDate(today, -RECENT_DAYS)
  return [...valid, ...scanned.filter(r => r.date >= recent && !known.has(r.date))]
    .sort((a, b) => a.date.localeCompare(b.date))
}

export function returnsBefore(state: Pick<ReturnState, 'list' | 'gap'>, date: string): { returns: { date: string; gap: number }[]; gap: number } {
  return {
    returns: state.list.filter(r => r.date < date).map(r => ({ date: r.date, gap: r.gap })),
    gap: state.list.find(r => r.date === date)?.gap ?? state.gap,
  }
}

export function returnTrend(list: Pick<Comeback, 'gap'>[]): { before: number; now: number } | null {
  if (list.length < TREND_SIZE * 2) return null
  const mean = (part: Pick<Comeback, 'gap'>[]) => part.reduce((a, r) => a + r.gap, 0) / part.length
  const before = mean(list.slice(0, TREND_SIZE))
  const now = mean(list.slice(-TREND_SIZE))
  return now < before ? { before, now } : null
}

export function smallEntry(h: SmallHabit): { status: EntryStatus; amount: number | null } {
  if (h.kind === 'quit') return { status: 'done', amount: null }
  if (!h.goal) return { status: 'partial', amount: null }
  if (!h.small_step) return { status: amountStatus(h.goal, goalStep(h.goal))!, amount: goalStep(h.goal) }
  const match = h.small_step.match(/^\s*(\d+(?:[.,]\d+)*)\s*(.*)$/)
  const amount = match ? parseAmount(match[1]) : null
  const sameUnit = !match?.[2].trim() || match[2].trim().toLowerCase() === (h.unit ?? '').trim().toLowerCase()
  if (!amount || !sameUnit) return { status: 'partial', amount: null }
  return { status: amountStatus(h.goal, amount)!, amount: Math.min(h.goal, amount) }
}

export function smallLabel(h: SmallHabit): string {
  if (h.kind === 'quit') return t('returns.clearToday')
  if (h.small_step) return h.small_step
  return h.goal ? `${fmtAmount(goalStep(h.goal))}${h.unit ? ` ${h.unit}` : ''}` : t('returns.anyBit')
}

function parseStored(raw: string | null): Comeback[] | null {
  try {
    const list = JSON.parse(raw ?? 'null')
    return Array.isArray(list) ? list : null
  } catch {
    return null
  }
}

export function useReturns() {
  const db = useDb()
  const habits = useHabits()
  const entries = useEntries()

  async function read(): Promise<ReturnState> {
    const today = todayStr()
    const [active, archived, all, raw] = await Promise.all([
      habits.listActive(),
      habits.listArchived(),
      entries.getRange('2000-01-01', today),
      db.getMeta(META_KEY),
    ])
    const lastEntry = new Map(all.map(e => [e.habit_id, e.date]))
    const ended = archived.filter(h => lastEntry.has(h.id)).map(h => ({ ...h, until: lastEntry.get(h.id) }))
    const scan = scanReturns([...active, ...ended], all, today)
    const list = mergeReturns(parseStored(raw), scan.list, all, today)
    const next = JSON.stringify(list)
    if (next !== raw) await db.cacheMeta(META_KEY, next)
    return { ...scan, list }
  }

  return { read }
}
