// npm test
import assert from 'node:assert/strict'
import test from 'node:test'
import { monthStats, currentStreaks, hardestWeekday, periodSummary } from '../composables/useStats.ts'

const h = (id, name, created_at) => ({ id, name, created_at })
const e = (habit_id, date, status, reason_tag_id = null) => ({ habit_id, date, status, reason_tag_id })
const base = { year: 2026, month: 7, today: '2026-07-10', challengeStart: null }

test('slots only cover days before an unmarked today', () => {
  const s = monthStats({ ...base, habits: [h(1, 'A', '2026-06-01 09:00:00')], entries: [] })
  assert.equal(s.slots, 9) // 1–9 July, not 31
})

test('a habit added mid-month is not charged for the days before it existed', () => {
  const s = monthStats({ ...base, habits: [h(1, 'A', '2026-07-08 09:00:00')], entries: [] })
  assert.equal(s.slots, 2) // 8, 9
})

test('days before the challenge start do not count', () => {
  const s = monthStats({
    ...base, challengeStart: '2026-07-06',
    habits: [h(1, 'A', '2026-06-01 09:00:00')], entries: [],
  })
  assert.equal(s.slots, 4) // 6–9
})

test('entries from removed habits are ignored, not counted as extra', () => {
  const s = monthStats({
    ...base,
    habits: [h(1, 'A', '2026-06-01 09:00:00')],
    entries: [e(1, '2026-07-01', 'done'), e(99, '2026-07-02', 'done')], // 99 deactivated
  })
  assert.equal(s.kept, 1)
  assert.equal(s.consistency, 11) // 1/9, not 2/9
})

test('back-filling a day before the habit existed never exceeds 100%', () => {
  const s = monthStats({
    ...base,
    habits: [h(1, 'A', '2026-07-08 09:00:00')],
    entries: [e(1, '2026-07-01', 'done'), e(1, '2026-07-08', 'done'), e(1, '2026-07-09', 'done'), e(1, '2026-07-10', 'done')],
  })
  assert.equal(s.slots, 4) // 8,9,10 + the back-filled 1st
  assert.equal(s.consistency, 100)
  assert.equal(s.completion, 100)
})

test('partial counts as half for completion, whole for consistency', () => {
  const s = monthStats({
    ...base, today: '2026-07-02',
    habits: [h(1, 'A', '2026-06-01 09:00:00')],
    entries: [e(1, '2026-07-01', 'done'), e(1, '2026-07-02', 'partial')],
  })
  assert.equal(s.completion, 75)
  assert.equal(s.consistency, 100)
})

test('missed days lower both completion and consistency', () => {
  const s = monthStats({
    ...base, today: '2026-07-02',
    habits: [h(1, 'A', '2026-06-01 09:00:00')],
    entries: [e(1, '2026-07-01', 'done'), e(1, '2026-07-02', 'missed')],
  })
  assert.equal(s.completion, 50)
  assert.equal(s.consistency, 50)
})

test('top reason is the most frequent tag', () => {
  const s = monthStats({
    ...base,
    habits: [h(1, 'A', '2026-06-01 09:00:00'), h(2, 'B', '2026-06-01 09:00:00')],
    entries: [e(1, '2026-07-01', 'missed', 5), e(2, '2026-07-01', 'missed', 5), e(1, '2026-07-02', 'missed', 7)],
  })
  assert.equal(s.topReasonId, 5)
  assert.equal(s.topReasonCount, 2)
})

test('no habits means zero, not a division by zero', () => {
  const s = monthStats({ ...base, habits: [], entries: [] })
  assert.deepEqual([s.slots, s.completion, s.consistency], [0, 0, 0])
})

test('a future month has no slots', () => {
  const s = monthStats({ ...base, year: 2026, month: 9, habits: [h(1, 'A', '2026-06-01')], entries: [] })
  assert.equal(s.slots, 0)
})

test('a past month counts every one of its days', () => {
  const s = monthStats({ ...base, month: 6, habits: [h(1, 'A', '2026-05-01')], entries: [] })
  assert.equal(s.slots, 30)
})

test('an unmarked today does not reset the streak', () => {
  const st = currentStreaks(
    [h(1, 'A', '2026-06-01')],
    [e(1, '2026-07-08', 'done'), e(1, '2026-07-09', 'done')],
    '2026-07-10',
  )
  assert.equal(st[0].days, 2)
})

test('a missed day does break the streak', () => {
  const st = currentStreaks(
    [h(1, 'A', '2026-06-01')],
    [e(1, '2026-07-08', 'done'), e(1, '2026-07-09', 'missed'), e(1, '2026-07-10', 'done')],
    '2026-07-10',
  )
  assert.equal(st[0].days, 1)
})

