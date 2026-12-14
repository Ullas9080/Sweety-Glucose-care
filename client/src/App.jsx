import { useEffect, useMemo, useState } from 'react'
import { Activity, ArrowDownRight, ArrowUpRight, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Droplet, Heart, LogOut, Menu, Moon, Plus, Sparkles, Sun, Trash2, TrendingUp, X } from 'lucide-react'
import { dateKey, request } from './api.js'

const slots = ['Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner']
const today = dateKey(new Date())
const emptyForm = { date: today, slot: slots[0], value: '' }
const displayDate = (value, options = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(`${value}T12:00:00`).toLocaleDateString('en-IN', options)
const initials = (name = 'S') => name.trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()

function App() {
  const [session, setSession] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sweety-session')) } catch { return null }
  })
  const [authMode, setAuthMode] = useState('login')
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' })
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

  const loadDashboard = async () => {
    if (!session?.token) return
    setLoading(true)
    try {
      const [readingData, reportData] = await Promise.all([
        request(`/readings?date=${selectedDate}`, { token: session.token }),
        request(`/reports?date=${selectedDate}`, { token: session.token }),
      ])
      setReadings(readingData.readings || [])
      setStats(reportData)
    } catch (e) {
      if (e.message.includes('token') || e.message.includes('authorized')) logout()
      else setError(e.message)
    } finally { setLoading(false) }
  }

  useEffect(() => { loadDashboard() }, [session?.token, selectedDate])
  useEffect(() => { if (success) { const timer = setTimeout(() => setSuccess(''), 2800); return () => clearTimeout(timer) } }, [success])

  const daily = stats?.daily
  const dayReadings = useMemo(() => [...readings].sort((a, b) => slots.indexOf(a.slot) - slots.indexOf(b.slot)), [readings])
  const todayTaken = readings.length
  const average = daily?.average ?? null
  const compareValue = stats?.comparison?.average

  function logout() {
    localStorage.removeItem('sweety-session')
    setSession(null)
    setReadings([])
    setStats(null)
  }

  async function submitAuth(event) {
    event.preventDefault(); setAuthError(''); setAuthBusy(true)
    try {
      const result = await request(`/auth/${authMode}`, { method: 'POST', body: JSON.stringify(authForm) })
      const nextSession = { token: result.token, user: result.user }
      localStorage.setItem('sweety-session', JSON.stringify(nextSession)); setSession(nextSession)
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
        token: session.token, method: editingId ? 'PATCH' : 'POST',
        body: JSON.stringify({ date: form.date, slot: form.slot, value: Number(form.value) }),
      })
      setSelectedDate(form.date); await loadDashboard(); setSuccess(editingId ? 'Reading updated successfully.' : 'Reading saved. Well done for checking in!'); setEditingId(null); setForm(emptyForm)
    } catch (e) { setError(e.message) } finally { setSaving(false) }
  }

  async function removeReading(id) {
    if (!window.confirm('Delete this glucose reading?')) return
    try { await request(`/readings/${id}`, { token: session.token, method: 'DELETE' }); await loadDashboard(); setSuccess('Reading deleted.') }
    catch (e) { setError(e.message) }
  }

  function shiftDate(amount) {
    const date = new Date(`${selectedDate}T12:00:00`); date.setDate(date.getDate() + amount)
    const key = dateKey(date); if (key <= today) setSelectedDate(key)
  }

  if (!session?.token) return <AuthScreen mode={authMode} setMode={(mode) => { setAuthMode(mode); setAuthError('') }} form={authForm} setForm={setAuthForm} onSubmit={submitAuth} error={authError} busy={authBusy} />

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
        <div className="brand"><div className="brand-mark"><Droplet size={22} fill="currentColor" /></div><span>sweety</span><span className="brand-dot">.</span></div>
        <div className="nav-label">MENU</div>
        <nav className="main-nav">
          <button className={`nav-item ${activePage === 'overview' ? 'selected' : ''}`} onClick={() => { setActivePage('overview'); setMobileNav(false) }}><span className="nav-icon"><Activity size={18} /></span>Overview</button>
          <button className={`nav-item ${activePage === 'readings' ? 'selected' : ''}`} onClick={() => { setActivePage('readings'); setMobileNav(false) }}><span className="nav-icon"><Droplet size={18} /></span>My readings <span className="nav-count">{readings.length}</span></button>
          <button className={`nav-item ${activePage === 'reports' ? 'selected' : ''}`} onClick={() => { setActivePage('reports'); setMobileNav(false) }}><span className="nav-icon"><TrendingUp size={18} /></span>Reports</button>
        </nav>
        <div className="sidebar-divider" />
        <div className="nav-label">YOUR SPACE</div>
        <div className="health-card"><div className="health-card-icon"><Heart size={16} /></div><div><strong>One day at a time</strong><p>Every little step matters.</p></div><Sparkles size={15} className="sparkle" /></div>
        <div className="sidebar-bottom"><div className="tip-card"><span className="tip-icon"><Sun size={18} /></span><div><strong>A gentle reminder</strong><p>Small, consistent steps add up to a healthier you.</p></div><span className="tip-spark">✦</span></div><div className="sidebar-footer"><span>Made with <Heart size={13} fill="currentColor" /> for your health</span><span className="version">v1.0</span></div></div>
      </aside>

      <main className="main-area">
        <header className="topbar"><button className="mobile-menu" onClick={() => setMobileNav(!mobileNav)} aria-label="Open menu"><Menu size={21} /></button><div className="breadcrumb">My workspace <ChevronRight size={14} /><strong>{activePage === 'overview' ? 'Overview' : activePage === 'readings' ? 'My readings' : 'Reports'}</strong></div><div className="topbar-right"><span className="today-tag"><span />Your private health space</span><button className="user-menu" onClick={logout} title="Log out"><span className="avatar">{initials(session.user?.name)}</span><span className="user-name">{session.user?.name || 'My account'}</span><LogOut size={15} /></button></div></header>

        <div className="page-content">
          <div className="welcome-row"><div><div className="eyebrow"><Sparkles size={14} /> YOUR HEALTH, AT YOUR PACE</div><h1>{activePage === 'overview' ? <>Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, {session.user?.name?.split(' ')[0] || 'there'} <span className="wave">✦</span></> : activePage === 'readings' ? 'My readings' : 'Your reports'}</h1><p className="page-subtitle">{activePage === 'overview' ? 'A little check-in goes a long way. Here’s your health at a glance.' : 'A clearer picture of your glucose, one day at a time.'}</p></div><button className="primary-button top-add" onClick={() => openForm()}><Plus size={17} /> Add a reading</button></div>

          <div className="date-strip"><button className="date-arrow" onClick={() => shiftDate(-1)} aria-label="Previous day"><ChevronLeft size={19} /></button><CalendarDays size={17} className="date-icon" /><span className="date-selected">{selectedDate === today ? 'Today' : displayDate(selectedDate, { weekday: 'short', day: 'numeric', month: 'long' })}</span><span className="date-divider" /><span className="date-long">{displayDate(selectedDate, { day: 'numeric', month: 'long', year: 'numeric' })}</span><button className="date-arrow" onClick={() => shiftDate(1)} disabled={selectedDate >= today} aria-label="Next day"><ChevronRight size={19} /></button><button className="date-jump" onClick={() => setSelectedDate(today)}>Go to today</button></div>

          {error && <div className="toast error-toast" role="alert"><CircleHelp size={17} />{error}<button onClick={() => setError('')} aria-label="Dismiss"><X size={16} /></button></div>}
          {success && <div className="toast success-toast" role="status"><Check size={17} />{success}</div>}

          <section className="stats-grid" aria-label="Daily glucose summary">
            <StatCard icon={<TrendingUp size={18} />} iconTone="lavender" label="Daily average" value={average != null ? `${average}` : '—'} unit={average != null ? 'mg/dl' : ''} note={compareValue != null && average != null ? `${average <= compareValue ? '↓' : '↑'} ${Math.abs(average - compareValue).toFixed(1)} from last month` : 'Based on today’s readings'} trend={compareValue != null && average != null ? (average <= compareValue ? 'down' : 'up') : ''} />
            <StatCard icon={<ArrowUpRight size={18} />} iconTone="peach" label="Highest reading" value={daily?.highest ?? '—'} unit={daily?.highest ? 'mg/dl' : ''} note={daily?.highest ? 'Your peak today' : 'No readings just yet'} />
            <StatCard icon={<ArrowDownRight size={18} />} iconTone="mint" label="Lowest reading" value={daily?.lowest ?? '—'} unit={daily?.lowest ? 'mg/dl' : ''} note={daily?.lowest ? 'Your low today' : 'No readings just yet'} />
            <StatCard icon={<Droplet size={18} />} iconTone="blue" label="Today’s checks" value={`${todayTaken}`} unit={`/ 4`} note={todayTaken === 4 ? 'All checks done today!' : `${4 - todayTaken} ${4 - todayTaken === 1 ? 'check' : 'checks'} left today`} />
          </section>

          <div className="content-grid">
            <section className="panel readings-panel"><div className="panel-header"><div><div className="panel-kicker">YOUR DAY, IN A SNAPSHOT</div><h2>Today’s readings <span className="count-pill">{todayTaken}</span></h2></div><button className="text-button" onClick={() => setActivePage('readings')}>View all <ChevronRight size={15} /></button></div>
              {loading ? <div className="empty-state"><div className="loading-dots"><i /><i /><i /></div><p>Loading your readings…</p></div> : dayReadings.length ? <div className="reading-list">{dayReadings.map((reading, index) => <ReadingRow key={reading.id} reading={reading} index={index} onEdit={() => openForm(reading)} onDelete={() => removeReading(reading.id)} />)}</div> : <div className="empty-state"><div className="empty-illustration"><div className="empty-drop"><Droplet size={24} /></div><span className="empty-orbit orbit-one" /><span className="empty-orbit orbit-two" /><span className="empty-star">✦</span></div><h3>A fresh start</h3><p>No readings for this day yet.<br />Every check-in is a step toward understanding.</p><button className="secondary-button" onClick={() => openForm()}><Plus size={16} /> Add your first reading</button></div>}
            </section>

            <section className="panel weekly-panel"><div className="panel-header"><div><div className="panel-kicker">YOUR CONSISTENCY, CELEBRATED</div><h2>Month at a glance</h2></div><div className="month-pill"><CalendarDays size={14} />{displayDate(selectedDate, { month: 'short', year: 'numeric' })}</div></div><div className="month-summary"><div><span className="month-summary-label">Month-to-date average</span><div className="month-average">{stats?.monthToDate?.average ?? '—'} <small>mg/dl</small></div></div><div className="month-count"><div className="month-count-icon"><Droplet size={17} /></div><span><strong>{stats?.monthToDate?.count ?? 0}</strong><small>readings</small></span></div></div><MiniChart values={stats?.trend || []} selectedDate={selectedDate} /><div className="chart-legend"><span><i className="legend-dot" />Daily average</span><span className="goal-label"><span className="goal-line" />Target guide</span></div><div className="monthly-note"><Sparkles size={15} /><span>You’re showing up for yourself. Keep it going!</span></div></section>
          </div>

          <section className="panel report-panel"><div className="panel-header report-head"><div><div className="panel-kicker">YOUR HEALTH STORY, OVER TIME</div><h2>Reports & insights</h2></div><span className="report-private"><span /> Just for you</span></div><div className="report-cards"><ReportCard title="Daily report" subtitle={displayDate(selectedDate, { day: 'numeric', month: 'short', year: 'numeric' })} data={daily} icon={<Sun size={17} />} tone="daily" emptyMessage="No readings for this day yet." readings={daily?.readings} onEdit={openForm} onDelete={removeReading} />
            <ReportCard title="Month to date" subtitle={`${displayDate(`${selectedDate.slice(0, 7)}-01`, { day: 'numeric', month: 'short' })} – ${displayDate(selectedDate, { day: 'numeric', month: 'short', year: 'numeric' })}`} data={stats?.monthToDate} icon={<CalendarDays size={17} />} tone="mtd" emptyMessage="Your month’s summary will appear here." />
            <ReportCard title="Last month" subtitle={stats?.previousMonth?.label || 'Previous month'} data={stats?.previousMonth} icon={<Moon size={17} />} tone="prev" emptyMessage="Your previous month’s summary will appear here." /></div></section>
          <footer className="page-footer"><span>Take a breath. You’re doing better than you think <Heart size={13} fill="currentColor" /></span><span>Your data is private & secure</span></footer>
        </div>
      </main>

      {mobileNav && <button className="nav-scrim" onClick={() => setMobileNav(false)} aria-label="Close menu" />}
      {form && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setForm(null); setEditingId(null); setError('') } }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="form-title"><div className="modal-heading"><div className="modal-title-icon"><Droplet size={20} /></div><div><span className="panel-kicker">A MOMENT FOR YOURSELF</span><h2 id="form-title">{editingId ? 'Edit your reading' : 'Log a reading'}</h2></div><button className="close-button" onClick={() => { setForm(null); setEditingId(null); setError('') }} aria-label="Close"><X size={20} /></button></div><p className="modal-subtitle">A quick check-in is a lovely way to care for yourself.</p><form onSubmit={saveReading} className="reading-form"><label>Date<input aria-label="Date" type="date" max={today} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label><label>Time of day<select aria-label="Time of day" value={form.slot} onChange={(e) => setForm({ ...form, slot: e.target.value })}>{slots.map((slot) => <option key={slot}>{slot}</option>)}</select></label><label>Glucose level <span className="label-hint">in mg/dl</span><div className="value-input"><input aria-label="Glucose value" inputMode="numeric" type="number" min="40" max="600" step="1" placeholder="e.g. 110" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} autoFocus /><span>mg/dl</span></div></label>{error && <p className="form-error" role="alert">{error}</p>}<button type="submit" className="primary-button submit-button" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Save my reading'}<ChevronRight size={17} /></button></form><div className="modal-reassurance"><Heart size={14} /> There’s no judgment here. Just one small step.</div></section></div>}
    </div>
  )
}

