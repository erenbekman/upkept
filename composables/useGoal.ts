import type { EntryStatus } from './useEntries.ts'

export function amountStatus(goal: number, amount: number): EntryStatus | null {
  if (amount >= goal) return 'done'
  if (amount > 0) return 'partial'
  return null
}

export function goalStep(goal: number): number {
  if (goal <= 12) return 1
  const raw = goal / 8
  const mag = 10 ** Math.floor(Math.log10(raw))
  const lead = raw / mag
  return (lead >= 5 ? 5 : lead >= 2 ? 2 : 1) * mag
}

const MAX_AMOUNT = 999999
const round = (n: number) => Math.round(n * 100) / 100

export function stepAmount(amount: number, goal: number, dir: 1 | -1): number {
  const next = amount + dir * goalStep(goal)
  if (dir * (goal - amount) > 0 && dir * (next - goal) > 0) return goal
  return Math.min(MAX_AMOUNT, Math.max(0, round(next)))
}

export function stepGoal(goal: number, dir: 1 | -1): number {
  const next = round(goal + dir * goalStep(goal))
  return next > 0 ? Math.min(MAX_AMOUNT, next) : goal
}

export function parseAmount(text: string): number | null {
  const compact = text.replace(/\s/g, '')
  const plain = /^[1-9]\d{0,2}([.,])\d{3}(\1\d{3})*$/.test(compact) ? compact.replace(/[.,]/g, '') : compact.replace(',', '.')
  if (!/^(\d+\.?\d*|\.\d+)$/.test(plain)) return null
  return Math.min(MAX_AMOUNT, round(Number(plain)))
}

export function fmtAmount(n: number): string {
  return String(round(n))
}

export function fmtProgress(amount: number | null | undefined, goal: number, unit: string | null): string {
  return `${fmtAmount(amount ?? 0)} / ${fmtAmount(goal)}${unit ? ` ${unit}` : ''}`
}
