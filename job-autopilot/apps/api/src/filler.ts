import { chromium, type Browser, type Page } from 'playwright';
import { answerFor, type ApplyResult, type NormalizedJob, type Profile } from '@ja/core';

export interface FillRequest {
  job: NormalizedJob;
  profile: Profile;
  coverLetter: string;
  resume: Buffer;
  /** submit: click; dry_run: fill and stop; assisted: fill in a visible window and leave it open */
  action: 'submit' | 'dry_run' | 'assisted';
  isKilled: () => Promise<boolean>;
  /** called immediately before the click, so an interrupted submission is never retried */
  beforeClick: () => Promise<void>;
}
export type FillResult = ApplyResult & { fields: Record<string, string>; clicked: boolean };
export type Filler = (req: FillRequest) => Promise<FillResult>;

export interface FillerOptions {
  robotsAllowed: (url: string) => Promise<boolean>;
  /** demo mode only: permit the bundled local form */
  allowLocal?: boolean;
  delayMs?: [number, number];
}

const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|\[)/i;
const CAPTCHA = 'iframe[src*="recaptcha"], iframe[src*="hcaptcha"], iframe[src*="challenges.cloudflare"], .g-recaptcha, .h-captcha, .cf-turnstile, [data-sitekey]';

async function barrier(page: Page): Promise<string | null> {
  if (await page.locator(CAPTCHA).count()) return 'CAPTCHA present';
  if (await page.locator('input[type="password"]').count()) return 'Login wall present';
  if (/verify (that )?you are (a )?human|are you a robot|access denied/i.test(await page.locator('body').innerText())) return 'Bot check present';
  return null;
}

export function createFiller(o: FillerOptions): Filler & { close: () => Promise<void> } {
  const open = new Set<Browser>();
  const pause = () => new Promise((r) => { const [a, b] = o.delayMs ?? [600, 2000]; setTimeout(r, a + Math.random() * (b - a)); });

  async function allowedUrl(raw: string): Promise<string | null> {
    const u = new URL(raw);
    if (!/^https?:$/.test(u.protocol)) return 'Unsupported URL';
    if (!o.allowLocal && PRIVATE_HOST.test(u.hostname)) return 'Refusing to open a private network address';
    return (await o.robotsAllowed(raw)) ? null : 'robots.txt disallows automating this page';
  }

  const filler = (async (req: FillRequest): Promise<FillResult> => {
    const fields: Record<string, string> = {};
    let clicked = false;
    const manual = (detail: string): FillResult => ({ outcome: 'manual', detail, fields, clicked });
    const refused = await allowedUrl(req.job.applyUrl);
    if (refused) return manual(refused);

    const assisted = req.action === 'assisted';
    const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: !assisted || process.env.HEADLESS === '1' });
    open.add(browser);
    let keepOpen = false;
    try {
      const page = await browser.newPage();
      await page.goto(req.job.applyUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
      await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
      const redirected = await allowedUrl(page.url());
      if (redirected) return manual(redirected);
      const wall = await barrier(page);
      // a person may solve the challenge themselves in the visible assisted window
      if (wall && !assisted) return manual(wall);

      const form = page.locator('form').filter({ has: page.locator('input[type="file"], input[type="email"]') }).first();
      if (!(await form.count())) { keepOpen = assisted; return manual('No recognisable application form'); }

      const missing: string[] = [];
      for (const el of await form.locator('input, textarea, select').all()) {
        const info = await el.evaluate((n: any) => ({
          tag: n.tagName.toLowerCase() as string,
          type: String(n.type || '').toLowerCase(),
          label: String(n.labels?.[0]?.innerText || n.getAttribute('aria-label') || n.getAttribute('placeholder') || n.name || n.id || '').trim(),
          name: `${n.name} ${n.id}`,
          required: n.required || n.getAttribute('aria-required') === 'true' || /[*✱]/.test(n.labels?.[0]?.innerText || ''),
        }));
        if (['hidden', 'submit', 'button'].includes(info.type)) continue;
        const label = info.label.replace(/[*✱]|\(required\)/gi, '').trim();
        const hint = `${label} ${info.name}`.toLowerCase();
        let value: string | null = null;
        if (info.type === 'file') {
          if (/resume|\bcv\b/.test(hint)) {
            await el.setInputFiles({ name: 'resume.pdf', mimeType: 'application/pdf', buffer: req.resume });
            value = 'resume.pdf';
          }
        } else if (info.type === 'checkbox' || info.type === 'radio') {
          // consent boxes and choices are always left to the user
        } else {
          value = /cover.?letter/.test(hint) ? req.coverLetter : answerFor(label, req.profile);
          if (value && info.tag === 'select') value = (await el.selectOption({ label: value }, { timeout: 2000 }).then(() => value, () => null));
          else if (value) await el.fill(value);
        }
        if (value) { fields[label] = value; await pause(); }
        else if (info.required) missing.push(label || info.type);
      }

      if (assisted) {
        keepOpen = true;
        return manual(`Prefilled in a browser window. ${wall ? `${wall}. ` : ''}${missing.length ? `Complete: ${missing.join(', ')}. ` : ''}Review and submit it yourself.`);
      }
      if (missing.length) return manual(`Required fields without a stored answer: ${missing.join(', ')}`);
      const button = form.locator('button[type="submit"], input[type="submit"], button:not([type])');
      if ((await button.count()) !== 1) return manual('Form is not simple enough (no single submit button)');
      if (req.action === 'dry_run') return { outcome: 'dry_run', detail: `Filled ${Object.keys(fields).length} fields; did not submit`, fields, clicked };
      if (await req.isKilled()) return manual('Kill switch is on');
      await req.beforeClick();
      clicked = true;
      await button.click();
      await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
      const after = await barrier(page);
      if (after) return manual(`${after} appeared on submit`);
      const ok = /thank you|thanks for applying|application (has been |was )?(received|submitted)/i.test(await page.locator('body').innerText());
      return ok ? { outcome: 'submitted', detail: 'Confirmation page shown', fields, clicked } : manual('Submitted but no confirmation seen; check before retrying');
    } finally {
      if (!keepOpen) { open.delete(browser); await browser.close(); }
    }
  }) as Filler & { close: () => Promise<void> };
  filler.close = async () => { await Promise.all([...open].map((b) => b.close())); open.clear(); };
  return filler;
}
