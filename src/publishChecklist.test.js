import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizePublishChecklist, readPublishChecklist } from './publishChecklist.js'

test('normalizes checklist values to the exact expected length', () => {
  assert.deepEqual(normalizePublishChecklist([true, 'yes', false, true], 3), [true, false, false])
  assert.deepEqual(normalizePublishChecklist([true], 3), [true, false, false])
  assert.deepEqual(normalizePublishChecklist(null, 2), [false, false])
  assert.deepEqual(normalizePublishChecklist({ 0: true }, 2), [false, false])
})

test('rejects invalid checklist lengths safely', () => {
  assert.deepEqual(normalizePublishChecklist([], -1), [])
  assert.deepEqual(normalizePublishChecklist([], 1.5), [])
  assert.deepEqual(normalizePublishChecklist([], 101), [])
})

test('reads valid saved checklist and recovers from malformed storage', () => {
  const storage = { getItem: () => '[true,false,true]' }
  assert.deepEqual(readPublishChecklist(storage, 'checks', 3), [true, false, true])
  assert.deepEqual(readPublishChecklist({ getItem: () => '{bad json' }, 'checks', 2), [false, false])
  assert.deepEqual(readPublishChecklist({ getItem: () => null }, 'checks', 2), [false, false])
  assert.deepEqual(readPublishChecklist({ getItem: () => { throw new Error('blocked') } }, 'checks', 2), [false, false])
})
