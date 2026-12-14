import { useEffect, useMemo, useState } from 'react'
import { Activity, ArrowDownRight, ArrowUpRight, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Droplet, Heart, Link2, LogOut, Menu, Moon, Plus, RefreshCw, Sun, Trash2, TrendingUp, Users, UserPlus, X } from 'lucide-react'
import { dateKey, request } from './api.js'

const slots = ['Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner']
const today = dateKey(new Date())
const emptyForm = { date: today, slot: slots[0], value: '' }
const displayDate = (value, options = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(`${value}T12:00:00`).toLocaleDateString('en-IN', options)
const initials = (name = 'S') => name.trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()

function App() {
  const [session, setSession] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('sweety-session'))
      if (!saved?.user) return null
      const safeSession = { user: saved.user }
      if (saved.token) localStorage.setItem('sweety-session', JSON.stringify(safeSession))
      return safeSession
    } catch { return null }
  })
  const [authMode, setAuthMode] = useState('login')
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', role: 'patient' })
  const [authError, setAuthError] = useState('')
  const [selectedDate, setSelectedDate] = useState(today)
  const [readings, setReadings] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [activePage, setActivePage] = useState('overview')
  const [doctorPatients, setDoctorPatients] = useState([])
  const [assignedDoctors, setAssignedDoctors] = useState([])
  const [selectedPatientId, setSelectedPatientId] = useState('')
  const [historyReadings, setHistoryReadings] = useState([])
  const [historyPagination, setHistoryPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 })
  const [historyPage, setHistoryPage] = useState(1)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [doctorEmail, setDoctorEmail] = useState('')
  const [careError, setCareError] = useState('')
  const [careSuccess, setCareSuccess] = useState('')
  const [isDoctor, setIsDoctor] = useState(() => session?.user?.role === 'doctor')

  const loadDashboard = async () => {
    if (!session?.user) return
    const patientPath = isDoctor ? (selectedPatientId ? `/doctor/patients/${selectedPatientId}` : null) : ''
    if (isDoctor && !patientPath) {
      setReadings([]); setStats(null); setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [readingData, reportData] = await Promise.all([
        request(`${patientPath}/readings?date=${selectedDate}` || `/readings?date=${selectedDate}`),
        request(`${patientPath}/reports?date=${selectedDate}` || `/reports?date=${selectedDate}`),
      ])
      setReadings(readingData.readings || [])
      setStats(reportData)
    } catch (e) {
      if (e.message.includes('token') || e.message.includes('authorized') || e.message.includes('Account not found') || e.message.includes('log in')) logout()
      else setError(e.message)
    } finally { setLoading(false) }
  }

  useEffect(() => { loadDashboard() }, [session?.user?.id, selectedDate, selectedPatientId, isDoctor])
  useEffect(() => {
    if (activePage !== 'readings' || !session?.user || (isDoctor && !selectedPatientId)) return
    loadHistory()
  }, [session?.user?.id, activePage, isDoctor, selectedPatientId, historyPage])
  useEffect(() => {
    if (!session?.user) return
    const path = session.user?.role === 'doctor' ? '/doctor/patients' : '/assignments'
    request(path).then((result) => {
      if (session.user?.role === 'doctor') {
        setIsDoctor(true)
        setDoctorPatients(result.patients || [])
        setSelectedPatientId((current) => current || result.patients?.[0]?.id || '')
      } else {
        setIsDoctor(false)
        setAssignedDoctors(result.doctors || [])
      }
    }).catch((e) => setCareError(e.message))
  }, [session?.user?.id])
  useEffect(() => { if (success) { const timer = setTimeout(() => setSuccess(''), 2800); return () => clearTimeout(timer) } }, [success])

  const daily = stats?.daily
  const dayReadings = useMemo(() => [...readings].sort((a, b) => slots.indexOf(a.slot) - slots.indexOf(b.slot)), [readings])
  const todayTaken = readings.length
  const average = daily?.average ?? null
  const compareValue = stats?.comparison?.average

  async function logout() {
    await request('/auth/logout', { method: 'POST' }).catch(() => {})
    localStorage.removeItem('sweety-session')
    setSession(null)
    setReadings([])
    setStats(null)
    setAuthMode('login')
    setAuthForm({ name: '', email: '', password: '', role: 'patient' })
    setActivePage('overview')
  }

  async function submitAuth(event) {
    event.preventDefault(); setAuthError(''); setAuthBusy(true)
    try {
      const result = await request(`/auth/${authMode}`, { method: 'POST', body: JSON.stringify(authForm) })
      const nextSession = { user: result.user }
      localStorage.setItem('sweety-session', JSON.stringify(nextSession)); setSession(nextSession); setIsDoctor(result.user.role === 'doctor'); setActivePage('overview')
    } catch (e) { setAuthError(e.message) } finally { setAuthBusy(false) }
  }

  function openForm(reading = null) {
    setError(''); setSuccess('')
    setEditingId(reading?.id || null)
    setForm(reading ? { date: String(reading.date).slice(0, 10), slot: reading.slot, value: String(reading.value) } : { ...emptyForm, date: selectedDate })
  }

  async function saveReading(event) {
    event.preventDefault(); setError('')
    if (form.value === '') return setError('Please enter a glucose value.')
    if (!/^\d+$/.test(form.value) || Number(form.value) < 40 || Number(form.value) > 600) return setError('Value must be between 40 and 600 mg/dl.')
    if (form.date > today) return setError('Date cannot be in the future.')
    setSaving(true)
    try {
      await request(editingId ? `/readings/${editingId}` : '/readings', {
        method: editingId ? 'PATCH' : 'POST',
        body: JSON.stringify({ date: form.date, slot: form.slot, value: Number(form.value) }),
      })
      setSelectedDate(form.date); await loadDashboard(); if (activePage === 'readings') { setHistoryPage(1); await loadHistory(1) } setSuccess(editingId ? 'Reading updated successfully.' : 'Reading saved. Well done for checking in!'); setEditingId(null); setForm(null)
    } catch (e) { setError(e.message) } finally { setSaving(false) }
  }

  async function removeReading(id) {
    if (!window.confirm('Delete this glucose reading?')) return
    try { await request(`/readings/${id}`, { method: 'DELETE' }); await loadDashboard(); if (activePage === 'readings') { const nextPage = Math.min(historyPage, Math.max(1, Math.ceil((historyPagination.total - 1) / historyPagination.limit))); setHistoryPage(nextPage); await loadHistory(nextPage) } setSuccess('Reading deleted.') }
    catch (e) { setError(e.message) }
  }

  async function loadHistory(page = historyPage) {
    const ownerPath = isDoctor ? `/doctor/patients/${selectedPatientId}/readings` : '/readings'
    setHistoryLoading(true)
    try {
      const result = await request(`${ownerPath}?page=${page}&limit=10`)
      setHistoryReadings(result.readings || [])
      setHistoryPagination(result.pagination || { page, limit: 10, total: result.readings?.length || 0, totalPages: 1 })
    } catch (e) { setError(e.message) }
    finally { setHistoryLoading(false) }
  }

  async function loadCareTeam() {
    const result = await request('/assignments')
    setAssignedDoctors(result.doctors || [])
  }

  async function refreshDoctorPatients() {
    try {
      const result = await request('/doctor/patients')
      const patients = result.patients || []
      setDoctorPatients(patients)
      setSelectedPatientId((current) => patients.some((patient) => patient.id === current) ? current : patients[0]?.id || '')
      setCareError('')
    } catch (e) { setCareError(e.message) }
  }

  async function assignDoctor(event) {
    event.preventDefault(); setCareError(''); setCareSuccess('')
    try {
      const result = await request('/assignments', { method: 'POST', body: JSON.stringify({ doctorEmail }) })
      setCareSuccess(result.message); setDoctorEmail(''); await loadCareTeam()
    } catch (e) { setCareError(e.message) }
  }

  async function removeDoctor(doctorId) {
    setCareError(''); setCareSuccess('')
    try {
      await request(`/assignments/${doctorId}`, { method: 'DELETE' })
      setAssignedDoctors((current) => current.filter((doctor) => doctor.id !== doctorId))
      setCareSuccess('Doctor removed from your care team.')
    } catch (e) { setCareError(e.message) }
  }

  function shiftDate(amount) {
    const date = new Date(`${selectedDate}T12:00:00`); date.setDate(date.getDate() + amount)
    const key = dateKey(date); if (key <= today) setSelectedDate(key)
  }

  if (!session?.user) return <AuthScreen mode={authMode} setMode={(mode) => { setAuthMode(mode); setAuthError('') }} form={authForm} setForm={setAuthForm} onSubmit={submitAuth} error={authError} busy={authBusy} />

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
        <div className="brand"><div className="brand-mark"><Droplet size={22} fill="currentColor" /></div><span>sweety</span><span className="brand-dot">.</span></div>
        <div className="nav-label">MENU</div>
        <nav className="main-nav">
          <button className={`nav-item ${activePage === 'overview' ? 'selected' : ''}`} onClick={() => { setActivePage('overview'); setMobileNav(false) }}><span className="nav-icon"><Activity size={18} /></span>Overview</button>
          {isDoctor
            ? <button className={`nav-item ${activePage === 'patients' ? 'selected' : ''}`} onClick={() => { setActivePage('patients'); setMobileNav(false) }}><span className="nav-icon"><Users size={18} /></span>My patients <span className="nav-count">{doctorPatients.length}</span></button>
            : <button className={`nav-item ${activePage === 'readings' ? 'selected' : ''}`} onClick={() => { setActivePage('readings'); setMobileNav(false) }}><span className="nav-icon"><Droplet size={18} /></span>My readings <span className="nav-count">{readings.length}</span></button>}
          {isDoctor && <button className={`nav-item ${activePage === 'readings' ? 'selected' : ''}`} onClick={() => { setActivePage('readings'); setMobileNav(false); setHistoryPage(1) }}><span className="nav-icon"><Droplet size={18} /></span>Patient readings</button>}
          <button className={`nav-item ${activePage === 'reports' ? 'selected' : ''}`} onClick={() => { setActivePage('reports'); setMobileNav(false) }}><span className="nav-icon"><TrendingUp size={18} /></span>Reports</button>
          {!isDoctor && <button className={`nav-item ${activePage === 'care' ? 'selected' : ''}`} onClick={() => { setActivePage('care'); setMobileNav(false) }}><span className="nav-icon"><Users size={18} /></span>Care team <span className="nav-count">{assignedDoctors.length}</span></button>}
        </nav>
        <div className="sidebar-divider" />
        <div className="nav-label">YOUR SPACE</div>
        <div className="health-card"><div className="health-card-icon"><Heart size={16} /></div><div><strong>One day at a time</strong><p>Every little step matters.</p></div></div>
        <div className="sidebar-bottom"><div className="tip-card"><span className="tip-icon"><Sun size={18} /></span><div><strong>A gentle reminder</strong><p>Small, consistent steps add up to a healthier you.</p></div></div><div className="sidebar-footer"><span>Made with <Heart size={13} fill="currentColor" /> for your health</span><span className="version">v1.0</span></div></div>
      </aside>

      <main className="main-area">
        <header className="topbar"><button className="mobile-menu" onClick={() => setMobileNav(!mobileNav)} aria-label="Open menu"><Menu size={21} /></button><div className="breadcrumb">My workspace <ChevronRight size={14} /><strong>{activePage === 'overview' ? 'Overview' : activePage === 'readings' ? (isDoctor ? 'Patient readings' : 'My readings') : activePage === 'patients' ? 'My patients' : activePage === 'care' ? 'Care team' : 'Reports'}</strong></div><div className="topbar-right">{isDoctor && <label className="patient-picker"><Users size={15} /><select aria-label="Select patient" value={selectedPatientId} onChange={(event) => { setSelectedPatientId(event.target.value); setHistoryPage(1) }}><option value="">Select a patient</option>{doctorPatients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}</select></label>}<span className="today-tag"><span />{isDoctor ? 'Assigned patients only' : 'Your private health space'}</span><button className="user-menu" onClick={logout} title="Log out"><span className="avatar">{initials(session.user?.name)}</span><span className="user-name">{session.user?.name || 'My account'}</span><LogOut size={15} /></button></div></header>

        <div className="page-content">
          <div className="welcome-row"><div><div className="eyebrow">{isDoctor ? <Users size={14} /> : <Activity size={14} />}{isDoctor ? ' ASSIGNED PATIENT CARE' : ' YOUR HEALTH, AT YOUR PACE'}</div><h1>{isDoctor ? (activePage === 'patients' ? 'My patients' : activePage === 'readings' ? `Readings for ${doctorPatients.find((patient) => patient.id === selectedPatientId)?.name || 'your patient'}` : activePage === 'reports' ? `Reports for ${doctorPatients.find((patient) => patient.id === selectedPatientId)?.name || 'your patient'}` : selectedPatientId ? `Overview for ${doctorPatients.find((patient) => patient.id === selectedPatientId)?.name || 'your patient'}` : 'Patient overview') : activePage === 'overview' ? <>Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, {session.user?.name?.split(' ')[0] || 'there'}</> : activePage === 'readings' ? 'My readings' : activePage === 'care' ? 'Your care team' : 'Your reports'}</h1><p className="page-subtitle">{isDoctor ? activePage === 'patients' ? 'Review the patients who have connected with you.' : 'Review readings and reports for the selected patient.' : activePage === 'care' ? 'Choose which doctor can view your readings and reports.' : activePage === 'overview' ? 'A little check-in goes a long way. Here’s your health at a glance.' : 'A clearer picture of your glucose, one day at a time.'}</p></div>{!isDoctor && <button className="primary-button top-add" onClick={() => openForm()}><Plus size={17} /> Add a reading</button>}</div>

          <div className="date-strip"><button className="date-arrow" onClick={() => shiftDate(-1)} aria-label="Previous day"><ChevronLeft size={19} /></button><CalendarDays size={17} className="date-icon" /><span className="date-selected">{selectedDate === today ? 'Today' : displayDate(selectedDate, { weekday: 'short', day: 'numeric', month: 'long' })}</span><span className="date-divider" /><span className="date-long">{displayDate(selectedDate, { day: 'numeric', month: 'long', year: 'numeric' })}</span><button className="date-arrow" onClick={() => shiftDate(1)} disabled={selectedDate >= today} aria-label="Next day"><ChevronRight size={19} /></button><button className="date-jump" onClick={() => setSelectedDate(today)}>Go to today</button></div>

          {error && <div className="toast error-toast" role="alert"><CircleHelp size={17} />{error}<button onClick={() => setError('')} aria-label="Dismiss"><X size={16} /></button></div>}
          {success && <div className="toast success-toast" role="status"><Check size={17} />{success}</div>}

          {activePage === 'care' && !isDoctor ? <CareTeamPanel doctors={assignedDoctors} email={doctorEmail} setEmail={setDoctorEmail} onSubmit={assignDoctor} onRemove={removeDoctor} error={careError} success={careSuccess} /> : isDoctor && activePage === 'patients' ? <DoctorPatientsPanel patients={doctorPatients} onRefresh={refreshDoctorPatients} onSelect={(patientId) => { setSelectedPatientId(patientId); setActivePage('overview') }} /> : isDoctor && !selectedPatientId ? <section className="panel access-empty"><Users size={24} /><h2>No patients connected yet</h2><p>Ask a patient to add your doctor account email from their Care team page.</p></section> : <>
          {activePage === 'readings'
            ? <ReadingHistoryPanel readings={historyReadings} pagination={historyPagination} page={historyPage} loading={historyLoading} isDoctor={isDoctor} onPageChange={setHistoryPage} onEdit={openForm} onDelete={removeReading} onAdd={() => openForm()} />
            : activePage === 'reports'
              ? <ReportsPanel stats={stats} selectedDate={selectedDate} isDoctor={isDoctor} onEdit={openForm} onDelete={removeReading} />
              : <OverviewPanel daily={daily} average={average} compareValue={compareValue} todayTaken={todayTaken} readings={dayReadings} loading={loading} stats={stats} selectedDate={selectedDate} isDoctor={isDoctor} setActivePage={setActivePage} openForm={openForm} removeReading={removeReading} />}</>}
        </div>
      </main>

      {mobileNav && <button className="nav-scrim" onClick={() => setMobileNav(false)} aria-label="Close menu" />}
      {form && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setForm(null); setEditingId(null); setError('') } }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="form-title"><div className="modal-heading"><div className="modal-title-icon"><Droplet size={20} /></div><div><span className="panel-kicker">A MOMENT FOR YOURSELF</span><h2 id="form-title">{editingId ? 'Edit your reading' : 'Log a reading'}</h2></div><button className="close-button" onClick={() => { setForm(null); setEditingId(null); setError('') }} aria-label="Close"><X size={20} /></button></div><p className="modal-subtitle">A quick check-in is a lovely way to care for yourself.</p><form onSubmit={saveReading} className="reading-form"><label>Date<input aria-label="Date" type="date" max={today} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label><label>Time of day<select aria-label="Time of day" value={form.slot} onChange={(e) => setForm({ ...form, slot: e.target.value })}>{slots.map((slot) => <option key={slot}>{slot}</option>)}</select></label><label>Glucose level <span className="label-hint">in mg/dl</span><div className="value-input"><input aria-label="Glucose value" inputMode="numeric" type="number" min="40" max="600" step="1" placeholder="e.g. 110" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} autoFocus /><span>mg/dl</span></div></label>{error && <p className="form-error" role="alert">{error}</p>}<button type="submit" className="primary-button submit-button" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Save my reading'}<ChevronRight size={17} /></button></form><div className="modal-reassurance"><Heart size={14} /> There’s no judgment here. Just one small step.</div></section></div>}
    </div>
  )
}

