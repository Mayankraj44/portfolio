import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import { api, useLoad } from './api';
import './index.css';
import { Audit } from './pages/Audit';
import { Dashboard } from './pages/Dashboard';
import { JobDetail } from './pages/JobDetail';
import { Jobs } from './pages/Jobs';
import { ProfilePage } from './pages/Profile';
import { SettingsPage } from './pages/Settings';
import { Tracker } from './pages/Tracker';

const NAV = [['/', 'Dashboard'], ['/jobs', 'Jobs'], ['/tracker', 'Tracker'], ['/profile', 'Profile'], ['/settings', 'Settings'], ['/audit', 'Audit log']];

function App() {
  const [dark, setDark] = useState(() => (localStorage.theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark');
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); localStorage.theme = dark ? 'dark' : 'light'; }, [dark]);
  const { data: meta } = useLoad('/meta');
  const { data: settings, reload } = useLoad('/settings');
  useEffect(() => { addEventListener('settings-changed', reload); return () => removeEventListener('settings-changed', reload); }, [reload]);
  const kill = async () => { await api('/kill', 'POST', { on: !settings.killSwitch }); await reload(); };

  return (
    <BrowserRouter>
      <a href="#main" className="sr-only focus:not-sr-only">Skip to content</a>
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-2 dark:border-slate-800">
        <strong>Job Autopilot</strong>
        <nav aria-label="Main" className="flex flex-wrap gap-1">
          {NAV.map(([to, label]) => (
            <NavLink key={to} to={to!} end={to === '/'} className={({ isActive }) => `rounded px-2 py-1 text-sm ${isActive ? 'bg-slate-200 font-semibold dark:bg-slate-800' : ''}`}>{label}</NavLink>
          ))}
        </nav>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          {meta?.demo && <span className="tag">Demo mode</span>}
          {settings && <span className="tag">{settings.dryRun ? 'Dry run' : 'LIVE submissions'}</span>}
          <button className="btn" onClick={() => setDark(!dark)} aria-pressed={dark}>Dark mode</button>
          {settings && <button className={settings.killSwitch ? 'btn' : 'btn-danger'} onClick={kill}>{settings.killSwitch ? 'Resume submissions' : 'Stop all submissions'}</button>}
        </span>
      </header>
      {settings?.killSwitch && <p role="alert" className="bg-red-700 px-4 py-1 text-sm text-white">Kill switch is on: nothing will be submitted.</p>}
      <main id="main" className="mx-auto max-w-6xl space-y-4 p-4">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/jobs/:id" element={<JobDetail />} />
          <Route path="/tracker" element={<Tracker />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/audit" element={<Audit />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
