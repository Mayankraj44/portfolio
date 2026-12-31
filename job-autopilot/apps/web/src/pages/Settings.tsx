import { MODES, type Mode, type Settings } from '@ja/core/types';
import { useState } from 'react';
import { api, useAction, useLoad } from '../api';
import { clean, Field, ListField } from './fields';

export function SettingsPage() {
  const { data: s, setData, error } = useLoad<Settings>('/settings');
  const { data: meta } = useLoad('/meta');
  const { busy, message, run } = useAction();
  const [companyText, setCompanyText] = useState<string>();
  if (!s || !meta) return <p>{error || 'Loading...'}</p>;
  const set = (patch: Partial<Settings>) => setData({ ...s, ...patch });
  const conf = (id: string) => s.sources[id] ?? { enabled: false, mode: 'review' as Mode, targets: [] };
  const source = (id: string, patch: object) => set({ sources: { ...s.sources, [id]: { ...conf(id), ...patch } } });
  const companies = companyText ?? Object.entries(s.companyModes).map(([c, m]) => `${c}: ${m}`).join('\n');

  const save = () => run(async () => {
    const companyModes = Object.fromEntries(clean(companies.split('\n')).map((line) => {
      const [c, m = ''] = line.split(':').map((x) => x.trim());
      if (!(MODES as readonly string[]).includes(m)) throw new Error(`Company mode line "${line}" must end with ${MODES.join(', ')}`);
      return [c, m];
    }));
    setData(await api('/settings', 'PUT', {
      ...s, companyModes, blockCompanies: clean(s.blockCompanies), blockKeywords: clean(s.blockKeywords), allowCompanies: clean(s.allowCompanies),
      sources: Object.fromEntries(Object.entries(s.sources).map(([k, v]) => [k, { ...v, targets: clean(v.targets) }])),
    }));
    setCompanyText(undefined);
    dispatchEvent(new Event('settings-changed'));
    return 'Saved';
  });

  return (
    <>
      <h1>Settings</h1>
      <section className="card space-y-2">
        <h2>Safety</h2>
        <label className="flex items-center gap-2"><input type="checkbox" checked={s.dryRun} onChange={(e) => (e.target.checked || confirm('Turn off dry run? Approved and auto applications will really be sent.')) && set({ dryRun: e.target.checked })} />Dry run (nothing is sent)</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={s.killSwitch} onChange={(e) => set({ killSwitch: e.target.checked })} />Kill switch</label>
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Daily application cap" type="number" value={s.dailyCap} onChange={(v) => set({ dailyCap: Number(v) })} />
          <Field label="Shortlist score" type="number" value={s.shortlistThreshold} onChange={(v) => set({ shortlistThreshold: Number(v) })} />
          <Field label="Auto-apply score" type="number" value={s.autoThreshold} onChange={(v) => set({ autoThreshold: Number(v) })} />
        </div>
      </section>
      <section className="card space-y-3">
        <h2>Sources</h2>
        {meta.sources.filter((a: any) => a.discovery === 'fetch').map((a: any) => (
          <fieldset key={a.id} className="grid items-start gap-2 md:grid-cols-[14rem_8rem_1fr]">
            <legend className="sr-only">{a.label}</legend>
            <label className="flex items-center gap-2"><input type="checkbox" checked={conf(a.id).enabled} onChange={(e) => source(a.id, { enabled: e.target.checked })} />{a.label}</label>
            <select aria-label={`${a.label} mode`} value={conf(a.id).mode} onChange={(e) => source(a.id, { mode: e.target.value })}>
              {MODES.filter((m) => a.formFill || m === 'review').map((m) => <option key={m}>{m}</option>)}
            </select>
            <textarea aria-label={`${a.label} targets, one per line`} rows={2} placeholder={`${a.hint} (one per line)`} value={conf(a.id).targets.join('\n')} onChange={(e) => source(a.id, { targets: e.target.value.split('\n') })} />
          </fieldset>
        ))}
        <p className="text-sm">LinkedIn, Naukri and Indeed are manual import only (Jobs page).</p>
      </section>
      <section className="card grid gap-3 md:grid-cols-2">
        <Field label="Fetch schedule (cron)" value={s.cron} onChange={(cron) => set({ cron })} />
        <label className="flex items-center gap-2"><input type="checkbox" checked={s.notify} onChange={(e) => set({ notify: e.target.checked })} />Send digests (webhook or Telegram from .env)</label>
        <label>Per-company mode (Company: review | assisted | auto)<textarea rows={4} value={companies} onChange={(e) => setCompanyText(e.target.value)} /></label>
        <ListField label="Allowlist (if set, auto mode only applies here)" value={s.allowCompanies} onChange={(allowCompanies) => set({ allowCompanies })} />
        <ListField label="Blocked companies" value={s.blockCompanies} onChange={(blockCompanies) => set({ blockCompanies })} />
        <ListField label="Blocked keywords" value={s.blockKeywords} onChange={(blockKeywords) => set({ blockKeywords })} />
      </section>
      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 bg-slate-50 py-2 dark:bg-slate-950">
        <button className="btn-primary" disabled={busy} onClick={save}>Save settings</button>
        <button className="btn" disabled={busy} onClick={() => run(async () => { const r = await api('/notify', 'POST'); return r.sent ? 'Digest sent' : r.text ? `Not sent (no channel configured). Preview:\n${r.text}` : 'Nothing new to report'; })}>Send digest now</button>
        <span role="status" className="text-sm whitespace-pre-wrap">{message}</span>
      </div>
    </>
  );
}