function AuthScreen({ mode, setMode, form, setForm, onSubmit, error, busy }) {
  const isRegister = mode === 'register'
  return <div className="auth-page"><div className="auth-left"><div className="auth-brand brand"><div className="brand-mark"><Droplet size={22} fill="currentColor" /></div><span>sweety</span><span className="brand-dot">.</span></div><div className="auth-art"><div className="art-sun" /><div className="art-orbit art-orbit-a" /><div className="art-orbit art-orbit-b" /><div className="art-heart"><Heart size={43} fill="currentColor" /></div><div className="art-caption"><span>YOUR HEALTH, YOUR WAY</span><p>Small steps.<br /><em>Brighter days.</em></p><span className="caption-line" /></div><div className="art-note"><Activity size={15} /><span>A little care goes a long way</span></div></div><div className="auth-left-footer"><Heart size={13} fill="currentColor" /> Made with care, for every kind of day</div></div><main className="auth-right"><div className="auth-form-wrap"><div className="auth-eyebrow"><span /> YOUR PERSONAL GLUCOSE COMPANION</div><h1>{isRegister ? 'A softer way to stay in tune.' : 'Welcome to your space.'}</h1><p className="auth-intro">{isRegister ? 'Create your account and start building a little more awareness, one reading at a time.' : 'Your little corner for checking in, noticing patterns, and taking care.'}</p><form className="auth-form" onSubmit={onSubmit}>{isRegister && <label>Your name<input required autoComplete="name" placeholder="What should we call you?" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /> </label>}{isRegister && <label>Account type<select value={form.role || 'patient'} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="patient">Patient</option><option value="doctor">Doctor</option></select></label>}<label>Email address<input required autoComplete="email" type="email" placeholder="you@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><label>Password<input required autoComplete={isRegister ? 'new-password' : 'current-password'} type="password" minLength={8} placeholder="At least 8 characters" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>{error && <p className="auth-error" role="alert">{error}</p>}<button className="primary-button auth-submit" disabled={busy}>{busy ? 'One moment…' : isRegister ? 'Create my account' : 'Let me in'}<ChevronRight size={17} /></button></form><div className="auth-switch">{isRegister ? 'Already have an account?' : 'New to Sweety?'} <button onClick={() => setMode(isRegister ? 'login' : 'register')}>{isRegister ? 'Log in' : 'Create your account'}</button></div><div className="auth-note"><span><LockIcon /></span><p>Your readings are private. Only you can see them.</p></div></div><div className="auth-bottom"><span>© 2026 Sweety Health</span><span>Made for the little steps <Heart size={12} fill="currentColor" /></span></div></main></div>
}

