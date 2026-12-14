export const SLOTS = Object.freeze([
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
])

export function todayInAppTimezone(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.APP_TIME_ZONE || 'Asia/Kolkata',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now)
}

export function validateReading(input, { today = todayInAppTimezone() } = {}) {
  if (input.value === undefined || input.value === null || input.value === '') {
    return 'Please enter a glucose value.'
  }
  const value = Number(input.value)
  if (!Number.isInteger(value) || value < 40 || value > 600) {
    return 'Value must be between 40 and 600 mg/dl.'
  }
  if (!input.date || !/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(Date.parse(`${input.date}T00:00:00Z`)) || new Date(`${input.date}T00:00:00Z`).toISOString().slice(0, 10) !== input.date) {
    return 'Please enter a valid date.'
  }
  if (input.date > today) return 'Date cannot be in the future.'
  if (!SLOTS.includes(input.slot)) return 'Please choose a valid time slot.'
  return null
}

export function summarize(values) {
  const numbers = values.map(Number).filter(Number.isFinite)
  if (numbers.length === 0) return { highest: null, lowest: null, average: null, count: 0 }
  const sum = numbers.reduce((total, value) => total + value, 0)
  return {
    highest: Math.max(...numbers),
    lowest: Math.min(...numbers),
    average: Math.round((sum / numbers.length) * 10) / 10,
    count: numbers.length,
  }
}
