import { test } from 'node:test'
import assert from 'node:assert/strict'
import { localeFor, t, useLocale } from '../composables/useI18n.ts'

test('localeFor picks Turkish for Turkish devices and English otherwise', () => {
  assert.equal(localeFor('tr'), 'tr')
  assert.equal(localeFor('tr-TR'), 'tr')
  assert.equal(localeFor('en-US'), 'en')
  assert.equal(localeFor('de-DE'), 'en')
})

test('a count of one uses the singular text only where a language has one', () => {
  assert.equal(t('today.keptTotal', { n: 1 }), 'toplam 1 kez yaptın')
  globalThis.localStorage = { setItem() {} }
  globalThis.document = { documentElement: {} }
  const { setLocale } = useLocale()
  setLocale('en')
  assert.equal(t('today.keptTotal', { n: 1 }), 'done once in total')
  assert.equal(t('today.keptTotal', { n: 2 }), 'done 2 times in total')
  setLocale('tr')
})