test('best streak survives a later break', () => {
  const st = currentStreaks(
    [h(1, 'A', '2026-06-01')],
    [
      e(1, '2026-06-28', 'done'), e(1, '2026-06-29', 'done'), e(1, '2026-06-30', 'partial'), e(1, '2026-07-01', 'done'),
      e(1, '2026-07-02', 'missed'), e(1, '2026-07-09', 'done'),
    ],
    '2026-07-10',
  )
  assert.equal(st[0].days, 1)
  assert.equal(st[0].best, 4)
})

test('partial keeps the streak alive', () => {
  const st = currentStreaks(
    [h(1, 'A', '2026-06-01')],
    [e(1, '2026-07-09', 'partial'), e(1, '2026-07-10', 'done')],
    '2026-07-10',
  )
  assert.equal(st[0].days, 2)
})

test('a rest day leaves the month slots instead of counting as missed', () => {
  const s = monthStats({
    ...base,
    habits: [h(1, 'A', '2026-06-01 09:00:00')],
    entries: [e(1, '2026-07-01', 'done'), e(1, '2026-07-02', 'rest')],
  })
  assert.equal(s.slots, 8)
  assert.equal(s.kept, 1)
})

test('a rest day bridges a streak without adding to it', () => {
  const st = currentStreaks(
    [h(1, 'A', '2026-06-01')],
    [e(1, '2026-07-07', 'done'), e(1, '2026-07-08', 'rest'), e(1, '2026-07-09', 'done')],
    '2026-07-10',
  )
  assert.equal(st[0].days, 2)
  assert.equal(st[0].best, 2)
})

test('unscheduled days are not slots unless marked', () => {
  const weekdays = 0b0111110
  const s = monthStats({ ...base, habits: [{ ...h(1, 'A', '2026-06-01 09:00:00'), days: weekdays }], entries: [e(1, '2026-07-04', 'done')] })
  assert.equal(s.slots, 8)
  assert.equal(s.kept, 1)
})

test('unscheduled days bridge a streak without counting', () => {
  const weekdays = 0b0111110
  const habit = { ...h(1, 'A', '2026-06-01 09:00:00'), days: weekdays }
  const entries = ['2026-07-02', '2026-07-03', '2026-07-06'].map(d => e(1, d, 'done'))
  const [s] = currentStreaks([habit], entries, '2026-07-07')
  assert.equal(s.days, 3)
  assert.equal(s.best, 3)
})

test('periodSummary counts kept entries, active days and the best run in one month', () => {
  const s = periodSummary({
    ...base,
    habits: [h(1, 'A', '2026-06-01 09:00:00')],
    entries: [e(1, '2026-07-01', 'done'), e(1, '2026-07-02', 'partial'), e(1, '2026-07-04', 'done'), e(1, '2026-07-05', 'missed'), e(1, '2026-06-30', 'done')],
  })
  assert.equal(s.kept, 3)
  assert.equal(s.activeDays, 3)
  assert.equal(s.bestRun, 2)
  assert.equal(s.consistency, 33)
})

test('periodSummary spans the whole year when month is null', () => {
  const s = periodSummary({
    ...base,
    month: null,
    habits: [h(1, 'A', '2026-06-01 09:00:00')],
    entries: [e(1, '2026-06-30', 'done'), e(1, '2026-07-01', 'done')],
  })
  assert.equal(s.kept, 2)
  assert.equal(s.bestRun, 2)
})

test('today joins the slots once it is marked', () => {
  const s = monthStats({ ...base, habits: [h(1, 'A', '2026-07-09 09:00:00')], entries: [e(1, '2026-07-10', 'done')] })
  assert.equal(s.slots, 2)
  assert.equal(s.consistency, 50)
})

const weeks = (n, value) => Array.from({ length: n * 7 }, (_, i) => {
  const date = `2026-06-${String(i + 1).padStart(2, '0')}`
  return { date, value: value(new Date(`${date}T00:00:00`).getDay()) }
})

test('hardestWeekday finds the day that stays clearly below the rest', () => {
  assert.equal(hardestWeekday(weeks(3, d => (d === 5 ? 0.2 : 0.8))), 5)
})

test('hardestWeekday stays quiet without enough data or a clear gap', () => {
  assert.equal(hardestWeekday([]), null)
  assert.equal(hardestWeekday(weeks(1, d => (d === 5 ? 0 : 1))), null)
  assert.equal(hardestWeekday(weeks(3, d => (d === 5 ? 0.75 : 0.8))), null)
})
