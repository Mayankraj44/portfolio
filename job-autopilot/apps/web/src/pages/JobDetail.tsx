import { diffWords } from 'diff';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, useAction, useLoad } from '../api';

function Diff({ before, after }: { before: string; after: string }) {
  return (
    <p className="text-sm whitespace-pre-wrap">
      {diffWords(before, after).map((p, i) => p.added ? <ins key={i} className="bg-green-200 no-underline dark:bg-green-900">{p.value}</ins>
        : p.removed ? <del key={i} className="bg-red-200 dark:bg-red-900">{p.value}</del> : <span key={i}>{p.value}</span>)}
    </p>
  );
}

export function JobDetail() {
  const { id } = useParams();
  const { data, error, reload } = useLoad(`/jobs/${id}`);
  const { busy, message, run } = useAction();
  const [summary, setSummary] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [notes, setNotes] = useState('');
  const [draft, setDraft] = useState<{ subject: string; body: string }>();
  useEffect(() => {
    setSummary(data?.materials?.summary ?? '');
    setCoverLetter(data?.materials?.coverLetter ?? '');
    setNotes(data?.job.notes ?? '');
  }, [data]);
  if (!data) return <p>{error || 'Loading...'}</p>;
  const { job, materials: m, base, mode, capabilities } = data;

  const act = (fn: () => Promise<string | void>) => () => run(async () => { const msg = await fn(); await reload(); return msg; });
  const post = (path: string) => act(async () => { const r = await api(`/jobs/${id}/${path}`, 'POST'); return r?.detail; });
  const edited = m && (summary !== m.summary || coverLetter !== m.coverLetter);

  return (
    <>
      <h1>{job.title} <span className="font-normal">at {job.company}</span></h1>
      <p className="text-sm">{job.location} · <span className="tag">{job.status}</span> <span className="tag">{mode} mode</span> · <a href={job.url} target="_blank" rel="noreferrer noopener">View on {job.source} ↗</a></p>
      {job.manualReason && <p role="alert" className="card border-amber-500">✋ {job.manualReason} <button className="btn ml-2" onClick={act(async () => { await api(`/jobs/${id}`, 'PATCH', { clearManual: true }); })}>I resolved it</button></p>}

      <section className="card">
        <h2>Match {job.score}/100</h2>
        <p className="text-sm">{job.match.rationale}</p>
        <ul className="list-disc pl-5 text-sm">{job.match.reasons.map((r: string) => <li key={r}>{r}</li>)}</ul>
        {job.match.dealBreakers.map((d: string) => <p key={d} className="text-sm text-red-700 dark:text-red-400">⚠ {d}</p>)}
        <details className="mt-2"><summary className="text-sm">Job description</summary><p className="text-sm whitespace-pre-wrap">{job.description}</p></details>
      </section>

      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={busy} onClick={post('prepare')}>{m ? 'Regenerate materials' : 'Prepare application'}</button>
        {m && capabilities?.formFill && mode !== 'assisted' && (
          <button className="btn-primary" disabled={busy || !!edited} onClick={act(async () => {
            if (!confirm(`Approve these materials and submit to ${job.company}?`)) return 'Cancelled';
            await api(`/jobs/${id}/approve`, 'POST');
            return (await api(`/jobs/${id}/submit`, 'POST')).detail;
          })}>Approve and submit</button>
        )}
        {m && capabilities?.formFill && <button className="btn" disabled={busy} onClick={post('assist')}>Open prefilled (I submit)</button>}
        {m && !capabilities?.formFill && <a className="btn" href={job.applyUrl} target="_blank" rel="noreferrer noopener">Apply manually ↗</a>}
        {job.status !== 'Applied' && <button className="btn" onClick={act(async () => { await api(`/jobs/${id}`, 'PATCH', { status: 'Applied' }); })}>Mark as applied</button>}
      </div>
      <p role="status" className="text-sm font-medium">{busy ? 'Working...' : message}</p>

      {m && (
        <section className="card space-y-3">
          <h2>Tailored materials <span className="tag">{m.generator}</span> {m.approvedAt && <span className="tag">approved</span>}</h2>
          {m.warnings.map((w: string) => <p key={w} className="text-sm text-amber-700 dark:text-amber-400">⚠ {w}</p>)}
          <div><h3 className="font-semibold">Summary: changes against your base resume</h3><Diff before={base.summary} after={summary} /></div>
          <label>Edit summary<textarea rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} /></label>
          <div>
            <h3 className="font-semibold">Experience: base order vs tailored</h3>
            {m.experience.map((e: any, i: number) => (
              <div key={i} className="mt-1"><p className="text-sm font-medium">{e.title}, {e.company}</p>
                <Diff before={(base.experience[i]?.bullets ?? []).join('\n')} after={e.bullets.join('\n')} />
              </div>
            ))}
          </div>
          <label>Cover letter<textarea rows={10} value={coverLetter} onChange={(e) => setCoverLetter(e.target.value)} /></label>
          {edited && <button className="btn" onClick={act(async () => { await api(`/jobs/${id}/materials`, 'PUT', { summary, coverLetter }); return 'Saved; approval reset'; })}>Save edits</button>}
          <div>
            <h3 className="font-semibold">Every generated claim: check before approving</h3>
            <ul className="space-y-1 text-sm">{m.claims.map((c: any, i: number) => <li key={i}><span className="tag">{c.section}</span> {c.text} <em className="text-slate-500">(from: {c.source})</em></li>)}</ul>
          </div>
          <div>
            <h3 className="font-semibold">Answers</h3>
            <dl className="text-sm">{m.answers.map((a: any) => <div key={a.question}><dt className="font-medium">{a.question}</dt><dd>{a.answer}</dd></div>)}</dl>
          </div>
          <p className="flex gap-2"><a className="btn" href={`/api/jobs/${id}/resume.pdf`}>Resume PDF</a><a className="btn" href={`/api/jobs/${id}/coverLetter.pdf`}>Cover letter PDF</a></p>
        </section>
      )}

      <section className="card space-y-2">
        <h2>Tracking</h2>
        <label>Notes<textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
        <label className="max-w-64">Follow-up reminder
          <input type="date" defaultValue={job.followUpAt?.slice(0, 10)} onChange={(e) => e.target.value && act(async () => { await api(`/jobs/${id}`, 'PATCH', { followUpAt: new Date(e.target.value).toISOString() }); })()} />
        </label>
        <div className="flex gap-2">
          <button className="btn" onClick={act(async () => { await api(`/jobs/${id}`, 'PATCH', { notes }); })}>Save notes</button>
          <button className="btn" onClick={() => run(async () => { setDraft(await api(`/jobs/${id}/followup`)); })}>Draft follow-up email</button>
        </div>
        {draft && <><textarea aria-label="Follow-up draft" rows={8} readOnly value={`Subject: ${draft.subject}\n\n${draft.body}`} />
          <a className="btn" href={`mailto:?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`}>Open in mail app</a></>}
        <ul className="text-sm">{data.history.map((h: any) => <li key={h.id}>{new Date(h.at).toLocaleString()}: {h.from ? `${h.from} → ` : ''}{h.to}</li>)}</ul>
      </section>
    </>
  );
}
