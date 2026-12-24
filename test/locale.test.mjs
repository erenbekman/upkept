import { test } from 'node:test'
import assert from 'node:assert/strict'
import { localeFor } from '../composables/useI18n.ts'

test('localeFor picks Turkish for Turkish devices and English otherwise', () => {
  assert.equal(localeFor('tr'), 'tr')
  assert.equal(localeFor('tr-TR'), 'tr')
  assert.equal(localeFor('en-US'), 'en')
  assert.equal(localeFor('de-DE'), 'en')
})
