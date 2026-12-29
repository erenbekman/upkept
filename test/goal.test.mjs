import assert from 'node:assert/strict'
import test from 'node:test'
import { amountStatus, fmtAmount, fmtProgress, goalStep, parseAmount, stepAmount, stepGoal } from '../composables/useGoal.ts'

test('reaching the goal is done, part of it is partial, nothing is unlogged', () => {
  assert.equal(amountStatus(8, 8), 'done')
  assert.equal(amountStatus(8, 10), 'done')
  assert.equal(amountStatus(8, 3), 'partial')
  assert.equal(amountStatus(8, 0), null)
})

test('the tap step stays small for counts and scales for big goals', () => {
  assert.equal(goalStep(8), 1)
  assert.equal(goalStep(20), 2)
  assert.equal(goalStep(60), 5)
  assert.equal(goalStep(10000), 1000)
})

test('progress reads amount over goal with the unit', () => {
  assert.equal(fmtProgress(3, 8, 'bardak'), '3 / 8 bardak')
  assert.equal(fmtProgress(null, 2.5, 'L'), '0 / 2.5 L')
  assert.equal(fmtProgress(1, 20, null), '1 / 20')
})

test('a typed amount accepts both decimal marks and grouped thousands', () => {
  assert.equal(parseAmount('10000'), 10000)
  assert.equal(parseAmount('10.000'), 10000)
  assert.equal(parseAmount('10,000'), 10000)
  assert.equal(parseAmount('1.250.000'), 999999)
  assert.equal(parseAmount('2,5'), 2.5)
  assert.equal(parseAmount('0.125'), 0.13)
  assert.equal(parseAmount('0'), 0)
  for (const bad of ['', ' ', 'abc', '-5', '1.2.3', '.', '1e5']) assert.equal(parseAmount(bad), null)
})

test('stepping lands on the goal instead of jumping over it', () => {
  assert.equal(stepAmount(9500, 10000, 1), 10000)
  assert.equal(stepAmount(10500, 10000, -1), 10000)
  assert.equal(stepAmount(10000, 10000, 1), 11000)
  assert.equal(stepAmount(10000, 10000, -1), 9000)
  assert.equal(stepAmount(2, 2.5, 1), 2.5)
  assert.equal(stepAmount(300, 10000, -1), 0)
})

test('goal steps scale with the goal and never reach zero', () => {
  assert.equal(stepGoal(8000, 1), 9000)
  assert.equal(stepGoal(1000, -1), 900)
  assert.equal(stepGoal(1, -1), 1)
  assert.equal(stepGoal(0.5, -1), 0.5)
})

test('an amount shows every digit that is stored', () => {
  assert.equal(fmtAmount(2.25), '2.25')
  assert.equal(fmtAmount(2), '2')
})
