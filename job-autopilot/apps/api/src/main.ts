import cron, { type ScheduledTask } from 'node-cron';
import { start } from './app';
import { log } from './env';

const demo = process.env.DEMO === '1';
const port = Number(process.env.PORT) || 3001;
const { svc, close } = await start({ demo, port });

let job: ScheduledTask | undefined;
let expression = '';
let busy = false;
/** picks up schedule changes and runs due tasks one at a time */
async function tick() {
  if (busy) return;
  busy = true;
  try {
    const s = await svc.getSettings();
    if (s.cron !== expression) {
      await job?.destroy();
      expression = s.cron;
      job = cron.schedule(expression, async () => {
        const now = await svc.getSettings();
        for (const [source, c] of Object.entries(now.sources)) if (c.enabled) await svc.enqueue('fetch', { source });
        await svc.enqueue('digest', {}, 5 * 60_000);
      });
    }
    while (await svc.runDueTask());
  } catch (e) {
    log('scheduler_error', { name: (e as Error).name });
  } finally {
    busy = false;
  }
}
const timer = setInterval(tick, 5000);
log('listening', { port, demo });

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.once(sig, async () => { clearInterval(timer); await job?.destroy(); await close(); process.exit(0); });
}
