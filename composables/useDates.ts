import { t, tList, dateLocale } from './useI18n.ts'

const MS_DAY = 86400000

export function todayStr(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function localDay(stamp: string | null | undefined): string {
  if (!stamp || stamp.length <= 10) return stamp ?? ''
  return todayStr(new Date(`${stamp.replace(' ', 'T').replace(/Z$/, '')}Z`))
}

// null if the date is before challenge start. Parsed as UTC so a DST shift in
// between can't turn 24h into 23h and drop a day.
export function challengeDay(startDate: string, today = todayStr()): number | null {
  const diff = Math.round((Date.parse(today + 'T00:00:00Z') - Date.parse(startDate + 'T00:00:00Z')) / MS_DAY)
  return diff < 0 ? null : diff + 1
}

export function fmtWeekdayNarrow(dateStr: string): string {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString(dateLocale(), { weekday: 'narrow' })
}

export function fmtWeekdayMin(dateStr: string): string {
  return tList('common.weekdayMin')[weekdayOf(dateStr)] ?? fmtWeekdayNarrow(dateStr)
}

export function weekdayOf(dateStr: string): number {
  return new Date(dateStr + 'T00:00:00').getDay()
}

export function scheduledOn(days: number | null | undefined, dateStr: string): boolean {
  return !days || ((days >> weekdayOf(dateStr)) & 1) === 1
}

export function fmtWeekdayLong(dateStr: string): string {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString(dateLocale(), { weekday: 'long' })
}

export function fmtShort(dateStr: string): string {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long' })
}

export function fmtSince(dateStr: string): string {
  return fmtShort(dateStr) + (tList('common.monthSince')[Number(dateStr.slice(5, 7)) - 1] ?? '')
}

export function fmtDate(dateStr: string): string {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric' })
}

export function fmtMonth(year: number, month: number): string {
  return new Date(year, month - 1, 1).toLocaleDateString(dateLocale(), {
    month: 'long', year: 'numeric',
  })
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

export function shiftDate(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T00:00:00')
  d.setDate(d.getDate() + days) // not +N*MS_DAY: that lands on 23:00/01:00 across DST
  return todayStr(d)
}

export function fmtAgo(ts: number | null): string {
  if (!ts) return t('ago.never')
  const min = Math.floor((Date.now() - ts) / 60000)
  if (min < 1) return t('ago.now')
  if (min < 60) return t('ago.min', { n: min })
  const h = Math.floor(min / 60)
  if (h < 24) return t('ago.hour', { n: h })
  return t('ago.day', { n: Math.floor(h / 24) })
}
