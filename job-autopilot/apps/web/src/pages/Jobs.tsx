import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, useAction, useLoad } from '../api';

export function Jobs() {
  const { data: jobs, error, reload } = useLoad<any[]>('/jobs');
  const [q, setQ] = useState('');
  const [onlyFit, setOnlyFit] = useState(false);
  const { busy, message, run } = useAction();
  const shown = (jobs ?? []).filter((j) => `${j.title} ${j.company} ${j.location} ${j.source}`.toLowerCase().includes(q.toLowerCase()) && (!onlyFit || !j.match.dealBreakers.length));

  const fetchNow = () => run(async () => {
    const r = await api('/jobs/fetch', 'POST');
    await reload();
    return `${r.added} new job(s). ${r.errors.join(' | ')}`;
  });
  const importJob = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    void run(async () => {
      const r = await api('/jobs/import', 'POST', Object.fromEntries(new FormData(form)));
      form.reset();
      await reload();
      return `Import: ${r.result}`;
    });
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto">Jobs</h1>
        <label className="flex items-center gap-1"><input type="checkbox" checked={onlyFit} onChange={(e) => setOnlyFit(e.target.checked)} />No deal-breakers</label>
        <input aria-label="Filter jobs" placeholder="Filter" className="max-w-56" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-primary" disabled={busy} onClick={fetchNow}>Fetch now</button>
      </div>
      <p role="status" className="text-sm">{message || error}</p>
      <details className="card">
        <summary>Import from LinkedIn, Naukri, Indeed or anywhere else (paste)</summary>
        <form onSubmit={importJob} className="mt-3 grid gap-2 md:grid-cols-2">
          <label>Job URL<input name="url" type="url" required /></label>
          <label>Company<input name="company" required /></label>
          <label>Title<input name="title" required /></label>
          <label>Location<input name="location" /></label>
          <label className="md:col-span-2">Job description<textarea name="description" rows={6} required /></label>
          <button className="btn-primary w-fit" disabled={busy}>Import</button>
        </form>
      </details>
      <ul className="space-y-2">
        {shown.map((j) => (
          <li key={j.id} className="card flex gap-3">
            <span className="w-12 text-2xl font-semibold tabular-nums" aria-label={`Match score ${j.score}`}>{j.score}</span>
            <div className="min-w-0">
              <Link to={`/jobs/${j.id}`} className="font-semibold">{j.title}</Link>
              <div className="text-sm">{j.company} · {j.location} <span className="tag">{j.source}</span> <span className="tag">{j.status}</span></div>
              <div className="text-sm text-slate-600 dark:text-slate-400">{j.match.reasons.join(' · ')}</div>
              {j.match.dealBreakers.map((d: string) => <div key={d} className="text-sm text-red-700 dark:text-red-400">⚠ {d}</div>)}
              {j.manualReason && <div className="text-sm text-amber-700 dark:text-amber-400">✋ Needs manual action: {j.manualReason}</div>}
            </div>
          </li>
        ))}
      </ul>
      {jobs && !shown.length && <p>No jobs. Enable sources in Settings, then Fetch now.</p>}
    </>
  );
}
