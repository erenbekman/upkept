import assert from 'node:assert/strict'
import test from 'node:test'
import { withoutWeekday } from '../composables/useHabits.ts'

test('withoutWeekday drops one day and keeps the rest', () => {
  assert.equal(withoutWeekday(null, 5), 95)
  assert.equal(withoutWeekday(0b0111110, 5), 0b0011110)
})

test('withoutWeekday refuses to empty the plan', () => {
  assert.equal(withoutWeekday(1 << 5, 5), null)
})
