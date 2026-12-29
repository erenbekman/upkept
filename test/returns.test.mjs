import assert from 'node:assert/strict'
import test from 'node:test'
import { mergeReturns, returnsBefore, returnTrend, scanReturns, smallEntry } from '../composables/useReturns.ts'
import { cutCount, seamPaths } from '../composables/useSeams.ts'

const habit = (id, extra = {}) => ({ id, color: null, days: null, goal: null, kind: 'build', created_at: '2026-01-01', ...extra })
const entry = (day, status = 'done', habit_id = 1) => ({ habit_id, date: `2026-07-${String(day).padStart(2, '0')}`, status, amount: null })

test('coming back after missed days is one return with its gap', () => {
  const s = scanReturns([habit(1)], [entry(1), entry(5, 'partial')], '2026-07-05')
  assert.deepEqual(s, { list: [{ date: '2026-07-05', gap: 3, after: '2026-07-01', missed: '2026-07-04' }], gap: 0, missed: null })
})

test('an unmarked today is not missed yet, yesterday is', () => {
  assert.equal(scanReturns([habit(1)], [entry(1)], '2026-07-02').gap, 0)
  const s = scanReturns([habit(1)], [entry(1)], '2026-07-03')
  assert.equal(s.gap, 1)
  assert.equal(s.missed, '2026-07-02')
})

test('rest days and unplanned days do not crack the number', () => {
  assert.equal(scanReturns([habit(1)], [entry(1), entry(2, 'rest')], '2026-07-03').gap, 0)
  const weekdays = habit(1, { days: 0b0111110 })
  assert.equal(scanReturns([weekdays], [entry(3)], '2026-07-06').gap, 0)
})

test('nothing kept yet means nothing to come back to', () => {
  assert.deepEqual(scanReturns([habit(1)], [entry(1, 'missed')], '2026-07-05'), { list: [], gap: 0, missed: null })
})

test('one kept habit is enough for the day', () => {
  assert.equal(scanReturns([habit(1), habit(2)], [entry(1), entry(2, 'missed'), entry(2, 'done', 2)], '2026-07-03').gap, 0)
})

test('an archived habit stops being expected after its last entry', () => {
  const s = scanReturns([habit(1, { until: '2026-07-01' })], [entry(1)], '2026-07-05')
  assert.equal(s.gap, 0)
})

test('a stored return survives a plan change', () => {
  const entries = [entry(1), entry(3), entry(4)]
  const stored = scanReturns([habit(1)], entries, '2026-07-20').list
  assert.equal(stored.length, 1)
  assert.deepEqual(mergeReturns(stored, [], entries, '2026-07-20'), stored)
})

test('a stored return goes when its day is undone or the gap was filled in', () => {
  const stored = scanReturns([habit(1)], [entry(1), entry(3)], '2026-07-03').list
  assert.deepEqual(mergeReturns(stored, [], [entry(1)], '2026-07-03'), [])
  assert.deepEqual(mergeReturns(stored, [], [entry(1), entry(2), entry(3)], '2026-07-03'), [])
})

test('a plan change cannot invent old returns', () => {
  const entries = [entry(1), entry(3), entry(18), entry(20)]
  const scanned = scanReturns([habit(1)], entries, '2026-07-20').list
  assert.deepEqual(mergeReturns([], scanned, entries, '2026-07-20').map(r => r.date), ['2026-07-18', '2026-07-20'])
})

test('the trend only speaks up when returns got quicker', () => {
  const gaps = list => list.map(gap => ({ gap }))
  assert.equal(returnTrend(gaps([4, 4, 4])), null)
  assert.equal(returnTrend(gaps([1, 1, 1, 1, 2, 2, 2, 2])), null)
  assert.deepEqual(returnTrend(gaps([3, 3, 3, 3, 1, 1, 1, 1])), { before: 3, now: 1 })
})

test('a small step reads its amount only in the habit unit', () => {
  const h = { kind: 'build', goal: 20, unit: 'dk', small_step: '5 dk' }
  assert.deepEqual(smallEntry(h), { status: 'partial', amount: 5 })
  assert.deepEqual(smallEntry({ ...h, goal: 10000, unit: 'adım', small_step: '1.000 adım' }), { status: 'partial', amount: 1000 })
  assert.deepEqual(smallEntry({ ...h, small_step: null }), { status: 'partial', amount: 2 })
  assert.deepEqual(smallEntry({ ...h, unit: 'km', goal: 3 }), { status: 'partial', amount: null })
  assert.deepEqual(smallEntry({ ...h, goal: null }), { status: 'partial', amount: null })
  assert.deepEqual(smallEntry({ ...h, kind: 'quit' }), { status: 'done', amount: null })
})

test('a seam keeps its shape and grows with the gap', () => {
  const draw = gap => seamPaths({ seed: '2026-07-05', gap }, 4, 2, 350, 230, 287)
  assert.deepEqual(draw(1), draw(1))
  assert.deepEqual([1, 3, 14].map(cutCount), [1, 2, 3])
  assert.deepEqual(draw(14).slice(0, 1), draw(1))
  assert.ok(draw(14).every(d => !d.includes('NaN')))
})

test('the widget gets the break as it stood before today', () => {
  const back = scanReturns([habit(1)], [entry(1), entry(3), entry(7)], '2026-07-07')
  assert.deepEqual(returnsBefore(back, '2026-07-07'), { returns: [{ date: '2026-07-03', gap: 1 }], gap: 3 })
  const away = scanReturns([habit(1)], [entry(1), entry(3)], '2026-07-07')
  assert.deepEqual(returnsBefore(away, '2026-07-07'), { returns: [{ date: '2026-07-03', gap: 1 }], gap: 3 })
})