function AuthScreen({ mode, setMode, form, setForm, onSubmit, error, busy }) {
  const isRegister = mode === 'register'
  return <div className="auth-page"><div className="auth-left"><div className="auth-brand brand"><div className="brand-mark"><Droplet size={22} fill="currentColor" /></div><span>sweety</span><span className="brand-dot">.</span></div><div className="auth-art"><div className="art-sun" /><div className="art-orbit art-orbit-a" /><div className="art-orbit art-orbit-b" /><div className="art-heart"><Heart size={43} fill="currentColor" /></div><span className="art-star star-a">✦</span><span className="art-star star-b">✧</span><div className="art-caption"><span>YOUR HEALTH, YOUR WAY</span><p>Small steps.<br /><em>Brighter days.</em></p><span className="caption-line" /></div><div className="art-note"><Sparkles size={15} /><span>A little care goes a long way</span></div></div><div className="auth-left-footer"><Heart size={13} fill="currentColor" /> Made with care, for every kind of day</div></div><main className="auth-right"><div className="auth-form-wrap"><div className="auth-eyebrow"><span /> YOUR PERSONAL GLUCOSE COMPANION</div><h1>{isRegister ? 'A softer way to stay in tune.' : 'Welcome to your space.'}</h1><p className="auth-intro">{isRegister ? 'Create your account and start building a little more awareness, one reading at a time.' : 'Your little corner for checking in, noticing patterns, and taking care.'}</p><form className="auth-form" onSubmit={onSubmit}>{isRegister && <label>Your name<input required autoComplete="name" placeholder="What should we call you?" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /> </label>}<label>Email address<input required autoComplete="email" type="email" placeholder="you@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><label>Password<input required autoComplete={isRegister ? 'new-password' : 'current-password'} type="password" minLength={8} placeholder="At least 8 characters" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>{error && <p className="auth-error" role="alert">{error}</p>}<button className="primary-button auth-submit" disabled={busy}>{busy ? 'One moment…' : isRegister ? 'Create my account' : 'Let me in'}<ChevronRight size={17} /></button></form><div className="auth-switch">{isRegister ? 'Already have an account?' : 'New to Sweety?'} <button onClick={() => setMode(isRegister ? 'login' : 'register')}>{isRegister ? 'Log in' : 'Create your account'}</button></div><div className="auth-note"><span><LockIcon /></span><p>Your readings are private. Only you can see them.</p></div></div><div className="auth-bottom"><span>© 2026 Sweety Health</span><span>Made for the little steps <Heart size={12} fill="currentColor" /></span></div></main></div>
}

