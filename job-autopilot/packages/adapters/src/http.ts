import robotsParser from 'robots-parser';
import type { Fetcher } from '@ja/core';

export const USER_AGENT = 'JobAutopilot/1.0 (personal job-search tool; respects robots.txt)';

export interface HttpOptions {
  fetchImpl?: typeof fetch;
  minIntervalMs?: number;
  retries?: number;
  backoffMs?: number;
  cacheTtlMs?: number;
  onAudit?: (e: { source: string; url: string; status: number | string }) => void;
}

export class RobotsDisallowedError extends Error {
  constructor(url: string, reason = 'disallows') { super(`robots.txt ${reason} ${url}`); this.name = 'RobotsDisallowedError'; }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function assertHttpUrl(url: string): URL {
  const u = new URL(url);
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('Only http(s) URLs are allowed');
  return u;
}

export function createHttp(o: HttpOptions = {}) {
  const { fetchImpl = fetch, minIntervalMs = 2000, retries = 3, backoffMs = 1000, cacheTtlMs = 30 * 60_000, onAudit } = o;
  const nextSlot = new Map<string, number>();
  const unreachable = new Map<string, string>();
  const cache = new Map<string, { at: number; body: string }>();
  const robotsCache = new Map<string, { at: number; robots: ReturnType<typeof robotsParser> | 'deny' | 'allow' }>();

  const request = (url: string) => fetchImpl(url, {
    headers: { 'user-agent': USER_AGENT, accept: 'application/json, application/rss+xml, text/html' },
    signal: AbortSignal.timeout(20_000),
  });

  async function throttle(host: string, interval: number) {
    const now = Date.now();
    const at = Math.max(now, nextSlot.get(host) ?? 0);
    nextSlot.set(host, at + interval);
    if (at > now) await sleep(at - now);
  }

  async function robots(u: URL) {
    const hit = robotsCache.get(u.origin);
    if (hit && Date.now() - hit.at < (hit.robots === 'deny' ? 60_000 : 24 * 3600_000)) return hit.robots;
    const url = `${u.origin}/robots.txt`;
    let result: ReturnType<typeof robotsParser> | 'deny' | 'allow';
    try {
      const res = await request(url);
      // RFC 9309: unavailable (4xx) means allowed, unreachable (5xx) means disallowed
      result = res.ok ? robotsParser(url, await res.text()) : res.status >= 500 ? 'deny' : 'allow';
      unreachable.delete(u.origin);
    } catch (e) {
      result = 'deny';
      unreachable.set(u.origin, (e as { cause?: { code?: string } }).cause?.code ?? (e as Error).message);
    }
    robotsCache.set(u.origin, { at: Date.now(), robots: result });
    return result;
  }

  async function allowed(url: string): Promise<boolean> {
    const r = await robots(assertHttpUrl(url));
    return r === 'allow' || (r !== 'deny' && r.isAllowed(url, USER_AGENT) !== false);
  }

  const http: Fetcher & { allowed: typeof allowed } = {
    allowed,
    async getText(url, opts) {
      const source = opts?.source ?? 'unknown';
      const shown = opts?.auditUrl ?? url;
      const cached = cache.get(url);
      if (cached && Date.now() - cached.at < cacheTtlMs) return cached.body;
      const u = assertHttpUrl(url);
      if (!(await allowed(url))) {
        onAudit?.({ source, url: shown, status: 'robots-disallowed' });
        const why = unreachable.get(u.origin);
        throw new RobotsDisallowedError(shown, why ? `unreachable (${why}), so not fetching` : 'disallows');
      }
      const r = await robots(u);
      const crawlDelay = typeof r === 'object' ? (r.getCrawlDelay(USER_AGENT) ?? 0) * 1000 : 0;
      for (let attempt = 0; ; attempt++) {
        await throttle(u.host, Math.max(minIntervalMs, crawlDelay));
        let status: number | string = 'network-error';
        let wait = backoffMs * 2 ** attempt;
        try {
          const res = await request(url);
          status = res.status;
          onAudit?.({ source, url: shown, status });
          if (res.ok) {
            const body = await res.text();
            cache.set(url, { at: Date.now(), body });
            return body;
          }
          wait = Math.max(wait, Math.min(Number(res.headers.get('retry-after')) || 0, 60) * 1000);
          if (res.status !== 429 && res.status < 500) throw Object.assign(new Error(`HTTP ${res.status} for ${shown}`), { fatal: true });
        } catch (e) {
          if ((e as { fatal?: boolean }).fatal) throw e;
          if (status === 'network-error') onAudit?.({ source, url: shown, status });
        }
        if (attempt >= retries) throw new Error(`Failed after ${attempt + 1} attempts (${status}): ${shown}`);
        await sleep(wait);
      }
    },
  };
  return http;
}
