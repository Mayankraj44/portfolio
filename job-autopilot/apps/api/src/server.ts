import { existsSync } from 'node:fs';
import express, { type ErrorRequestHandler } from 'express';
import { z } from 'zod';
import { adapters } from '@ja/adapters';
import { parseResumeText, STATUSES, type LlmProvider } from '@ja/core';
import { demoRoutes } from './demo';
import { extractText } from './documents';
import { log, ROOT } from './env';
import { UserError, type Service } from './service';

const id = (v: unknown) => z.coerce.number().int().positive().parse(v);

export function createApp(svc: Service, o: { llm: LlmProvider; demo: boolean; origins: string[]; hosts: string[] }) {
  const app = express();
  app.disable('x-powered-by');
  // local app with no login: block DNS rebinding and cross-site requests from pages open in the same browser
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (!o.hosts.includes(req.hostname) || (req.method !== 'GET' && origin && !o.origins.includes(origin))) {
      res.status(403).json({ error: 'Forbidden' });
    } else next();
  });
  if (o.demo) app.use('/demo', demoRoutes());

  const api = express.Router();
  api.use(express.json({ limit: '1mb' }));

  api.get('/meta', (_req, res) => {
    res.json({ demo: o.demo, ai: o.llm.name, sources: Object.values(adapters).map((a) => ({ id: a.id, label: a.label, hint: a.targetHint, ...a.capabilities })) });
  });
  api.get('/stats', async (_req, res) => { res.json(await svc.stats()); });
  api.get('/audit', async (_req, res) => { res.json(await svc.auditLog()); });
  api.get('/profile', async (_req, res) => { res.json(await svc.getProfile()); });
  api.put('/profile', async (req, res) => { res.json(await svc.saveProfile(req.body)); });
  api.post('/profile/resume', express.raw({ type: () => true, limit: '5mb' }), async (req, res) => {
    if (!Buffer.isBuffer(req.body) || !req.body.length) throw new UserError('Empty upload', 400);
    const text = await extractText(req.body);
    if (!text.trim()) throw new UserError('No text found (is this a scanned image?)', 400);
    const base = parseResumeText(text);
    const ai = await o.llm.parseResume?.(text).catch(() => undefined);
    // returned for review; nothing is saved until the user presses Save
    res.json({ ...base, ...ai });
  });

  api.get('/settings', async (_req, res) => { res.json(await svc.getSettings()); });
  api.put('/settings', async (req, res) => { res.json(await svc.saveSettings(req.body)); });
  api.post('/kill', async (req, res) => {
    const { on } = z.object({ on: z.boolean() }).parse(req.body);
    res.json(await svc.saveSettings({ ...(await svc.getSettings()), killSwitch: on }));
  });

  api.get('/jobs', async (_req, res) => { res.json(await svc.listJobs()); });
  api.post('/jobs/fetch', async (_req, res) => { res.json(await svc.fetchAll()); });
  api.post('/jobs/import', async (req, res) => {
    const body = z.object({ url: z.url(), company: z.string().min(1), title: z.string().min(1), location: z.string().default(''), description: z.string().max(50_000) }).parse(req.body);
    res.json(await svc.importManual(body));
  });
  api.get('/jobs/:id', async (req, res) => { res.json(await svc.detail(id(req.params.id))); });
  api.patch('/jobs/:id', async (req, res) => {
    const body = z.object({ status: z.enum(STATUSES).optional(), notes: z.string().max(10_000).optional(), followUpAt: z.iso.datetime().nullable().optional(), clearManual: z.boolean().optional() }).parse(req.body);
    await svc.updateJob(id(req.params.id), body);
    res.json({ ok: true });
  });
  api.post('/jobs/:id/prepare', async (req, res) => { res.json(await svc.prepare(id(req.params.id))); });
  api.put('/jobs/:id/materials', async (req, res) => {
    res.json(await svc.editMaterials(id(req.params.id), z.object({ summary: z.string().max(3000), coverLetter: z.string().max(6000) }).parse(req.body)));
  });
  api.post('/jobs/:id/approve', async (req, res) => { await svc.approve(id(req.params.id)); res.json({ ok: true }); });
  api.post('/jobs/:id/submit', async (req, res) => { res.json(await svc.apply(id(req.params.id), 'user')); });
  api.post('/jobs/:id/assist', async (req, res) => { res.json(await svc.apply(id(req.params.id), 'user', true)); });
  api.get('/jobs/:id/followup', async (req, res) => { res.json(await svc.followUp(id(req.params.id))); });
  api.get('/jobs/:id/:doc.pdf', async (req, res) => {
    const kind = z.enum(['resume', 'coverLetter']).parse(req.params.doc);
    res.type('application/pdf').attachment(`${kind}-${id(req.params.id)}.pdf`).send(await svc.pdf(id(req.params.id), kind));
  });
  api.post('/notify', async (_req, res) => { res.json(await svc.notify()); });
  api.use((_req, res) => { res.status(404).json({ error: 'Not found' }); });
  app.use('/api', api);

  const web = `${ROOT}apps/web/dist`;
  if (existsSync(web)) {
    app.use(express.static(web));
    app.get('/{*path}', (_req, res) => res.sendFile(`${web}/index.html`));
  }

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof z.ZodError) return void res.status(400).json({ error: z.prettifyError(err) });
    const status = err.status ?? 500;
    if (status >= 500) log('error', { name: String(err.name) });
    res.status(status).json({ error: status >= 500 ? 'Internal error' : String(err.message) });
  };
  app.use(onError);
  return app;
}

