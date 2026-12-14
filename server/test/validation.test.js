import test from 'node:test'
import assert from 'node:assert/strict'
import { summarize, validateReading } from '../src/validation.js'

const validReading = { date: '2026-10-15', slot: 'Morning (fasting)', value: 110 }

test('reading validation returns the requested clear messages', () => {
  assert.equal(validateReading({ ...validReading, value: '' }, { today: '2026-10-15' }), 'Please enter a glucose value.')
  assert.equal(validateReading({ ...validReading, value: 39 }, { today: '2026-10-15' }), 'Value must be between 40 and 600 mg/dl.')
  assert.equal(validateReading({ ...validReading, value: 100.5 }, { today: '2026-10-15' }), 'Value must be between 40 and 600 mg/dl.')
  assert.equal(validateReading({ ...validReading, date: '2026-10-16' }, { today: '2026-10-15' }), 'Date cannot be in the future.')
  assert.equal(validateReading(validReading, { today: '2026-10-15' }), null)
})

test('report summaries include max, min, rounded mean, and count', () => {
  assert.deepEqual(summarize([91, 100, 108]), { highest: 108, lowest: 91, average: 99.7, count: 3 })
  assert.deepEqual(summarize([]), { highest: null, lowest: null, average: null, count: 0 })
})
