import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, ArrowUpRight, Bell, CalendarDays, Check, ChevronDown, ChevronRight, CircleHelp, Clock3, Droplet, Heart, LayoutDashboard, Menu, Plus, Search, Settings2, Sparkles, Trash2, X } from 'lucide-react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const contexts = [
  { value: 'fasting', label: 'Fasting' },
  { value: 'before_meal', label: 'Before meal' },
  { value: 'after_meal', label: 'After meal' },
  { value: 'bedtime', label: 'Bedtime' },
  { value: 'other', label: 'Other' },
];
const prettyContext = (value) => contexts.find((item) => item.value === value)?.label || 'Other';
const formatTime = (value) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(value));
const formatDate = (value) => new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(value));
const todayLabel = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());

function IconButton({ label, children, className = '', ...props }) {
  return <button className={`icon-button ${className}`} aria-label={label} title={label} {...props}>{children}</button>;
}

function App() {
  const [readings, setReadings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [range, setRange] = useState('7 days');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadReadings = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API}/readings?limit=100`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load readings.');
      setReadings(data.readings);
      setApiError('');
    } catch {
      setApiError('We couldn’t connect to your tracker. Start the API and PostgreSQL to load your readings.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { loadReadings(); }, [loadReadings]);

  const selectedReadings = useMemo(() => {
    const days = range === '7 days' ? 7 : range === '30 days' ? 30 : 90;
    const cutoff = Date.now() - days * 86400000;
    return readings.filter((reading) => new Date(reading.measuredAt).getTime() >= cutoff);
  }, [readings, range]);
  const average = selectedReadings.length
    ? Math.round(selectedReadings.reduce((total, reading) => total + Number(reading.value), 0) / selectedReadings.length)
    : null;
  const inRange = selectedReadings.length
    ? Math.round((selectedReadings.filter((reading) => Number(reading.value) >= 70 && Number(reading.value) <= 180).length / selectedReadings.length) * 100)
    : null;
  const latest = readings[0];

  async function addReading(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = {
      value: form.get('value'), context: form.get('context'), notes: form.get('notes'),
      measuredAt: form.get('measuredAt') ? new Date(form.get('measuredAt')).toISOString() : new Date().toISOString(),
    };
    setSaving(true); setFormError('');
    try {
      const response = await fetch(`${API}/readings`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save this reading.');
      setReadings((current) => [data.reading, ...current].sort((a, b) => new Date(b.measuredAt) - new Date(a.measuredAt)));
      setDialogOpen(false);
    } catch (error) { setFormError(error.message); }
    finally { setSaving(false); }
  }

  async function deleteReading(id) {
    try {
      const response = await fetch(`${API}/readings/${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Could not remove reading.');
      setReadings((current) => current.filter((reading) => reading.id !== id));
    } catch (error) { setApiError(error.message); }
  }

  return (
    <div className="app-shell">
      {mobileNavOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
      <aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`}>
        <a className="brand" href="#home" aria-label="Sweety home"><span className="brand-mark"><Heart size={20} fill="currentColor" /></span><span>sweety<span className="brand-dot">.</span></span></a>
        <div className="profile-switcher"><div className="avatar">S</div><div className="profile-copy"><strong>Sweety’s space</strong><span>Personal account</span></div><ChevronDown size={16} /></div>
        <div className="nav-label">MENU</div>
        <nav className="main-nav" aria-label="Main navigation">
          <a className="nav-item active" href="#dashboard" onClick={() => setMobileNavOpen(false)}><LayoutDashboard size={18} />Overview</a>
          <a className="nav-item" href="#readings" onClick={() => setMobileNavOpen(false)}><Activity size={18} />My readings<span className="nav-count">{readings.length}</span></a>
          <a className="nav-item" href="#insights"><CalendarDays size={18} />Trends</a>
        </nav>
        <div className="sidebar-bottom"><div className="support-card"><span className="support-icon"><Sparkles size={17} /></span><strong>A little support</strong><p>Small steps add up. You’re doing great.</p><a href="#tips">See your tips <ChevronRight size={14} /></a><div className="support-orb orb-one" /><div className="support-orb orb-two" /></div>
          <a className="nav-item bottom-link" href="#settings"><Settings2 size={18} />Settings</a><a className="nav-item bottom-link" href="#help"><CircleHelp size={18} />Help & support</a>
          <div className="sidebar-footer">Made with <Heart size={12} fill="currentColor" /> for your wellbeing</div>
        </div>
      </aside>

      <main className="main-content" id="dashboard">
        <header className="topbar"><div className="topbar-left"><IconButton className="mobile-menu" label="Open navigation" onClick={() => setMobileNavOpen(true)}><Menu size={20} /></IconButton><span className="breadcrumb">Your health <ChevronRight size={14} /> <strong>Overview</strong></span></div><div className="topbar-actions"><button className="search-button"><Search size={17} /><span>Search anything</span><kbd>⌘ K</kbd></button><IconButton label="Notifications" className="notification-button"><Bell size={18} /><i /></IconButton><div className="top-avatar">S</div></div></header>

        <div className="page-wrap">
          <section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line" /> {todayLabel.toUpperCase()}</div><h1>Good morning, Sweety <span className="wave">☀️</span></h1><p className="welcome-subtitle">A little check-in goes a long way. Here’s how you’re doing.</p></div><button className="primary-button" onClick={() => { setFormError(''); setDialogOpen(true); }}><Plus size={18} strokeWidth={2.5} />Log a reading</button></section>

          {apiError && <div className="connection-banner"><span className="status-dot" />{apiError}<button onClick={loadReadings}>Try again</button></div>}

          <section className="metric-grid" aria-label="Glucose summary">
            <article className="metric-card current-card"><div className="metric-top"><span>Latest reading</span><span className="metric-icon pink"><Droplet size={17} /></span></div><div className="metric-value">{latest ? latest.value : '—'}<small>{latest ? 'mg/dL' : 'No readings yet'}</small></div><div className="metric-foot"><span className="metric-pill neutral"><Clock3 size={13} />{latest ? `${formatTime(latest.measuredAt)} · ${prettyContext(latest.context)}` : 'Add your first reading'}</span></div><div className="metric-decoration drop-decoration"><Droplet size={73} /></div></article>
            <article className="metric-card"><div className="metric-top"><span>Average glucose</span><span className="metric-icon lavender"><Activity size={17} /></span></div><div className="metric-value">{average ?? '—'}<small>{average ? 'mg/dL' : 'Waiting for data'}</small></div><div className="metric-foot"><span className="metric-pill neutral"><CalendarDays size={13} />Past {range.toLowerCase()}</span></div><div className="mini-sparkline" aria-hidden="true"><svg viewBox="0 0 140 42" preserveAspectRatio="none"><path d="M2 34 C16 29 15 19 29 24 S48 31 58 20 76 28 87 15 104 21 117 12 130 14 139 5" /></svg></div></article>
            <article className="metric-card"><div className="metric-top"><span>In target range</span><span className="metric-icon mint"><Check size={17} /></span></div><div className="metric-value">{inRange === null ? '—' : `${inRange}%`}<small>{inRange === null ? 'Waiting for data' : '70–180 mg/dL'}</small></div><div className="metric-foot"><span className={`metric-pill ${inRange !== null && inRange >= 70 ? 'positive' : 'neutral'}`}>{inRange !== null && inRange >= 70 ? <ArrowUpRight size={13} /> : <Activity size={13} />}{selectedReadings.length} {selectedReadings.length === 1 ? 'reading' : 'readings'} logged</span></div><div className="range-ring"><div className="ring-inner" /></div></article>
          </section>

          <section className="content-grid" id="insights">
            <article className="panel chart-panel"><div className="panel-heading"><div><h2>Your glucose journey</h2><p>Keep an eye on your readings over time</p></div><div className="select-wrap"><select aria-label="Date range" value={range} onChange={(event) => setRange(event.target.value)}><option>7 days</option><option>30 days</option><option>90 days</option></select><ChevronDown size={14} /></div></div>
              <div className="chart-legend"><span><i className="legend-dot rose" />Blood glucose <b>mg/dL</b></span><span className="target-legend"><i />Target range</span></div>
              <div className="chart-area"><div className="y-labels"><span>250</span><span>200</span><span>150</span><span>100</span><span>50</span></div><div className="chart-inner"><div className="target-band"><span>Target range</span></div><div className="chart-lines"><i /><i /><i /><i /><i /></div>{selectedReadings.length > 0 ? <svg className="chart-svg" viewBox="0 0 700 205" preserveAspectRatio="none" role="img" aria-label="Glucose readings chart"><defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#f08cab" stopOpacity=".2" /><stop offset="100%" stopColor="#f08cab" stopOpacity="0" /></linearGradient></defs>{(() => { const points = [...selectedReadings].reverse().slice(-14); const xy = points.map((item, index) => ({ x: points.length === 1 ? 350 : 12 + index * (676 / (points.length - 1)), y: Math.max(8, Math.min(196, 205 - ((Number(item.value) - 50) / 200) * 205)) })); const path = xy.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' '); return <><path d={`${path} L ${xy.at(-1)?.x || 0} 205 L ${xy[0]?.x || 0} 205 Z`} fill="url(#chartFill)" /><path d={path} fill="none" stroke="#e97898" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />{xy.map((point, index) => <circle key={index} cx={point.x} cy={point.y} r="4" fill="#fff" stroke="#e97898" strokeWidth="2.5" />)}</>; })()}</svg> : <div className="chart-empty"><span className="empty-icon"><Activity size={19} /></span><strong>Your story starts here</strong><span>Log a reading to see your progress</span></div>}
                <div className="x-labels">{selectedReadings.length ? [...new Set(selectedReadings.slice().reverse().slice(-5).map((item) => formatDate(item.measuredAt)))].map((label, index) => <span key={`${label}-${index}`}>{label}</span>) : <><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></>}</div></div></div>
              <div className="chart-note"><span className="note-bulb"><Sparkles size={15} /></span><span><strong>A gentle reminder</strong> Your personal target range may differ. Follow the guidance from your care team.</span></div>
            </article>

            <article className="panel recent-panel" id="readings"><div className="panel-heading"><div><h2>Recent readings</h2><p>Your latest check-ins</p></div><button className="text-button" onClick={() => setRange('90 days')}>View all <ChevronRight size={15} /></button></div>
              {loading ? <div className="loading-state"><span className="spinner" />Loading readings…</div> : readings.length === 0 ? <div className="recent-empty"><div className="empty-illustration"><Droplet size={23} /></div><strong>No readings just yet</strong><span>Your readings will show up here.</span><button onClick={() => setDialogOpen(true)}><Plus size={15} />Add first reading</button></div> : <div className="reading-list">{readings.slice(0, 6).map((reading) => <div className="reading-row" key={reading.id}><span className="reading-icon"><Droplet size={16} /></span><div className="reading-main"><strong>{reading.value}<small> mg/dL</small></strong><span>{prettyContext(reading.context)}{reading.notes ? ` · ${reading.notes}` : ''}</span></div><div className="reading-meta"><strong>{formatTime(reading.measuredAt)}</strong><span>{formatDate(reading.measuredAt)}</span></div><IconButton label="Delete reading" className="delete-reading" onClick={() => deleteReading(reading.id)}><Trash2 size={15} /></IconButton></div>)}</div>}
              {readings.length > 0 && <button className="all-readings-button" onClick={() => setRange('90 days')}>See all readings <ChevronRight size={15} /></button>}
            </article>
          </section>

          <section className="bottom-grid"><article className="encouragement-card"><div className="encouragement-icon"><Heart size={21} fill="currentColor" /></div><div><span className="eyebrow">A NOTE FOR YOU</span><h3>Progress, not perfection.</h3><p>Every reading helps you understand your body a little better. Keep showing up for yourself.</p></div><div className="encouragement-decoration">✳</div></article><article className="tip-card"><div className="tip-header"><span className="tip-icon"><Sparkles size={17} /></span><span>YOUR DAILY TIP</span><span className="tip-count">01 <span>/ 03</span></span></div><p>Try to check your glucose at a consistent time each day. It can help you notice helpful patterns.</p><a href="#tips">More gentle tips <ChevronRight size={14} /></a></article></section>
          <footer className="page-footer"><span>Take care of you, one day at a time <Heart size={12} fill="currentColor" /></span><span>For tracking purposes only · Follow your care team’s guidance</span></footer>
        </div>
      </main>

      {dialogOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialogOpen(false); }}><section className="reading-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-header"><div><span className="modal-kicker"><Droplet size={14} /> QUICK CHECK-IN</span><h2 id="modal-title">Log a reading</h2><p>How are you doing right now?</p></div><IconButton label="Close" onClick={() => setDialogOpen(false)}><X size={19} /></IconButton></div><form onSubmit={addReading}><label className="field-label" htmlFor="glucose-value">Blood glucose <span>mg/dL</span></label><div className="value-input-wrap"><input autoFocus id="glucose-value" name="value" type="number" min="20" max="600" step="1" placeholder="e.g. 105" required /><span>mg/dL</span></div><label className="field-label" htmlFor="reading-context">When did you check?</label><div className="select-field"><select id="reading-context" name="context" defaultValue="fasting">{contexts.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</select><ChevronDown size={16} /></div><label className="field-label" htmlFor="reading-time">Date & time <span>Leave blank to use now</span></label><input className="text-field" id="reading-time" name="measuredAt" type="datetime-local" /><label className="field-label" htmlFor="reading-notes">Anything else? <span>Optional</span></label><textarea className="text-field notes-field" id="reading-notes" name="notes" maxLength="500" placeholder="A meal, movement, or just how you feel…" />{formError && <p className="form-error">{formError}</p>}<div className="modal-actions"><button className="cancel-button" type="button" onClick={() => setDialogOpen(false)}>Cancel</button><button className="primary-button" type="submit" disabled={saving}>{saving ? <span className="spinner light" /> : <Check size={17} />}{saving ? 'Saving…' : 'Save reading'}</button></div><p className="modal-footnote"><Heart size={12} /> Your health data is personal. Only you can access it.</p></form></section></div>}
    </div>
  );
}

export default App;