function CareTeamPanel({ doctors, email, setEmail, onSubmit, onRemove, error, success }) {
  return <section className="panel care-team-panel">
    <div className="care-team-heading"><div className="care-team-icon"><Users size={20} /></div><div><h2>Doctors with access</h2><p>Only doctors you connect here can view your readings and reports.</p></div></div>
    <form className="care-team-form" onSubmit={onSubmit}><label htmlFor="doctor-email">Doctor account email</label><div className="care-team-input"><input id="doctor-email" type="email" required placeholder="doctor@example.com" value={email} onChange={(event) => setEmail(event.target.value)} /><button className="primary-button" type="submit"><UserPlus size={16} /> Connect doctor</button></div></form>
    {error && <p className="care-team-message form-error" role="alert">{error}</p>}{success && <p className="care-team-message care-team-success" role="status"><Check size={15} />{success}</p>}
    <div className="care-team-list">{doctors.length ? doctors.map((doctor) => <article className="care-doctor-row" key={doctor.id}><div className="care-doctor-icon"><Users size={17} /></div><div className="care-doctor-info"><strong>{doctor.name}</strong><span>{doctor.email}</span></div><button className="secondary-button" onClick={() => onRemove(doctor.id)} type="button"><Link2 size={14} /> Remove access</button></article>) : <div className="care-team-empty"><Users size={20} /><p>No doctors have access yet.</p></div>}</div>
  </section>
}

