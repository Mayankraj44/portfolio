import { describe, expect, it, vi } from 'vitest';
import { adapters, createHttp, RobotsDisallowedError } from '../src';
import { DEMO_TARGETS, fixtureFetcher } from '../src/demo';

describe('normalization', () => {
  it.each(Object.entries(DEMO_TARGETS))('%s', async (id, target) => {
    const raw = await adapters[id]!.fetchJobs(target, fixtureFetcher);
    const jobs = raw.map((r) => adapters[id]!.normalize(r, target));
    expect(jobs.length).toBeGreaterThan(0);
    for (const j of jobs) {
      expect(j).toMatchObject({ source: id, company: expect.stringMatching(/\S/), title: expect.stringMatching(/\S/) });
      expect(j!.description).not.toMatch(/<\w|&lt;/);
      expect(j!.applyUrl).toMatch(/^https:/);
    }
  });
  it('rejects non-http manual URLs', () => {
    expect(adapters.manual!.normalize({ url: 'javascript:alert(1)', company: 'a', title: 'b' }, '')).toBeNull();
  });
});

describe('polite http', () => {
  const res = (body: string, status = 200) => new Response(body, { status });
  const opts = { minIntervalMs: 0, backoffMs: 1 };

  it('honours robots.txt', async () => {
    const fetchImpl = vi.fn(async () => res('User-agent: *\nDisallow: /private'));
    const http = createHttp({ ...opts, fetchImpl });
    await expect(http.getText('https://a.test/private/x')).rejects.toThrow(RobotsDisallowedError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it('retries 5xx then caches', async () => {
    let calls = 0;
    const fetchImpl = vi.fn(async (url: any) => String(url).endsWith('robots.txt') ? res('', 404) : ++calls < 3 ? res('', 503) : res('ok'));
    const http = createHttp({ ...opts, fetchImpl });
    expect(await http.getText('https://a.test/x')).toBe('ok');
    expect(await http.getText('https://a.test/x')).toBe('ok');
    expect(calls).toBe(3);
  });
  it('does not retry 404', async () => {
    const fetchImpl = vi.fn(async () => res('', 404));
    await expect(createHttp({ ...opts, fetchImpl }).getText('https://a.test/x')).rejects.toThrow('HTTP 404');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});
