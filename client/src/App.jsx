import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, ArrowUpRight, Bell, CalendarDays, Check, ChevronDown, ChevronRight, CircleHelp, Clock3, Droplet, Heart, LayoutDashboard, LogOut, Menu, Plus, Search, Settings2, Sparkles, Trash2, X, Pencil, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { PERMITTED_SLOTS, validateReading } from './validation.js';
import { buildChartDataset, CHART_SLOT_ORDER } from './chart-data.js';

const API = import.meta.env.VITE_API_URL || '/api';
const todayLabel = () => new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());
const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};
const formatDate = (date) => new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
const formatFullDate = (date) => new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(`${date}T12:00:00`));

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    credentials: 'include',
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Something went wrong. Please try again.');
    error.status = response.status;
    throw error;
  }
  return data;
}

function IconButton({ label, children, className = '', ...props }) {
  return <button className={`icon-button ${className}`} aria-label={label} title={label} {...props}>{children}</button>;
}

function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true);
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries());
    try {
      const result = await api(`/auth/${mode === 'register' ? 'register' : 'login'}`, { method: 'POST', body: JSON.stringify(body) });
      onAuthenticated(result.user);
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  return <div className="auth-screen"><div className="auth-art"><div className="auth-art-brand"><span className="brand-mark"><Heart size={20} fill="currentColor" /></span><span>sweety<span className="brand-dot">.</span></span></div><div className="auth-art-copy"><span className="eyebrow"><span className="eyebrow-line" /> YOUR HEALTH, YOUR WAY</span><h1>A little care,<br />every day.</h1><p>A calm, simple place to track your readings and understand your patterns.</p><div className="auth-art-decoration"><div className="auth-orbit orbit-a"/><div className="auth-orbit orbit-b"/><div className="auth-drop"><Droplet size={67} fill="currentColor" /></div><span className="auth-star">✳</span></div><div className="auth-art-footer">A little check-in goes a long way <Heart size={13} fill="currentColor" /></div></div></div><section className="auth-card"><div className="auth-mobile-brand"><span className="brand-mark"><Heart size={20} fill="currentColor" /></span><strong>sweety<span className="brand-dot">.</span></strong></div><div className="auth-heading"><span className="auth-kicker">{mode === 'register' ? 'A FRESH START' : 'WELCOME BACK'}</span><h2>{mode === 'register' ? 'Create your account' : 'Good to see you'}</h2><p>{mode === 'register' ? 'Start keeping your health notes in one safe place.' : 'Sign in to see your glucose journey.'}</p></div><div className="auth-tabs"><button className={mode === 'login' ? 'selected' : ''} onClick={() => { setMode('login'); setError(''); }}>Sign in</button><button className={mode === 'register' ? 'selected' : ''} onClick={() => { setMode('register'); setError(''); }}>Create account</button></div><form onSubmit={submit} noValidate>{mode === 'register' && <label className="auth-field"><span>Your name</span><div><UserRound size={16}/><input name="name" autoComplete="name" placeholder="How should we call you?" required maxLength="100"/></div></label>}<label className="auth-field"><span>Email address</span><div><Mail size={16}/><input name="email" type="email" autoComplete="email" placeholder="you@example.com" required/></div></label><label className="auth-field"><span>Password</span><div><LockKeyhole size={16}/><input name="password" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'} required minLength="8"/></div></label>{error && <p className="form-error auth-error" role="alert">{error}</p>}<button className="primary-button auth-submit" type="submit" disabled={busy}>{busy ? <span className="spinner light"/> : <>{mode === 'register' ? 'Create my account' : 'Sign in'} <ChevronRight size={16}/></>}</button></form><p className="auth-privacy"><LockKeyhole size={12}/> Your readings are private to your account.</p></section></div>;
}

