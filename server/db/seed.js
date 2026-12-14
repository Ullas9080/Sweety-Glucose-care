import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { pool } from '../src/database.js'
import { SLOTS } from '../src/validation.js'

const demoEmail = 'demo@sweety.local'
const demoPassword = 'SweetyDemo2026!'
const dates = []
for (let offset = 0; offset >= -6; offset--) {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  dates.push(new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.APP_TIME_ZONE || 'Asia/Kolkata',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(date))
}

try {
  const hash = await bcrypt.hash(demoPassword, 12)
  const userResult = await pool.query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ('Sweety Demo', $1, $2)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [demoEmail, hash],
  )
  const userId = userResult.rows[0].id
  const sampleValues = [[105, 126, 118, 112], [99, 132, 121, 109], [102, 120, 115, 107], [96, 127, 119, 111], [108, 135, 123, 114], [101, 124, 117, 110], [98, 129, 120, 108]]
  for (let index = 0; index < dates.length; index++) {
    for (let slotIndex = 0; slotIndex < 4; slotIndex++) {
      await pool.query(
        `INSERT INTO readings (user_id, date, slot, value)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, date, slot) DO NOTHING`,
        [userId, dates[index], SLOTS[slotIndex], sampleValues[index][slotIndex]],
      )
    }
  }
  console.log(`Demo account ready: ${demoEmail} / ${demoPassword}`)
} finally {
  await pool.end()
}