function LockIcon() { return <svg width="14" height="15" viewBox="0 0 14 15" fill="none"><rect x="2" y="6" width="10" height="8" rx="2" stroke="currentColor" strokeWidth="1.3"/><path d="M4.5 6V4.2a2.5 2.5 0 0 1 5 0V6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/></svg> }

function StatCard({ icon, iconTone, label, value, unit, note, trend }) { return <article className="stat-card"><div className="stat-top"><div className={`stat-icon ${iconTone}`}>{icon}</div><span className="stat-label">{label}</span><button className="stat-help" title={label}><CircleHelp size={15} /></button></div><div className="stat-value">{value} <small>{unit}</small></div><div className={`stat-note ${trend === 'down' ? 'trend-down' : trend === 'up' ? 'trend-up' : ''}`}>{trend && <span>{trend === 'down' ? '↓' : '↑'}</span>}{note}</div></article> }

function ReadingRow({ reading, index, onEdit, onDelete }) { const colors = ['lavender', 'peach', 'mint', 'blue']; return <article className="reading-row"><div className={`slot-icon ${colors[index % 4]}`}><Droplet size={17} /></div><div className="reading-info"><strong>{reading.slot}</strong><span><Clock3 size={12} />{reading.time || 'Recorded today'}</span></div><div className="reading-result"><strong>{reading.value}</strong><span>mg/dl</span></div><span className="reading-status"><span />Logged</span><div className="row-actions"><button onClick={onEdit} title="Edit reading"><span className="sr-only">Edit</span><ChevronDown size={14} className="edit-glyph" /></button><button onClick={onDelete} title="Delete reading"><span className="sr-only">Delete</span><Trash2 size={14} /></button></div></article> }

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

function ReportCard({ title, subtitle, data, icon, tone, emptyMessage, readings, onEdit, onDelete }) { return <article className="report-card"><div className="report-card-head"><span className={`report-icon ${tone}`}>{icon}</span><div><h3>{title}</h3><p>{subtitle}</p></div><ChevronRight size={16} className="report-arrow" /></div>{!data?.count ? <div className="report-empty">{emptyMessage}</div> : <><div className="report-metrics"><div><span>Average</span><strong>{data.average}<small> mg/dl</small></strong></div><div><span>High</span><strong>{data.highest}<small> mg/dl</small></strong></div><div><span>Low</span><strong>{data.lowest}<small> mg/dl</small></strong></div></div><div className="report-footer"><span><Droplet size={14} />{data.count} readings</span>{readings?.length > 0 && <span className="report-reading-mini">{readings.map((r) => <button key={r.id} title={`${r.slot}: ${r.value} mg/dl`} onClick={() => onEdit?.(r)}>{r.value}</button>)}</span>}</div></>}</article> }

export default App
