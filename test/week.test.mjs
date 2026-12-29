import assert from 'node:assert/strict'
import test from 'node:test'
import { reviewStart, weekReview } from '../composables/useWeek.ts'

const habit = { id: 1, color: null, days: null, goal: null, kind: 'build', created_at: '2026-01-01' }
const entry = (day, status = 'done', reason_tag_id = null) => ({ habit_id: 1, date: `2026-12-${day}`, status, amount: null, reason_tag_id })

test('the review opens on Sunday evening and stays through Monday', () => {
  assert.equal(reviewStart('2026-12-27', 17), null)
  assert.equal(reviewStart('2026-12-27', 18), '2026-12-21')
  assert.equal(reviewStart('2026-12-28', 9), '2026-12-21')
  assert.equal(reviewStart('2026-12-29', 20), null)
})

test('a week shows its active days, one clear hard day and the top reason', () => {
  const list = [entry(21), entry(22), entry(23, 'missed', 4), entry(24), entry(25, 'partial'), entry(26), entry(27)]
  const r = weekReview([habit], list, '2026-12-21', '2026-12-28')
  assert.equal(r.active, 6)
  assert.equal(r.hardest, '2026-12-23')
  assert.deepEqual(r.reason, { id: 4, count: 1 })
})

test('no hard day is named when several tie or only today is open', () => {
  assert.equal(weekReview([habit], [entry(21), entry(22)], '2026-12-21', '2026-12-28').hardest, null)
  const open = [21, 22, 23, 24, 25, 26].map(d => entry(d))
  assert.equal(weekReview([habit], open, '2026-12-21', '2026-12-27').hardest, null)
})

test('an empty or barely started week has no review', () => {
  assert.equal(weekReview([habit], [entry(23, 'missed', 4)], '2026-12-21', '2026-12-28'), null)
  assert.equal(weekReview([{ ...habit, created_at: '2026-12-26' }], [entry(26)], '2026-12-21', '2026-12-28'), null)
})
