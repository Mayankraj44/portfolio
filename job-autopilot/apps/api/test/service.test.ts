import { describe, expect, it, vi } from 'vitest';
import { fixtureFetcher } from '@ja/adapters/demo';
import { heuristicProvider, type LlmProvider } from '@ja/core';
import { openDb } from '../src/db';
import { seed } from '../src/demo';
import { createCipher } from '../src/env';
import type { Filler, FillRequest } from '../src/filler';
import { createService } from '../src/service';

process.env.QUIET = '1';

async function setup(llm: LlmProvider = heuristicProvider) {
  let behaviour: 'ok' | 'crash' = 'ok';
  const filler = vi.fn(async (r: FillRequest) => {
    if (r.action === 'dry_run') return { outcome: 'dry_run' as const, detail: '', fields: {}, clicked: false };
    await r.beforeClick();
    if (behaviour === 'crash') throw new Error('browser died');
    return { outcome: 'submitted' as const, detail: '', fields: {}, clicked: true };
  });
  const svc = createService({ db: openDb(':memory:'), cipher: createCipher('a'.repeat(64)), llm, fetcher: fixtureFetcher, filler: filler as Filler });
  await seed(svc);
  const job = (await svc.listJobs()).find((j) => j.source === 'greenhouse')!;
  const live = async () => svc.saveSettings({ ...(await svc.getSettings()), dryRun: false });
  return { svc, filler, job, live, crash: () => { behaviour = 'crash'; } };
}

describe('apply pipeline', () => {
  it('requires approval, and editing revokes it', async () => {
    const { svc, job, live, filler } = await setup();
    await live();
    await svc.prepare(job.id);
    await svc.approve(job.id);
    await svc.editMaterials(job.id, { summary: 'mine', coverLetter: 'mine' });
    await expect(svc.apply(job.id, 'user')).rejects.toThrow('Approve');
    expect(filler).not.toHaveBeenCalled();
  });

  it('does not double submit under concurrency', async () => {
    const { svc, job, live, filler } = await setup();
    await live();
    await svc.prepare(job.id);
    await svc.approve(job.id);
    const r = await Promise.allSettled([svc.apply(job.id, 'user'), svc.apply(job.id, 'user')]);
    expect(r.map((x) => x.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(filler).toHaveBeenCalledTimes(1);
  });

  it('never retries an unconfirmed submission', async () => {
    const { svc, job, live, crash, filler } = await setup();
    await live();
    await svc.prepare(job.id);
    await svc.approve(job.id);
    crash();
    expect((await svc.apply(job.id, 'user')).outcome).toBe('manual');
    await svc.updateJob(job.id, { clearManual: true });
    await expect(svc.apply(job.id, 'user')).rejects.toThrow('manual');
    expect(filler).toHaveBeenCalledTimes(1);
  });

  it('falls back to the template when the LLM fails, and rejects invented facts', async () => {
    const failing: LlmProvider = { name: 'mock', rationale: async () => 'r', draft: async () => { throw new Error('boom'); } };
    const a = await setup(failing);
    expect((await a.svc.prepare(a.job.id))!.generator).toBe('template');
    const lying: LlmProvider = { name: 'mock', rationale: async () => 'r', draft: async () => ({ summary: 'Kubernetes expert', coverLetter: 'Hi', bullets: [], generator: 'mock' }) };
    const b = await setup(lying);
    const m = (await b.svc.prepare(b.job.id))!;
    expect(m.summary).not.toContain('Kubernetes');
    expect(m.warnings[0]).toContain('Kubernetes');
  });

  it('sends a digest through the configured webhook', async () => {
    const { svc } = await setup();
    process.env.NOTIFY_WEBHOOK_URL = 'https://hooks.example/x';
    const send = vi.fn(async () => new Response('ok'));
    expect((await svc.notify(send as typeof fetch)).sent).toBe(true);
    expect(send).toHaveBeenCalledOnce();
    delete process.env.NOTIFY_WEBHOOK_URL;
  });
});
