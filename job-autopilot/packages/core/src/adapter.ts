import type { NormalizedJob } from './types';

/** Polite HTTP client supplied by the host: robots.txt, rate limit, retries, cache, audit. */
export interface Fetcher {
  getText(url: string, opts?: { source: string; auditUrl?: string }): Promise<string>;
}

export interface Capabilities {
  /** `fetch`: official feed/API or crawlable page. `manual`: user pastes the job. */
  discovery: 'fetch' | 'manual';
  /** the hosted application page may be filled with a browser (still subject to robots.txt and CAPTCHA checks) */
  formFill: boolean;
}

export interface ApplyRequest { job: NormalizedJob; fields: Record<string, string>; resume: Uint8Array }
export interface ApplyResult { outcome: 'submitted' | 'dry_run' | 'manual'; detail: string }

export interface SourceAdapter {
  id: string;
  label: string;
  capabilities: Capabilities;
  targetHint: string;
  fetchJobs(target: string, http: Fetcher): Promise<unknown[]>;
  /** return null to drop a record that is not a usable job */
  normalize(raw: any, target: string): NormalizedJob | null;
  /** optional public application API; form filling is handled by the host when formFill is true */
  apply?(req: ApplyRequest): Promise<ApplyResult>;
}
