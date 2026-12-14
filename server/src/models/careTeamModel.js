import { pool } from '../database.js'

export async function listDoctorsForPatient(patientId) {
  const result = await pool.query(
    `SELECT u.id, u.name, u.email, a.created_at
     FROM patient_doctor_assignments a JOIN users u ON u.id = a.doctor_id
     WHERE a.patient_id = $1 AND u.role = 'doctor' ORDER BY u.name`, [patientId],
  )
  return result.rows
}

export async function connectDoctor(patientId, email) {
  const doctor = await pool.query("SELECT id FROM users WHERE email = $1 AND role = 'doctor'", [email])
  if (!doctor.rowCount) return null
  const result = await pool.query(
    `INSERT INTO patient_doctor_assignments (patient_id, doctor_id)
     VALUES ($1, $2) ON CONFLICT (patient_id, doctor_id) DO NOTHING RETURNING patient_id`,
    [patientId, doctor.rows[0].id],
  )
  return result.rowCount > 0
}

export async function removeDoctor(patientId, doctorId) {
  const result = await pool.query('DELETE FROM patient_doctor_assignments WHERE patient_id = $1 AND doctor_id = $2', [patientId, doctorId])
  return result.rowCount > 0
}

export async function listPatientsForDoctor(doctorId) {
  const result = await pool.query(
    `SELECT u.id, u.name, u.email, a.created_at
     FROM patient_doctor_assignments a JOIN users u ON u.id = a.patient_id
     WHERE a.doctor_id = $1 AND u.role = 'patient' ORDER BY u.name`, [doctorId],
  )
  return result.rows
}

export async function doctorCanViewPatient(doctorId, patientId) {
  const result = await pool.query(
    `SELECT 1 FROM patient_doctor_assignments a
     JOIN users p ON p.id = a.patient_id AND p.role = 'patient'
     WHERE a.doctor_id = $1 AND a.patient_id = $2`, [doctorId, patientId],
  )
  return result.rowCount > 0
}