export function ReadingDialog({ reading, readings, onClose, onSave }) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  async function submit(event) {
    event.preventDefault(); setError('');
    const form = new FormData(event.currentTarget);
    const body = { value: form.get('value'), date: form.get('date'), slot: form.get('slot') };
    const validation = validateReading({ ...body, readings, editingId: reading?.id, today: today() });
    if (validation) { setError(validation); return; }
    setSaving(true);
    try { await onSave(body, reading?.id); }
    catch (requestError) { setError(requestError.message); }
    finally { setSaving(false); }
  }
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="reading-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-header"><div><span className="modal-kicker"><Droplet size={14}/> QUICK CHECK-IN</span><h2 id="modal-title">{reading ? 'Edit reading' : 'Log a reading'}</h2><p>Choose a time slot and enter your number.</p></div><IconButton label="Close" onClick={onClose}><X size={19}/></IconButton></div><form onSubmit={submit} noValidate><label className="field-label" htmlFor="glucose-value">Blood glucose <span>mg/dL</span></label><div className="value-input-wrap"><input autoFocus id="glucose-value" name="value" type="number" min="40" max="600" step="1" placeholder="e.g. 105" defaultValue={reading?.value ?? ''}/><span>mg/dL</span></div><label className="field-label" htmlFor="reading-date">Reading date</label><input className="text-field" id="reading-date" name="date" type="date" max={today()} defaultValue={reading?.date ?? today()}/><label className="field-label" htmlFor="reading-slot">Time slot</label><div className="select-field"><select id="reading-slot" name="slot" defaultValue={reading?.slot ?? PERMITTED_SLOTS[0]}>{PERMITTED_SLOTS.map((slot) => <option value={slot} key={slot}>{slot}</option>)}</select><ChevronDown size={16}/></div>{error && <p className="form-error" role="alert">{error}</p>}<div className="modal-actions"><button className="cancel-button" type="button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit" disabled={saving}>{saving ? <span className="spinner light"/> : <Check size={17}/ >}{saving ? 'Saving…' : reading ? 'Save changes' : 'Save reading'}</button></div><p className="modal-footnote"><Heart size={12}/> Your health data is private to your account.</p></form></section></div>;
}

function StatCard({ title, value, unit, icon, tone, detail }) {
  return <article className="metric-card"><div className="metric-top"><span>{title}</span><span className={`metric-icon ${tone}`}>{icon}</span></div><div className="metric-value">{value ?? '—'}<small>{value === null ? 'No readings yet' : unit}</small></div><div className="metric-foot"><span className="metric-pill neutral">{detail}</span></div></article>;
}

export function TrendChart({ dataset }) {
  if (!dataset.points.length) return <div className="chart-empty"><span className="empty-icon"><Activity size={19}/></span><strong>Your story starts here</strong><span>Log a reading to see your progress.</span></div>;
  const xy = dataset.points.map((item) => ({
    ...item,
    y: Math.max(8, Math.min(196, 205 - ((Number(item.value) - 40) / 560) * 205)),
  }));
  const path = xy.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
  return <svg className="chart-svg" viewBox="0 0 700 205" preserveAspectRatio="none" role="img" aria-label="Glucose readings chart"><path d={path} fill="none" stroke="#e97898" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>{xy.map((point,index)=><circle key={`${point.date}-${point.slot}-${index}`} cx={point.x} cy={point.y} r="4" fill="#fff" stroke="#e97898" strokeWidth="2.5"><title>{`${point.label}: ${point.value} mg/dL`}</title></circle>)}</svg>;
}