function OverviewPanel({ daily, average, compareValue, todayTaken, readings, loading, stats, selectedDate, isDoctor, setActivePage, openForm, removeReading }) {
  return <>
    <section className="stats-grid" aria-label="Daily glucose summary">
      <StatCard icon={<TrendingUp size={18} />} iconTone="lavender" label="Daily average" value={average != null ? `${average}` : '—'} unit={average != null ? 'mg/dl' : ''} note={compareValue != null && average != null ? `${average <= compareValue ? '↓' : '↑'} ${Math.abs(average - compareValue).toFixed(1)} from last month` : 'Based on today’s readings'} trend={compareValue != null && average != null ? (average <= compareValue ? 'down' : 'up') : ''} />
      <StatCard icon={<ArrowUpRight size={18} />} iconTone="peach" label="Highest reading" value={daily?.highest ?? '—'} unit={daily?.highest ? 'mg/dl' : ''} note={daily?.highest ? 'Your peak today' : 'No readings just yet'} />
      <StatCard icon={<ArrowDownRight size={18} />} iconTone="mint" label="Lowest reading" value={daily?.lowest ?? '—'} unit={daily?.lowest ? 'mg/dl' : ''} note={daily?.lowest ? 'Your low today' : 'No readings just yet'} />
      <StatCard icon={<Droplet size={18} />} iconTone="blue" label="Today’s checks" value={`${todayTaken}`} unit={`/ 4`} note={todayTaken === 4 ? 'All checks done today!' : `${4 - todayTaken} ${4 - todayTaken === 1 ? 'check' : 'checks'} left today`} />
    </section>
    <div className="content-grid">
      <section className="panel readings-panel"><div className="panel-header"><div><div className="panel-kicker">YOUR DAY, IN A SNAPSHOT</div><h2>Today’s readings <span className="count-pill">{todayTaken}</span></h2></div><button className="text-button" onClick={() => setActivePage('readings')}>View all <ChevronRight size={15} /></button></div>
        {loading ? <div className="empty-state"><div className="loading-dots"><i /><i /><i /></div><p>Loading readings…</p></div> : readings.length ? <div className="reading-list">{readings.map((reading, index) => <ReadingRow key={reading.id} reading={reading} index={index} readOnly={isDoctor} onEdit={() => openForm(reading)} onDelete={() => removeReading(reading.id)} />)}</div> : <div className="empty-state"><div className="empty-illustration"><div className="empty-drop"><Droplet size={24} /></div><span className="empty-orbit orbit-one" /><span className="empty-orbit orbit-two" /></div><h3>No readings for this date</h3><p>{isDoctor ? 'This patient has no readings for the selected date.' : <>No readings for this day yet.<br />Every check-in is a step toward understanding.</>}</p>{!isDoctor && <button className="secondary-button" onClick={() => openForm()}><Plus size={16} /> Add your first reading</button>}</div>}
      </section>
      <section className="panel weekly-panel"><div className="panel-header"><div><div className="panel-kicker">MONTHLY SUMMARY</div><h2>Month at a glance</h2></div><div className="month-pill"><CalendarDays size={14} />{displayDate(selectedDate, { month: 'short', year: 'numeric' })}</div></div><div className="month-summary"><div><span className="month-summary-label">Month-to-date average</span><div className="month-average">{stats?.monthToDate?.average ?? '—'} <small>mg/dl</small></div></div><div className="month-count"><div className="month-count-icon"><Droplet size={17} /></div><span><strong>{stats?.monthToDate?.count ?? 0}</strong><small>readings</small></span></div></div><MiniChart values={stats?.trend || []} selectedDate={selectedDate} /><div className="chart-legend"><span><i className="legend-dot" />Daily average</span><span className="goal-label"><span className="goal-line" />Target guide</span></div><div className="monthly-note"><Activity size={15} /><span>Daily averages for the selected month</span></div></section>
    </div>
    <footer className="page-footer"><span>{isDoctor ? 'Reports are shared by the patient.' : <>Take a breath. You’re doing better than you think <Heart size={13} fill="currentColor" /></>}</span><span>{isDoctor ? 'Only assigned patients are visible' : 'Your data is private & secure'}</span></footer>
  </>
}

