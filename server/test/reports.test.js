import test from 'node:test'
import assert from 'node:assert/strict'
import { getReportData } from '../src/readings.js'

test('report ranges include the selected day, month-to-date, and full previous month', async () => {
  const queries = []
  const db = { query: async (sql, params) => {
    queries.push({ sql, params })
    return { rows: [] }
  } }
  const report = await getReportData('user-id', '2026-10-15', db)
  assert.deepEqual(report.daily, { highest: null, lowest: null, average: null, count: 0, readings: [] })
  assert.equal(report.monthToDate.count, 0)
  assert.equal(report.previousMonth.start, '2026-09-01')
  assert.equal(report.previousMonth.end, '2026-09-30')
  assert.equal(report.previousMonth.label, 'September 2026')
  assert.deepEqual(queries[1].params, ['user-id', '2026-10-01', '2026-10-15'])
  assert.deepEqual(queries[2].params, ['user-id', '2026-09-01', '2026-10-01'])
})

test('report rejects malformed selected dates', async () => {
  await assert.rejects(getReportData('user-id', 'not-a-date', { query: async () => ({ rows: [] }) }), {
    message: 'Please provide a valid date as YYYY-MM-DD.',
  })
})
