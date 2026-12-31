import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { start } from './app';

process.env.QUIET = '1';
process.env.HEADLESS = '1';
const port = 3999;
const base = `http://127.0.0.1:${port}/api`;
const app = await start({ demo: true, port, dataDir: mkdtempSync(join(tmpdir(), 'ja-e2e-')), delayMs: [0, 0] });

async function call(method: string, path: string, body?: unknown, expect = 200): Promise<any> {
  const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
  assert.equal(res.status, expect, `${method} ${path}: ${JSON.stringify(data).slice(0, 300)}`);
  return data;
}
const step = (s: string) => console.log(`ok  ${s}`);

try {
  const jobs = await call('GET', '/jobs');
  assert.ok(jobs.length >= 6);
  assert.ok(!jobs.some((j: any) => j.title.includes('Data Scientist')));
  assert.equal((await call('POST', '/jobs/fetch')).added, 0);
  step(`fetched, filtered and deduplicated ${jobs.length} jobs`);
  const by = (source: string) => jobs.find((j: any) => j.source === source);
  const gh = by('greenhouse'), lever = by('lever'), ashby = by('ashby');
  assert.equal(gh.status, 'Shortlisted');

  const m = await call('POST', `/jobs/${gh.id}/prepare`);
  assert.ok(m.claims.length && m.coverLetter.includes('Nimbus Labs'));
  const pdf = await call('GET', `/jobs/${gh.id}/resume.pdf`);
  assert.equal(pdf.subarray(0, 4).toString(), '%PDF');
  const parsed = await fetch(`${base}/profile/resume`, { method: 'POST', headers: { 'content-type': 'application/pdf' }, body: pdf }).then((r) => r.json() as any);
  assert.ok(parsed.skills.includes('React'));
  step('scored, tailored, exported PDF and parsed it back');

  await call('POST', `/jobs/${gh.id}/submit`, {}, 409);
  await call('POST', `/jobs/${gh.id}/approve`, {});
  const dry = await call('POST', `/jobs/${gh.id}/submit`, {});
  assert.equal(dry.outcome, 'dry_run', dry.detail);
  step('unapproved submit blocked; approved submit is a dry run by default');

  await call('POST', '/kill', { on: true });
  await call('POST', `/jobs/${gh.id}/submit`, {}, 409);
  await call('POST', '/kill', { on: false });
  step('kill switch blocks submission');

  await call('PUT', '/settings', { ...(await call('GET', '/settings')), dryRun: false });
  const live = await call('POST', `/jobs/${gh.id}/submit`, {});
  assert.equal(live.outcome, 'submitted', live.detail);
  await call('POST', `/jobs/${gh.id}/submit`, {}, 409);
  step('submitted to the local demo form once; repeat blocked');

  await call('POST', `/jobs/${lever.id}/prepare`);
  await call('POST', `/jobs/${lever.id}/approve`, {});
  const captcha = await call('POST', `/jobs/${lever.id}/submit`, {});
  assert.equal(captcha.outcome, 'manual');
  assert.match((await call('GET', `/jobs/${lever.id}`)).job.manualReason, /CAPTCHA/);
  step('CAPTCHA page paused as needs manual action');

  const workable = by('workable');
  await call('POST', `/jobs/${workable.id}/prepare`);
  const assisted = await call('POST', `/jobs/${workable.id}/assist`, {});
  assert.match(assisted.detail, /Prefilled/);
  assert.notEqual((await call('GET', `/jobs/${workable.id}`)).job.status, 'Applied');
  step('assisted mode prefilled and stopped before submit');

  const settings = await call('GET', '/settings');
  await call('PUT', '/settings', { ...settings, autoThreshold: 50, companyModes: { Kite: 'auto' } });
  const auto = await app.svc.runAuto(ashby.id);
  assert.equal(auto.outcome, 'submitted', auto.detail);
  step('auto mode submitted an above-threshold job');

  await call('PATCH', `/jobs/${gh.id}`, { status: 'Interview', notes: 'call booked' });
  const stats = await call('GET', '/stats');
  assert.equal(stats.applied, 2);
  assert.equal(stats.responseRate, 50);
  assert.ok((await call('GET', `/jobs/${gh.id}/followup`)).body.includes('Nimbus'));
  assert.ok((await call('GET', '/audit')).some((a: any) => a.kind === 'submit_submitted'));
  const cross = await fetch(`${base}/kill`, { method: 'POST', headers: { origin: 'https://evil.example', 'content-type': 'application/json' }, body: '{"on":false}' });
  assert.equal(cross.status, 403);
  step('tracker, stats, audit log and cross-origin protection');
  console.log('E2E passed');
} finally {
  await app.close();
}