function ReportsPanel({ stats, selectedDate, isDoctor, onEdit, onDelete }) {
  const dailyReadings = stats?.daily?.readings || []
  return <>
    <section className="panel report-panel"><div className="panel-header report-head"><div><div className="panel-kicker">{isDoctor ? 'PATIENT REPORTS' : 'YOUR HEALTH STORY, OVER TIME'}</div><h2>Reports & insights</h2></div><span className="report-private"><span />{isDoctor ? 'Shared by patient' : 'Just for you'}</span></div><div className="report-cards">
      <ReportCard title="Daily report" subtitle={displayDate(selectedDate, { day: 'numeric', month: 'short', year: 'numeric' })} data={stats?.daily} icon={<Sun size={17} />} tone="daily" emptyMessage="No readings for this day yet." />
      <ReportCard title="Month to date" subtitle={`${displayDate(`${selectedDate.slice(0, 7)}-01`, { day: 'numeric', month: 'short' })} – ${displayDate(selectedDate, { day: 'numeric', month: 'short', year: 'numeric' })}`} data={stats?.monthToDate} icon={<CalendarDays size={17} />} tone="mtd" emptyMessage="Your month’s summary will appear here." />
      <ReportCard title="Last month" subtitle={stats?.previousMonth ? `${displayDate(stats.previousMonth.start, { day: 'numeric', month: 'short' })} – ${displayDate(stats.previousMonth.end, { day: 'numeric', month: 'short', year: 'numeric' })}` : 'Previous month'} data={stats?.previousMonth} icon={<Moon size={17} />} tone="prev" emptyMessage="Your previous month’s summary will appear here." />
    </div></section>
    <section className="panel daily-report-readings"><div className="panel-header"><div><div className="panel-kicker">DAILY DETAIL</div><h2>Readings for {displayDate(selectedDate, { day: 'numeric', month: 'short', year: 'numeric' })}</h2></div><span className="count-pill">{dailyReadings.length} readings</span></div>
      {dailyReadings.length ? <div className="reading-list">{dailyReadings.map((reading, index) => <ReadingRow key={reading.id} reading={reading} index={index} readOnly={isDoctor} onEdit={() => onEdit(reading)} onDelete={() => onDelete(reading.id)} />)}</div> : <div className="report-empty daily-report-empty">No readings for this date yet.</div>}
    </section>
    <footer className="page-footer"><span>{isDoctor ? 'Reports are shared by the patient.' : 'Your readings are private.'}</span><span>{isDoctor ? 'Only assigned patients are visible' : 'Daily, month-to-date, and previous-month summaries'}</span></footer>
  </>
}

