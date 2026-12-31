import { and, desc, eq, gte, inArray, lte } from 'drizzle-orm';
import cron from 'node-cron';
import { adapters, type createHttp } from '@ja/adapters';
import {
  blockedReason, buildMaterials, canTransition, decideSubmission, effectiveMode, heuristicProvider, jobHash, profileSchema,
  scoreJob, settingsSchema, type Fetcher, type LlmProvider, type Materials, type NormalizedJob, type Profile, type Settings, type Status,
} from '@ja/core';
import { audit, history, jobs, kv, materials, submissions, tasks, type Db } from './db';
import { renderPdf } from './documents';
import { log, type Cipher } from './env';
import type { Filler } from './filler';

export interface Deps {
  db: Db;
  cipher: Cipher;
  llm: LlmProvider;
  fetcher: Fetcher;
  filler: Filler;
  /** lets demo mode point apply links at the bundled local form */
  rewrite?: (j: NormalizedJob) => NormalizedJob;
}
export type Http = ReturnType<typeof createHttp>;
export class UserError extends Error { constructor(message: string, readonly status = 409) { super(message); } }

const now = () => new Date().toISOString();
const startOfDay = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); };

export function createService(d: Deps) {
  const { db, cipher } = d;

  async function getKv(key: string) { return (await db.select().from(kv).where(eq(kv.key, key)))[0]?.value; }
  async function setKv(key: string, value: string) {
    await db.insert(kv).values({ key, value }).onConflictDoUpdate({ target: kv.key, set: { value } });
  }
  async function record(kind: string, source: string, target: string, detail: unknown = '') {
    await db.insert(audit).values({ at: now(), kind, source, target, detail: cipher.seal(detail) });
  }

  const getSettings = async (): Promise<Settings> => settingsSchema.parse(JSON.parse((await getKv('settings')) ?? '{}'));
  async function saveSettings(input: unknown) {
    const s = settingsSchema.parse(input);
    if (!cron.validate(s.cron)) throw new UserError('Invalid cron expression', 400);
    await setKv('settings', JSON.stringify(s));
    await record('settings', 'user', 'settings', { dryRun: s.dryRun, killSwitch: s.killSwitch, dailyCap: s.dailyCap });
    return s;
  }
  const getProfile = async (): Promise<Profile> => {
    const v = await getKv('profile');
    return profileSchema.parse(v ? cipher.open(v) : {});
  };
  async function saveProfile(input: unknown) {
    const p = profileSchema.parse(input);
    await setKv('profile', cipher.seal(p));
    await rescore();
    return p;
  }

  async function getJob(id: number) {
    const job = (await db.select().from(jobs).where(eq(jobs.id, id)))[0];
    if (!job) throw new UserError('Job not found', 404);
    return job;
  }
  type Row = Awaited<ReturnType<typeof getJob>>;
  const asNormalized = (j: Row): NormalizedJob => ({ ...j, salaryMin: j.salaryMin ?? undefined, salaryMax: j.salaryMax ?? undefined, currency: j.currency ?? undefined, postedAt: j.postedAt ?? undefined });

  async function setStatus(job: Row, to: Status) {
    if (job.status === to) return;
    if (!canTransition(job.status, to)) throw new UserError(`Cannot move from ${job.status} to ${to}`);
    await db.update(jobs).set({ status: to, ...(to === 'Applied' ? { manualReason: null, followUpAt: new Date(Date.now() + 7 * 864e5).toISOString() } : {}) }).where(eq(jobs.id, job.id));
    await db.insert(history).values({ jobId: job.id, from: job.status, to, at: now() });
    job.status = to;
  }

  async function rescore() {
    const [profile, settings] = [await getProfile(), await getSettings()];
    for (const j of await db.select().from(jobs).where(inArray(jobs.status, ['Discovered', 'Shortlisted']))) {
      const match = scoreJob(asNormalized(j), profile, settings);
      await db.update(jobs).set({ score: match.score, match }).where(eq(jobs.id, j.id));
      await setStatus(j, match.score >= settings.shortlistThreshold && !match.dealBreakers.length ? 'Shortlisted' : 'Discovered');
    }
  }

  /** returns 'new' | 'updated' | 'duplicate' | 'skipped' */
  async function addJob(input: NormalizedJob, profile: Profile, settings: Settings, keepIrrelevant = false) {
    const n = d.rewrite?.(input) ?? input;
    if (blockedReason(n, settings)) return 'skipped';
    const match = scoreJob(n, profile, settings);
    if (!keepIrrelevant && profile.targetTitles.length && match.breakdown.title < 10 && match.matchedSkills.length < 2) return 'skipped';
    const hash = jobHash(n);
    const same = (await db.select().from(jobs).where(and(eq(jobs.source, n.source), eq(jobs.externalId, n.externalId))))[0];
    if ((await db.select({ id: jobs.id }).from(jobs).where(eq(jobs.hash, hash)))[0]) return 'duplicate';
    if (same) {
      await db.update(jobs).set({ ...n, hash, score: match.score, match }).where(eq(jobs.id, same.id));
      // the posting changed, so any earlier approval no longer applies
      await db.update(materials).set({ approvedAt: null }).where(eq(materials.jobId, same.id));
      return 'updated';
    }
    const status: Status = match.score >= settings.shortlistThreshold && !match.dealBreakers.length ? 'Shortlisted' : 'Discovered';
    if (status === 'Shortlisted') match.rationale = await d.llm.rationale(n, profile, match).catch(() => match.rationale);
    const [row] = await db.insert(jobs).values({ ...n, hash, score: match.score, match, status, discoveredAt: now() }).returning({ id: jobs.id });
    await db.insert(history).values({ jobId: row!.id, to: status, at: now() });
    return 'new';
  }

  async function fetchSource(source: string) {
    const settings = await getSettings();
    const conf = settings.sources[source];
    const adapter = adapters[source];
    if (!adapter || !conf?.enabled) return { added: 0, errors: [] as string[] };
    const profile = await getProfile();
    let added = 0;
    const errors: string[] = [];
    for (const target of conf.targets) {
      try {
        for (const raw of await adapter.fetchJobs(target, d.fetcher)) {
          const n = adapter.normalize(raw, target);
          if (n && (await addJob(n, profile, settings)) === 'new') added++;
        }
      } catch (e) {
        errors.push(`${source}/${target}: ${(e as Error).message}`);
        await record('fetch_error', source, target, (e as Error).message);
      }
    }
    await record('ingest', source, conf.targets.join(', '), { added });
    log('ingest', { source, added, errors: errors.length });
    await queueAuto();
    return { added, errors };
  }

  async function fetchAll() {
    const results = { added: 0, errors: [] as string[] };
    for (const source of Object.keys((await getSettings()).sources)) {
      const r = await fetchSource(source);
      results.added += r.added;
      results.errors.push(...r.errors);
    }
    return results;
  }

  async function importManual(input: unknown) {
    const n = adapters.manual!.normalize(input, '');
    if (!n) throw new UserError('Provide an http(s) URL, company and title', 400);
    return { result: await addJob(n, await getProfile(), await getSettings(), true) };
  }

  const getMaterials = async (jobId: number) => {
    const row = (await db.select().from(materials).where(eq(materials.jobId, jobId)))[0];
    return row ? { ...cipher.open<Materials>(row.data), approvedAt: row.approvedAt } : null;
  };
  async function storeMaterials(jobId: number, m: Materials) {
    const data = { data: cipher.seal(m), createdAt: now(), approvedAt: null };
    await db.insert(materials).values({ jobId, ...data }).onConflictDoUpdate({ target: materials.jobId, set: data });
  }

  async function prepare(id: number, provider: LlmProvider = d.llm) {
    const [job, profile, settings] = [await getJob(id), await getProfile(), await getSettings()];
    if (!profile.name || !profile.email) throw new UserError('Add your name and email on the Profile page first');
    const n = asNormalized(job);
    const match = scoreJob(n, profile, settings);
    let draft, warning = '';
    try {
      draft = await provider.draft(n, profile, match);
    } catch (e) {
      warning = `AI drafting failed (${(e as Error).message}); used the offline template`;
      draft = await heuristicProvider.draft(n, profile, match);
    }
    const m = buildMaterials(n, profile, match, draft);
    if (warning) m.warnings.push(warning);
    await storeMaterials(id, m);
    if (['Discovered', 'Shortlisted'].includes(job.status)) await setStatus(job, 'Prepared');
    return getMaterials(id);
  }

  /** the user's own edits; approval must be given again */
  async function editMaterials(id: number, patch: { summary: string; coverLetter: string }) {
    const m = await getMaterials(id);
    if (!m) throw new UserError('Prepare the application first');
    const { approvedAt: _, ...rest } = m;
    const claims = rest.claims.map((c) => c.section === 'summary' ? { ...c, text: patch.summary, source: 'edited by you' }
      : c.section === 'coverLetter' ? { ...c, text: patch.coverLetter, source: 'edited by you' } : c);
    await storeMaterials(id, { ...rest, ...patch, claims });
    return getMaterials(id);
  }

  async function approve(id: number) {
    if (!(await getMaterials(id))) throw new UserError('Prepare the application first');
    await db.update(materials).set({ approvedAt: now() }).where(eq(materials.jobId, id));
    await record('approve', 'user', `job:${id}`);
  }

  async function pdf(id: number, kind: 'resume' | 'coverLetter') {
    const m = await getMaterials(id);
    if (!m) throw new UserError('Prepare the application first', 404);
    return renderPdf(await getProfile(), m, kind);
  }

  const submittedToday = async () => (await db.select().from(submissions)
    .where(and(gte(submissions.at, startOfDay()), inArray(submissions.outcome, ['submitted', 'pending', 'unknown'])))).length;

  let queue: Promise<unknown> = Promise.resolve();
  /** one browser submission at a time, so the cap and duplicate checks cannot race */
  const exclusive = <T>(fn: () => Promise<T>): Promise<T> => {
    const next = queue.then(fn, fn);
    queue = next.catch(() => {});
    return next;
  };

  const apply = (id: number, trigger: 'user' | 'auto', assisted = false) => exclusive(async () => {
    const [job, profile, settings, m] = [await getJob(id), await getProfile(), await getSettings(), await getMaterials(id)];
    if (!m) throw new UserError('Prepare the application first');
    const adapter = adapters[job.source];
    const canFormFill = !!(adapter?.capabilities.formFill || adapter?.apply);
    let action: 'submit' | 'dry_run' | 'assisted';
    if (assisted) {
      if (!canFormFill) return { outcome: 'manual' as const, detail: 'Automation is not used for this source. Open the job link and apply there.', url: job.applyUrl };
      if (['Applied', 'Interview', 'Offer'].includes(job.status)) throw new UserError(`Job is already ${job.status}`);
      action = 'assisted';
    } else {
      // a live attempt that was never confirmed must be checked by hand, not repeated
      const unresolved = (await db.select().from(submissions).where(and(eq(submissions.jobId, id), inArray(submissions.outcome, ['pending', 'unknown']))))[0];
      const decision = decideSubmission({
        settings, trigger, mode: effectiveMode(settings, job.source, job.company), status: job.status, company: job.company, score: job.score,
        dealBreakers: job.match.dealBreakers, approved: !!m.approvedAt, submittedToday: await submittedToday(), canFormFill,
        needsManual: !!unresolved || (trigger === 'auto' && !!job.manualReason),
      });
      if (trigger === 'auto' && m.generator !== 'template') throw new UserError('Auto mode only sends template materials built from your profile text');
      if (decision.action === 'block') {
        await record('submit_blocked', job.source, job.applyUrl, decision.reason);
        throw new UserError(decision.reason);
      }
      action = decision.action;
    }

    const resume = await renderPdf(profile, m, 'resume');
    let submissionId: number | undefined;
    const beforeSend = async () => {
      const [row] = await db.insert(submissions).values({ jobId: id, at: now(), trigger, url: job.applyUrl, outcome: 'pending', payload: cipher.seal({ coverLetter: m.coverLetter, summary: m.summary }) }).returning({ id: submissions.id });
      submissionId = row!.id;
    };
    let result;
    try {
      if (adapter?.apply && action !== 'assisted') {
        // a source with a public application API is preferred over driving its form
        const fields = { name: profile.name, email: profile.email, phone: profile.phone, coverLetter: m.coverLetter };
        if (action === 'dry_run') result = { outcome: 'dry_run' as const, detail: 'Would send through the application API', fields, clicked: false };
        else {
          await beforeSend();
          result = { ...(await adapter.apply({ job: asNormalized(job), fields, resume })), fields, clicked: true };
        }
      } else {
        result = await d.filler({
          job: asNormalized(job), profile, coverLetter: m.coverLetter, resume, action, beforeClick: beforeSend,
          isKilled: async () => { const s = await getSettings(); return s.killSwitch || (action === 'submit' && s.dryRun); },
        });
      }
    } catch (e) {
      result = { outcome: 'manual' as const, detail: `Browser automation failed: ${(e as Error).message.split('\n')[0]}`, fields: {}, clicked: !!submissionId };
    }
    const outcome = result.outcome === 'manual' && result.clicked ? 'unknown' : result.outcome;
    const payload = cipher.seal({ fields: result.fields, coverLetter: m.coverLetter, resumeSummary: m.summary, detail: result.detail });
    if (submissionId) await db.update(submissions).set({ outcome, payload }).where(eq(submissions.id, submissionId));
    else await db.insert(submissions).values({ jobId: id, at: now(), trigger, url: job.applyUrl, outcome: action === 'assisted' ? 'assisted' : outcome, payload });
    await record(`submit_${action === 'assisted' ? 'assisted' : outcome}`, job.source, job.applyUrl, { jobId: id, fields: result.fields, detail: result.detail });
    log('apply', { jobId: id, action, outcome });

    if (result.outcome === 'submitted') await setStatus(job, 'Applied');
    else if (result.outcome === 'manual' && action !== 'assisted') await db.update(jobs).set({ manualReason: result.detail }).where(eq(jobs.id, id));
    return { outcome: result.outcome, detail: result.detail, url: job.applyUrl };
  });

  async function enqueue(type: string, payload: object, delayMs = 0) {
    await db.insert(tasks).values({ type, payload: JSON.stringify(payload), runAt: new Date(Date.now() + delayMs).toISOString(), status: 'queued', attempts: 0 });
  }

  async function queueAuto() {
    const settings = await getSettings();
    if (settings.killSwitch) return;
    const queued = new Set((await db.select().from(tasks).where(and(eq(tasks.type, 'auto_apply'), inArray(tasks.status, ['queued', 'running', 'failed'])))).map((t) => t.payload));
    // dry runs don't count once live submission is switched on
    const tried = new Set((await db.select().from(submissions)).filter((x) => settings.dryRun || x.outcome !== 'dry_run').map((x) => x.jobId));
    let delay = 0;
    for (const j of await db.select().from(jobs).where(and(eq(jobs.status, 'Shortlisted'), gte(jobs.score, settings.autoThreshold)))) {
      const payload = { jobId: j.id };
      if (effectiveMode(settings, j.source, j.company) !== 'auto' || !adapters[j.source]?.capabilities.formFill
        || j.match.dealBreakers.length || j.manualReason || tried.has(j.id) || queued.has(JSON.stringify(payload))) continue;
      delay += 60_000 + Math.random() * 8 * 60_000; // spaced, human-paced
      await enqueue('auto_apply', payload, delay);
    }
  }

  async function runAuto(jobId: number) {
    const m = await getMaterials(jobId);
    if (m?.generator !== 'template') await prepare(jobId, heuristicProvider);
    return apply(jobId, 'auto');
  }

  /** process one due task; fetches retry with backoff, submissions never retry */
  async function runDueTask() {
    const t = (await db.select().from(tasks).where(and(eq(tasks.status, 'queued'), lte(tasks.runAt, now()))).orderBy(tasks.runAt).limit(1))[0];
    if (!t) return false;
    await db.update(tasks).set({ status: 'running', attempts: t.attempts + 1 }).where(eq(tasks.id, t.id));
    const payload = JSON.parse(t.payload);
    try {
      if (t.type === 'fetch') {
        const r = await fetchSource(payload.source);
        if (r.errors.length) throw new Error(r.errors.join('; '));
      } else if (t.type === 'auto_apply') await runAuto(payload.jobId);
      else if (t.type === 'digest') await notify();
      await db.update(tasks).set({ status: 'done', error: null }).where(eq(tasks.id, t.id));
    } catch (e) {
      const retry = t.type !== 'auto_apply' && t.attempts < 2;
      await db.update(tasks).set({ status: retry ? 'queued' : 'failed', error: (e as Error).message, runAt: new Date(Date.now() + 2 ** t.attempts * 60_000).toISOString() }).where(eq(tasks.id, t.id));
    }
    return true;
  }

  async function recover() {
    await db.update(tasks).set({ status: 'queued' }).where(and(eq(tasks.status, 'running'), inArray(tasks.type, ['fetch', 'digest'])));
    await db.update(tasks).set({ status: 'failed', error: 'interrupted' }).where(eq(tasks.status, 'running'));
    await db.update(submissions).set({ outcome: 'unknown' }).where(eq(submissions.outcome, 'pending'));
  }

  async function digest() {
    const last = (await getKv('lastDigest')) ?? '1970';
    const fresh = await db.select().from(jobs).where(and(eq(jobs.status, 'Shortlisted'), gte(jobs.discoveredAt, last))).orderBy(desc(jobs.score)).limit(5);
    const all = await db.select().from(jobs);
    const manual = all.filter((j) => j.manualReason && !['Applied', 'Rejected'].includes(j.status)).length;
    const due = all.filter((j) => j.followUpAt && j.followUpAt <= now() && j.status === 'Applied').length;
    const review = all.filter((j) => j.status === 'Prepared').length;
    if (!fresh.length && !manual && !due && !review) return null;
    return ['Job Autopilot digest', ...fresh.map((j) => `${j.score}  ${j.title} - ${j.company}  ${j.url}`),
      review && `${review} prepared application(s) to review`, manual && `${manual} job(s) need manual action`, due && `${due} follow-up(s) due`].filter(Boolean).join('\n');
  }

  async function notify(send: typeof fetch = fetch) {
    const text = await digest();
    const { NOTIFY_WEBHOOK_URL: hook, TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chat } = process.env;
    if (!text || !(await getSettings()).notify || !(hook || (token && chat))) return { sent: false, text };
    const [url, body] = hook ? [hook, { text }] : [`https://api.telegram.org/bot${token}/sendMessage`, { chat_id: chat, text }];
    const res = await send(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error(`Notification failed with HTTP ${res.status}`);
    await setKv('lastDigest', now());
    await record('notify', hook ? 'webhook' : 'telegram', 'digest', text);
    return { sent: true, text };
  }

  async function detail(id: number) {
    const job = await getJob(id);
    const profile = await getProfile();
    return {
      job: { ...job, notes: job.notes ? cipher.open<string>(job.notes) : '' },
      mode: effectiveMode(await getSettings(), job.source, job.company),
      capabilities: adapters[job.source]?.capabilities,
      materials: await getMaterials(id),
      base: { summary: profile.summary, experience: profile.experience },
      history: await db.select().from(history).where(eq(history.jobId, id)),
    };
  }

  async function updateJob(id: number, patch: { status?: Status; notes?: string; followUpAt?: string | null; clearManual?: boolean }) {
    const job = await getJob(id);
    if (patch.status) await setStatus(job, patch.status);
    const set = {
      ...(patch.notes !== undefined ? { notes: cipher.seal(patch.notes) } : {}),
      ...(patch.followUpAt !== undefined ? { followUpAt: patch.followUpAt } : {}),
      ...(patch.clearManual ? { manualReason: null } : {}),
    };
    if (Object.keys(set).length) await db.update(jobs).set(set).where(eq(jobs.id, id));
  }

  async function followUp(id: number) {
    const [job, profile] = [await getJob(id), await getProfile()];
    return {
      subject: `Following up: ${job.title} application`,
      body: `Hi ${job.company} team,\n\nI applied for the ${job.title} role and wanted to check on the status of my application. I remain interested and am happy to share anything else that helps.\n\nThanks,\n${profile.name}\n${profile.email}`,
    };
  }

  async function stats() {
    const all = await db.select().from(jobs);
    const moves = await db.select().from(history);
    const applied = new Set(moves.filter((h) => h.to === 'Applied').map((h) => h.jobId));
    const responded = new Set(moves.filter((h) => applied.has(h.jobId) && ['Interview', 'Offer', 'Rejected'].includes(h.to)).map((h) => h.jobId));
    const today = startOfDay();
    const count = (keys: string[]) => Object.entries(keys.reduce<Record<string, number>>((m, k) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {}));
    const days = Array.from({ length: 14 }, (_, i) => new Date(Date.now() - (13 - i) * 864e5).toLocaleDateString('en-CA'));
    const appliedDays = moves.filter((h) => h.to === 'Applied').map((h) => new Date(h.at).toLocaleDateString('en-CA'));
    return {
      newToday: all.filter((j) => j.discoveredAt >= today).length,
      applied: applied.size,
      responseRate: applied.size ? Math.round((100 * responded.size) / applied.size) : 0,
      averageScore: all.length ? Math.round(all.reduce((s, j) => s + j.score, 0) / all.length) : 0,
      needsManual: all.filter((j) => j.manualReason).length,
      followUpsDue: all.filter((j) => j.followUpAt && j.followUpAt <= now() && j.status === 'Applied').length,
      sources: count(all.map((j) => j.source)).sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value })),
      statuses: count(all.map((j) => j.status)).map(([label, value]) => ({ label, value })),
      perDay: days.map((day) => ({ label: day.slice(5), value: appliedDays.filter((a) => a === day).length })),
    };
  }

  const listJobs = async () => (await db.select().from(jobs).orderBy(desc(jobs.score))).map(({ description: _d, notes: _n, hash: _h, ...j }) => j);
  const auditLog = async () => (await db.select().from(audit).orderBy(desc(audit.id)).limit(200)).map((a) => ({ ...a, detail: cipher.open(a.detail) }));

  return {
    getSettings, saveSettings, getProfile, saveProfile, listJobs, detail, updateJob, importManual, fetchSource, fetchAll, prepare,
    editMaterials, approve, pdf, apply, enqueue, queueAuto, runAuto, runDueTask, recover, notify, followUp, stats, auditLog, record,
  };
}
export type Service = ReturnType<typeof createService>;