function Dashboard({ user, onLogout }) {
  const [readings, setReadings] = useState([]);
  const [report, setReport] = useState(null);
  const [monthReport, setMonthReport] = useState(null);
  const [previousReport, setPreviousReport] = useState(null);
  const [period, setPeriod] = useState('daily');
  const [reportDate, setReportDate] = useState(today());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [readingData, daily, month, previous] = await Promise.all([
        api('/readings'),
        api(`/reports/daily?date=${encodeURIComponent(reportDate)}`),
        api('/reports/month-to-date'),
        api('/reports/previous-month'),
      ]);
      setReadings(readingData.readings); setReport(daily); setMonthReport(month); setPreviousReport(previous);
    } catch (loadError) {
      if (loadError.status === 401) { onLogout(false); return; }
      setError(loadError.message);
    } finally { setLoading(false); }
  }, [reportDate, onLogout]);
  useEffect(() => { load(); }, [load]);

  const activeReport = period === 'daily' ? report : period === 'month-to-date' ? monthReport : previousReport;
  const activeReadings = useMemo(() => period === 'daily' ? report?.readings ?? [] : period === 'month-to-date' ? monthReport?.readings ?? [] : previousReport?.readings ?? [], [period, report, monthReport, previousReport]);
  const chartDataset = useMemo(() => buildChartDataset(activeReadings, period), [activeReadings, period]);
  const currentLabel = period === 'daily' ? formatFullDate(reportDate) : period === 'month-to-date' ? 'Month to date' : 'Previous calendar month';

  async function saveReading(body, id) {
    const result = await api(id ? `/readings/${id}` : '/readings', { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) });
    setDialog(null); await load(); return result;
  }
  async function removeReading(id) {
    if (!window.confirm('Delete this glucose reading?')) return;
    try { await api(`/readings/${id}`, { method: 'DELETE' }); await load(); }
    catch (deleteError) { setError(deleteError.message); }
  }
  async function logout() {
    try { await api('/auth/logout', { method: 'POST' }); }
    finally { onLogout(true); }
  }

  return <div className="app-shell">{mobileNavOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)}/>}<aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`}><a className="brand" href="#home" aria-label="Sweety home"><span className="brand-mark"><Heart size={20} fill="currentColor"/></span><span>sweety<span className="brand-dot">.</span></span></a><div className="profile-switcher"><div className="avatar">{user.name.slice(0,1).toUpperCase()}</div><div className="profile-copy"><strong>{user.name}’s space</strong><span>Personal account</span></div><ChevronDown size={16}/></div><div className="nav-label">MENU</div><nav className="main-nav" aria-label="Main navigation"><a className="nav-item active" href="#dashboard"><LayoutDashboard size={18}/>Overview</a><a className="nav-item" href="#readings"><Activity size={18}/>My readings<span className="nav-count">{readings.length}</span></a><a className="nav-item" href="#reports"><CalendarDays size={18}/>Reports</a></nav><div className="sidebar-bottom"><div className="support-card"><span className="support-icon"><Sparkles size={17}/></span><strong>A little support</strong><p>Small steps add up. You’re doing great.</p><a href="#tips">See your tips <ChevronRight size={14}/></a><div className="support-orb orb-one"/><div className="support-orb orb-two"/></div><button className="nav-item bottom-link" onClick={logout}><LogOut size={18}/>Sign out</button><a className="nav-item bottom-link" href="#help"><CircleHelp size={18}/>Help & support</a><div className="sidebar-footer">Made with <Heart size={12} fill="currentColor"/> for your wellbeing</div></div></aside>
  <main className="main-content" id="dashboard"><header className="topbar"><div className="topbar-left"><IconButton className="mobile-menu" label="Open navigation" onClick={()=>setMobileNavOpen(true)}><Menu size={20}/></IconButton><span className="breadcrumb">Your health <ChevronRight size={14}/> <strong>Overview</strong></span></div><div className="topbar-actions"><button className="search-button" aria-label="Search is not available"><Search size={17}/><span>Blood glucose tracker</span></button><IconButton label="Notifications" className="notification-button"><Bell size={18}/></IconButton><div className="top-avatar">{user.name.slice(0,1).toUpperCase()}</div></div></header>
  <div className="page-wrap"><section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/> {todayLabel().toUpperCase()}</div><h1>Good morning, {user.name.split(' ')[0]} <span className="wave">☀️</span></h1><p className="welcome-subtitle">A little check-in goes a long way. Here’s how you’re doing.</p></div><button className="primary-button" onClick={()=>setDialog({})}><Plus size={18} strokeWidth={2.5}/>Log a reading</button></section>
  {error && <div className="connection-banner" role="alert"><span className="status-dot"/>{error}<button onClick={load}>Try again</button></div>}
  <section className="report-controls" id="reports"><div><span className="report-eyebrow">YOUR GLUCOSE REPORT</span><h2>{currentLabel}</h2><p>Review your readings and daily patterns.</p></div><div className="report-controls-right"><div className="report-tabs" role="tablist" aria-label="Report period"><button role="tab" aria-selected={period==='daily'} className={period==='daily'?'selected':''} onClick={()=>setPeriod('daily')}>Daily</button><button role="tab" aria-selected={period==='month-to-date'} className={period==='month-to-date'?'selected':''} onClick={()=>setPeriod('month-to-date')}>Month to date</button><button role="tab" aria-selected={period==='previous-month'} className={period==='previous-month'?'selected':''} onClick={()=>setPeriod('previous-month')}>Previous month</button></div>{period==='daily'&&<label className="date-picker"><CalendarDays size={15}/><input aria-label="Report date" type="date" max={today()} value={reportDate} onChange={(event)=>setReportDate(event.target.value)}/></label>}</div></section>
  <section className="metric-grid" aria-label={`${currentLabel} glucose summary`}><StatCard title="Highest" value={activeReport?.highest} unit="mg/dL" icon={<ArrowUpRight size={17}/>} tone="pink" detail={`${activeReport?.count ?? 0} readings`}/><StatCard title="Lowest" value={activeReport?.lowest} unit="mg/dL" icon={<Activity size={17}/>} tone="lavender" detail={currentLabel}/><StatCard title="Average" value={activeReport?.average === null || activeReport?.average === undefined ? null : Number(activeReport.average).toFixed(1)} unit="mg/dL" icon={<Droplet size={17}/>} tone="mint" detail="Rounded to 1 decimal"/><StatCard title="Reading count" value={activeReport?.count ?? 0} unit={activeReport?.count === 1 ? 'reading' : 'readings'} icon={<Check size={17}/>} tone="lavender" detail={period==='daily'?'Today':'Selected period'}/></section>
  <section className="content-grid report-content"><article className="panel chart-panel"><div className="panel-heading"><div><h2>Reading pattern</h2><p>{period==='daily'?'Glucose values for this day':`Glucose values · ${currentLabel}`}</p></div><span className="chart-unit">mg/dL</span></div><div className="chart-legend"><span><i className="legend-dot rose"/>Blood glucose</span>{period==='daily'&&<span className="target-legend">{reportDate}</span>}</div><div className="chart-area"><div className="y-labels"><span>600</span><span>450</span><span>300</span><span>150</span><span>40</span></div><div className="chart-inner"><div className="chart-lines"><i/><i/><i/><i/><i/></div>{loading?<div className="chart-empty"><span className="spinner"/>Loading report…</div>:<TrendChart dataset={chartDataset}/>}<div className="x-labels">{chartDataset.points.length ? chartDataset.labels.map((item, index) => <span key={`${item.date}-${item.slot}-${index}`} style={{ position: 'absolute', left: `${(item.x / 700) * 100}%`, transform: index === 0 ? 'translateX(0)' : index === chartDataset.labels.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)' }}>{item.label}</span>) : period === 'daily' ? CHART_SLOT_ORDER.map((slot) => <span key={slot}>{slot}</span>) : null}</div></div></div><div className="chart-note"><span className="note-bulb"><Sparkles size={15}/></span><span><strong>A gentle reminder</strong> Your personal target range may differ. Follow the guidance from your care team.</span></div></article>
  <article className="panel recent-panel" id="readings"><div className="panel-heading"><div><h2>{period==='daily'?'Daily readings':'Readings in this report'}</h2><p>{period==='daily'?'Each check-in and time slot':`${activeReadings.length} total check-ins`}</p></div><button className="text-button" onClick={()=>setDialog({})}><Plus size={14}/> Add</button></div>{loading?<div className="loading-state"><span className="spinner"/>Loading readings…</div>:!activeReadings.length?<div className="recent-empty"><div className="empty-illustration"><Droplet size={23}/></div><strong>No readings for this period</strong><span>{period==='daily'?'Add a check-in when you are ready.':'Readings you log in this period will appear here.'}</span><button onClick={()=>setDialog({})}><Plus size={15}/>Add a reading</button></div>:<div className="reading-list">{activeReadings.map((reading)=><div className="reading-row" key={reading.id}><span className="reading-icon"><Droplet size={16}/></span><div className="reading-main"><strong>{reading.value}<small> mg/dL</small></strong><span>{reading.slot}{period!=='daily'?` · ${formatDate(reading.date)}`:''}</span></div><div className="reading-meta"><strong>{reading.slot}</strong><span>{formatDate(reading.date)}</span></div><IconButton label={`Edit ${reading.slot} reading`} className="edit-reading" onClick={()=>setDialog(reading)}><Pencil size={14}/></IconButton><IconButton label={`Delete ${reading.slot} reading`} className="delete-reading" onClick={()=>removeReading(reading.id)}><Trash2 size={15}/></IconButton></div>)}</div>}</article></section>
  <section className="bottom-grid report-bottom"><button className="period-card" onClick={()=>setPeriod('month-to-date')}><span className="metric-icon lavender"><CalendarDays size={17}/></span><span><strong>Month to date</strong><small>{monthReport?.count ?? 0} readings · {monthReport?.average === null || monthReport?.average === undefined ? 'No average yet' : `average ${Number(monthReport.average).toFixed(1)} mg/dL`}</small></span><ChevronRight size={17}/></button><button className="period-card" onClick={()=>setPeriod('previous-month')}><span className="metric-icon mint"><Clock3 size={17}/></span><span><strong>Previous calendar month</strong><small>{previousReport?.count ?? 0} readings · {previousReport?.average === null || previousReport?.average === undefined ? 'No average yet' : `average ${Number(previousReport.average).toFixed(1)} mg/dL`}</small></span><ChevronRight size={17}/></button></section>
  <section className="encouragement-card report-encouragement"><div className="encouragement-icon"><Heart size={21} fill="currentColor"/></div><div><span className="eyebrow">A NOTE FOR YOU</span><h3>Progress, not perfection.</h3><p>Every reading helps you understand your body a little better. Keep showing up for yourself.</p></div><div className="encouragement-decoration">✳</div></section><footer className="page-footer"><span>Take care of you, one day at a time <Heart size={12} fill="currentColor"/></span><span>For tracking purposes only · Follow your care team’s guidance</span></footer></div></main>{dialog&&<ReadingDialog reading={dialog.id?dialog:null} readings={readings} onClose={()=>setDialog(null)} onSave={saveReading}/>}</div>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  useEffect(() => {
    let active = true;
    api('/auth/me').then(({user: current})=>{if(active)setUser(current);}).catch(()=>{}).finally(()=>{if(active)setCheckingSession(false);});
    return ()=>{active=false;};
  }, []);
  const updateUser = useCallback((value)=>setUser(value),[]);
  if (checkingSession) return <div className="app-loading"><span className="spinner"/><span>Opening your private space…</span></div>;
  return user ? <Dashboard user={user} onLogout={updateUser}/> : <AuthScreen onAuthenticated={updateUser}/>;
}