function ReadingHistoryPanel({ readings, pagination, page, loading, isDoctor, onPageChange, onEdit, onDelete, onAdd }) {
  return <section className="panel history-panel">
    <div className="panel-header"><div><div className="panel-kicker">{isDoctor ? 'SELECTED PATIENT' : 'YOUR RECORDS'}</div><h2>{isDoctor ? 'Patient reading history' : 'All readings'}</h2></div><span className="count-pill">{pagination.total} total</span></div>
    {loading ? <div className="history-empty">Loading reading history…</div> : readings.length ? <div className="history-list">{readings.map((reading) => <article className="history-row" key={reading.id}><div className="history-date"><CalendarDays size={15} /><span>{displayDate(reading.date, { day: 'numeric', month: 'short', year: 'numeric' })}</span></div><div className="history-slot"><Droplet size={15} /><span>{reading.slot}</span></div><div className="history-value"><strong>{reading.value}</strong><span>mg/dl</span></div><div className="history-time"><Clock3 size={13} />{reading.time}</div>{!isDoctor && <div className="row-actions"><button onClick={() => onEdit(reading)} title="Edit reading"><span className="sr-only">Edit</span><ChevronDown size={14} className="edit-glyph" /></button><button onClick={() => onDelete(reading.id)} title="Delete reading"><span className="sr-only">Delete</span><Trash2 size={14} /></button></div>}</article>)}</div> : <div className="history-empty"><Droplet size={22} /><h3>No readings yet</h3><p>{isDoctor ? 'This patient has not recorded any readings.' : 'Add a reading to start your history.'}</p>{!isDoctor && <button className="secondary-button" onClick={onAdd}><Plus size={15} /> Add a reading</button>}</div>}
    <div className="history-pagination"><span>Page {pagination.totalPages ? page : 0} of {pagination.totalPages}</span><div><button className="secondary-button" disabled={page <= 1 || loading} onClick={() => onPageChange(page - 1)}><ChevronLeft size={14} />Previous</button><button className="secondary-button" disabled={page >= pagination.totalPages || loading} onClick={() => onPageChange(page + 1)}>Next<ChevronRight size={14} /></button></div></div>
  </section>
}

