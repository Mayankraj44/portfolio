/** Read-only check of real feeds: `npm run check:sources -- greenhouse:gitlab lever:slug`. Applies to nothing. */
import { adapters, createHttp } from '@ja/adapters';

const targets = process.argv.slice(2).length ? process.argv.slice(2) : ['remoteok:all', 'wwr:remote-programming-jobs'];
const http = createHttp({ retries: 1 });
for (const t of targets) {
  const [id = '', ...rest] = t.split(':');
  const target = rest.join(':');
  try {
    const a = adapters[id]!;
    const jobs = (await a.fetchJobs(target, http)).map((r) => a.normalize(r, target)).filter((j) => j !== null);
    console.log(`${t}: ${jobs.length} jobs; first: ${jobs[0]?.title ?? '-'} (desc ${jobs[0]?.description.length ?? 0} chars)`);
  } catch (e) {
    console.log(`${t}: ${(e as Error).message}`);
  }
}
