import type { Profile } from '@ja/core/types';
import { api, useAction, useLoad } from '../api';
import { clean, Field, ListField } from './fields';

export function ProfilePage() {
  const { data: p, setData, error } = useLoad<Profile>('/profile');
  const { busy, message, run } = useAction();
  if (!p) return <p>{error || 'Loading...'}</p>;
  const set = (patch: Partial<Profile>) => setData({ ...p, ...patch });
  const job = (i: number, patch: Partial<Profile['experience'][number]>) => set({ experience: p.experience.map((e, n) => (n === i ? { ...e, ...patch } : e)) });
  const answer = (i: number, patch: Partial<Profile['answers'][number]>) => set({ answers: p.answers.map((a, n) => (n === i ? { ...a, ...patch } : a)) });

  const upload = (file?: File) => file && run(async () => {
    const parsed = await api<Partial<Profile>>('/profile/resume', 'POST', file);
    set({ ...parsed, links: { ...p.links, ...parsed.links } });
    return 'Parsed. Check every field, then Save.';
  });
  const save = () => run(async () => {
    setData(await api('/profile', 'PUT', {
      ...p, skills: clean(p.skills), targetTitles: clean(p.targetTitles), locations: clean(p.locations), education: clean(p.education),
      experience: p.experience.map((e) => ({ ...e, bullets: clean(e.bullets) })), answers: p.answers.filter((a) => a.question.trim()),
    }));
    return 'Saved; jobs rescored';
  });

  return (
    <>
      <h1>Profile</h1>
      <label className="card">Upload resume (PDF or DOCX) to fill this form<input type="file" accept=".pdf,.docx" onChange={(e) => upload(e.target.files?.[0])} /></label>
      <div className="card grid gap-3 md:grid-cols-2">
        <Field label="Name" value={p.name} onChange={(name) => set({ name })} />
        <Field label="Email" type="email" value={p.email} onChange={(email) => set({ email })} />
        <Field label="Phone" value={p.phone} onChange={(phone) => set({ phone })} />
        <Field label="Headline" value={p.headline} onChange={(headline) => set({ headline })} />
        {(['linkedin', 'github', 'website'] as const).map((k) => <Field key={k} label={k} value={p.links[k]} onChange={(v) => set({ links: { ...p.links, [k]: v } })} />)}
        <Field label="Years of experience" type="number" value={p.yearsExperience} onChange={(v) => set({ yearsExperience: Number(v) })} />
        <Field label="Salary floor (annual)" type="number" value={p.salaryFloor} onChange={(v) => set({ salaryFloor: Number(v) })} />
        <Field label="Salary currency" value={p.salaryCurrency} onChange={(salaryCurrency) => set({ salaryCurrency })} />
        <Field label="Notice period" value={p.noticePeriod} onChange={(noticePeriod) => set({ noticePeriod })} />
        <Field label="Work authorization" value={p.workAuthorization} onChange={(workAuthorization) => set({ workAuthorization })} />
        <label className="flex items-center gap-2"><input type="checkbox" checked={p.remoteOk} onChange={(e) => set({ remoteOk: e.target.checked })} />Open to remote</label>
        <label className="md:col-span-2">Summary<textarea rows={3} value={p.summary} onChange={(e) => set({ summary: e.target.value })} /></label>
        <ListField label="Skills" rows={6} value={p.skills} onChange={(skills) => set({ skills })} />
        <ListField label="Target titles" rows={6} value={p.targetTitles} onChange={(targetTitles) => set({ targetTitles })} />
        <ListField label="Preferred locations" value={p.locations} onChange={(locations) => set({ locations })} />
        <ListField label="Education" value={p.education} onChange={(education) => set({ education })} />
      </div>

      <section className="card space-y-4">
        <h2>Experience</h2>
        {p.experience.map((e, i) => (
          <fieldset key={i} className="grid gap-2 md:grid-cols-4">
            <legend className="sr-only">Role {i + 1}</legend>
            {(['title', 'company', 'start', 'end'] as const).map((k) => <Field key={k} label={k} value={e[k]} onChange={(v) => job(i, { [k]: v })} />)}
            <div className="md:col-span-4"><ListField label="Bullets" value={e.bullets} onChange={(bullets) => job(i, { bullets })} /></div>
            <button className="btn w-fit" onClick={() => set({ experience: p.experience.filter((_, n) => n !== i) })}>Remove role</button>
          </fieldset>
        ))}
        <button className="btn" onClick={() => set({ experience: [...p.experience, { title: '', company: '', start: '', end: '', bullets: [] }] })}>Add role</button>
      </section>

      <section className="card space-y-2">
        <h2>Application answers</h2>
        <p className="text-sm">Use the form&apos;s exact question wording. Work authorisation, sponsorship, salary and relocation are never guessed.</p>
        {p.answers.map((a, i) => (
          <div key={i} className="grid gap-2 md:grid-cols-2">
            <Field label="Question" value={a.question} onChange={(question) => answer(i, { question })} />
            <Field label="Answer" value={a.answer} onChange={(v) => answer(i, { answer: v })} />
          </div>
        ))}
        <button className="btn" onClick={() => set({ answers: [...p.answers, { question: '', answer: '' }] })}>Add answer</button>
      </section>
      <div className="sticky bottom-0 flex items-center gap-3 bg-slate-50 py-2 dark:bg-slate-950">
        <button className="btn-primary" disabled={busy} onClick={save}>Save profile</button><span role="status" className="text-sm">{message}</span>
      </div>
    </>
  );
}