function DoctorPatientsPanel({ patients, onSelect, onRefresh }) {
  return <section className="panel doctor-patients-panel">
    <div className="doctor-patients-heading"><div><span className="panel-kicker">YOUR ASSIGNED PATIENTS</span><h2>My patients</h2><p>Only patients who connected their account appear here.</p></div><div className="doctor-patients-actions"><span className="count-pill">{patients.length} {patients.length === 1 ? 'patient' : 'patients'}</span><button className="refresh-patients-button" onClick={onRefresh}><RefreshCw size={14} /> Refresh</button></div></div>
    {patients.length ? <div className="doctor-patient-grid">{patients.map((patient) => <article className="doctor-patient-card" key={patient.id}><div className="doctor-patient-avatar">{initials(patient.name)}</div><div className="doctor-patient-details"><h3>{patient.name}</h3><p>{patient.email}</p><span><span className="patient-status-dot" /> Connected patient</span></div><button className="patient-report-button" onClick={() => onSelect(patient.id)}>View reports <ChevronRight size={15} /></button></article>)}</div> : <div className="care-team-empty"><Users size={22} /><p>No patients have connected with you yet.</p></div>}
  </section>
}

function LockIcon() { return <svg width="14" height="15" viewBox="0 0 14 15" fill="none"><rect x="2" y="6" width="10" height="8" rx="2" stroke="currentColor" strokeWidth="1.3"/><path d="M4.5 6V4.2a2.5 2.5 0 0 1 5 0V6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/></svg> }

function StatCard({ icon, iconTone, label, value, unit, note, trend }) { return <article className="stat-card"><div className="stat-top"><div className={`stat-icon ${iconTone}`}>{icon}</div><span className="stat-label">{label}</span><button className="stat-help" title={label}><CircleHelp size={15} /></button></div><div className="stat-value">{value} <small>{unit}</small></div><div className={`stat-note ${trend === 'down' ? 'trend-down' : trend === 'up' ? 'trend-up' : ''}`}>{trend && <span>{trend === 'down' ? '↓' : '↑'}</span>}{note}</div></article> }

function ReadingRow({ reading, index, onEdit, onDelete, readOnly = false }) { const colors = ['lavender', 'peach', 'mint', 'blue']; return <article className="reading-row"><div className={`slot-icon ${colors[index % 4]}`}><Droplet size={17} /></div><div className="reading-info"><strong>{reading.slot}</strong><span><Clock3 size={12} />{reading.time || 'Recorded today'}</span></div><div className="reading-result"><strong>{reading.value}</strong><span>mg/dl</span></div><span className="reading-status"><span />Logged</span>{!readOnly && <div className="row-actions"><button onClick={onEdit} title="Edit reading"><span className="sr-only">Edit</span><ChevronDown size={14} className="edit-glyph" /></button><button onClick={onDelete} title="Delete reading"><span className="sr-only">Delete</span><Trash2 size={14} /></button></div>}</article> }

function MiniChart({ values, selectedDate }) {
  const daysInMonth = new Date(Number(selectedDate.slice(0, 4)), Number(selectedDate.slice(5, 7)), 0).getDate()
  const first = new Date(`${selectedDate.slice(0, 7)}-01T12:00:00`)
  const offset = (first.getDay() + 6) % 7
  const cells = Array.from({ length: daysInMonth }, (_, i) => values.find((item) => Number(item.date.slice(8, 10)) === i + 1)?.average ?? null)
  const populated = cells.filter((v) => v != null)
  const min = Math.min(60, ...populated) - 10, max = Math.max(180, ...populated) + 10
  const points = cells.map((v, i) => v == null ? null : `${(i / Math.max(daysInMonth - 1, 1)) * 280},${95 - ((v - min) / (max - min)) * 82}`)
  const path = points.map((point, i) => point ? `${i ? points.slice(0, i).reverse().find(Boolean) ? 'L' : 'M' : 'M'} ${point}` : '').filter(Boolean).join(' ')
  return <div className="chart-wrap"><div className="chart-y-labels"><span>180</span><span>120</span><span>60</span></div><svg viewBox="0 0 280 110" preserveAspectRatio="none" role="img" aria-label="Monthly glucose average chart"><line x1="0" x2="280" y1="13" y2="13" className="chart-grid"/><line x1="0" x2="280" y1="55" y2="55" className="chart-grid"/><line x1="0" x2="280" y1="95" y2="95" className="chart-grid"/><line x1="0" x2="280" y1={95 - ((100 - min) / (max - min)) * 82} y2={95 - ((100 - min) / (max - min)) * 82} className="chart-target"/>{path && <path d={path} fill="none" className="chart-line" strokeLinecap="round" strokeLinejoin="round" />}{points.map((point, i) => point && <circle key={i} cx={Number(point.split(',')[0])} cy={Number(point.split(',')[1])} r="3.5" className="chart-dot" />)}</svg><div className="chart-x-labels"><span>1</span><span>8</span><span>15</span><span>22</span><span>{daysInMonth}</span></div></div>
}

function ReportCard({ title, subtitle, data, icon, tone, emptyMessage, readings, onEdit }) { return <article className="report-card"><div className="report-card-head"><span className={`report-icon ${tone}`}>{icon}</span><div><h3>{title}</h3><p>{subtitle}</p></div><ChevronRight size={16} className="report-arrow" /></div>{!data?.count ? <div className="report-empty">{emptyMessage}</div> : <><div className="report-metrics"><div><span>Average</span><strong>{data.average}<small> mg/dl</small></strong></div><div><span>High</span><strong>{data.highest}<small> mg/dl</small></strong></div><div><span>Low</span><strong>{data.lowest}<small> mg/dl</small></strong></div></div><div className="report-footer"><span><Droplet size={14} />{data.count} readings</span>{onEdit && readings?.length > 0 && <span className="report-reading-mini">{readings.map((r) => <button key={r.id} title={`${r.slot}: ${r.value} mg/dl`} onClick={() => onEdit(r)}>{r.value}</button>)}</span>}</div></>}</article> }

export default App
