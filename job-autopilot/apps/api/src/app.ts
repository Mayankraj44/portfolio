import { adapters, createHttp } from '@ja/adapters';
import { fixtureFetcher } from '@ja/adapters/demo';
import { openDb } from './db';
import { selectProvider } from './claude';
import { demoRewrite, seed } from './demo';
import { createCipher, loadEnv, ROOT } from './env';
import { createFiller } from './filler';
import { createApp } from './server';
import { createService } from './service';

export async function start(o: { demo: boolean; port: number; dataDir?: string; delayMs?: [number, number] }) {
  loadEnv();
  const { demo, port } = o;
  const db = openDb(`${o.dataDir ?? `${ROOT}data${demo ? '/demo' : ''}`}/app.db`);
  const cipher = createCipher(process.env.ENCRYPTION_KEY!);
  let audit: (source: string, url: string, status: number | string) => void = () => {};
  const http = createHttp({ onAudit: (e) => audit(e.source, e.url, e.status) });
  const filler = createFiller({ robotsAllowed: demo ? async () => true : http.allowed, allowLocal: demo, delayMs: o.delayMs });
  const llm = selectProvider(demo);
  const svc = createService({
    db, cipher, llm, filler,
    fetcher: demo ? fixtureFetcher : http,
    rewrite: demo ? demoRewrite(`http://127.0.0.1:${port}`) : undefined,
  });
  audit = (source, url, status) => void svc.record('fetch', source, url, { status });

  await svc.recover();
  if (demo) await seed(svc);
  else if (!(await svc.getSettings()).sources.greenhouse) {
    await svc.saveSettings({ sources: Object.fromEntries(Object.keys(adapters).filter((a) => a !== 'manual').map((a) => [a, { enabled: false }])) });
  }

  const app = createApp(svc, {
    llm, demo,
    hosts: ['localhost', '127.0.0.1'],
    origins: [5173, port].flatMap((p) => [`http://localhost:${p}`, `http://127.0.0.1:${p}`]),
  });
  const server = app.listen(port, process.env.HOST || '127.0.0.1');
  await new Promise<void>((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  return { svc, server, filler, close: async () => { await filler.close(); server.close(); } };
}
