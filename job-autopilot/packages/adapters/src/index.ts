import { XMLParser } from 'fast-xml-parser';
import { stripHtml, type NormalizedJob, type SourceAdapter } from '@ja/core';

export * from './http';

const isRemote = (s: string) => /remote|anywhere|work from home/i.test(s);
const iso = (v: unknown) => {
  const d = new Date(v as string);
  return v && !Number.isNaN(d.getTime()) ? d.toISOString() : undefined;
};
/** target syntax: "slug" or "slug|Display Name" */
function board(target: string) {
  const [slug = '', name] = target.split('|').map((s) => s.trim());
  return { slug: encodeURIComponent(slug), company: name || slug.replace(/(^|[-_])(\w)/g, (_, _s, c: string) => ` ${c.toUpperCase()}`).trim() };
}

function job(j: Omit<NormalizedJob, 'remote' | 'applyUrl' | 'location'> & { location?: string; remote?: boolean; applyUrl?: string }): NormalizedJob | null {
  if (!j.title || !j.company || !/^https?:\/\//i.test(j.url)) return null;
  const location = j.location ?? '';
  return {
    ...j, location, description: stripHtml(j.description ?? ''),
    remote: j.remote ?? isRemote(`${location} ${j.title}`),
    applyUrl: /^https?:\/\//i.test(j.applyUrl ?? '') ? j.applyUrl! : j.url,
  };
}

const json = async (http: Parameters<SourceAdapter['fetchJobs']>[1], url: string, source: string, auditUrl?: string) =>
  JSON.parse(await http.getText(url, { source, auditUrl }));

const greenhouse: SourceAdapter = {
  id: 'greenhouse', label: 'Greenhouse boards', targetHint: 'board token, e.g. "gitlab"',
  capabilities: { discovery: 'fetch', formFill: true },
  fetchJobs: async (t, http) => (await json(http, `https://boards-api.greenhouse.io/v1/boards/${board(t).slug}/jobs?content=true`, 'greenhouse')).jobs ?? [],
  normalize: (r, t) => job({
    source: 'greenhouse', externalId: String(r.id), company: r.company_name || board(t).company, title: r.title,
    location: r.location?.name, url: r.absolute_url, applyUrl: `https://job-boards.greenhouse.io/${board(t).slug}/jobs/${r.id}`,
    description: r.content, postedAt: iso(r.first_published ?? r.updated_at),
  }),
};

const lever: SourceAdapter = {
  id: 'lever', label: 'Lever postings', targetHint: 'company slug',
  capabilities: { discovery: 'fetch', formFill: true },
  fetchJobs: (t, http) => json(http, `https://api.lever.co/v0/postings/${board(t).slug}?mode=json`, 'lever'),
  normalize: (r, t) => job({
    source: 'lever', externalId: r.id, company: board(t).company, title: r.text, location: r.categories?.location,
    remote: r.workplaceType === 'remote' || undefined, url: r.hostedUrl, applyUrl: r.applyUrl,
    description: [r.descriptionPlain, ...(r.lists ?? []).map((l: any) => `${l.text}\n${l.content}`), r.additionalPlain].filter(Boolean).join('\n'),
    salaryMin: r.salaryRange?.min, salaryMax: r.salaryRange?.max, currency: r.salaryRange?.currency, postedAt: iso(r.createdAt),
  }),
};

const ashby: SourceAdapter = {
  id: 'ashby', label: 'Ashby job boards', targetHint: 'organization slug',
  capabilities: { discovery: 'fetch', formFill: true },
  fetchJobs: async (t, http) => (await json(http, `https://api.ashbyhq.com/posting-api/job-board/${board(t).slug}?includeCompensation=true`, 'ashby')).jobs ?? [],
  normalize: (r, t) => r.isListed === false ? null : job({
    source: 'ashby', externalId: r.id, company: board(t).company, title: r.title, location: r.location,
    remote: r.isRemote || undefined, url: r.jobUrl, applyUrl: r.applyUrl,
    description: r.descriptionPlain ?? r.descriptionHtml, postedAt: iso(r.publishedAt),
  }),
};

const workable: SourceAdapter = {
  id: 'workable', label: 'Workable job widgets', targetHint: 'account subdomain',
  capabilities: { discovery: 'fetch', formFill: true },
  async fetchJobs(t, http) {
    const data = await json(http, `https://apply.workable.com/api/v1/widget/accounts/${board(t).slug}?details=true`, 'workable');
    return (data.jobs ?? []).map((j: any) => ({ ...j, accountName: data.name }));
  },
  normalize: (r, t) => job({
    source: 'workable', externalId: r.shortcode, company: r.accountName || board(t).company, title: r.title,
    location: [r.city, r.country].filter(Boolean).join(', '), remote: r.telecommuting || undefined,
    url: r.url, applyUrl: r.application_url, description: r.description ?? '', postedAt: iso(r.published_on),
  }),
};

const remoteok: SourceAdapter = {
  id: 'remoteok', label: 'RemoteOK API', targetHint: 'tag filter or "all"',
  capabilities: { discovery: 'fetch', formFill: false },
  async fetchJobs(t, http) {
    const all: any[] = await json(http, 'https://remoteok.com/api', 'remoteok');
    const tag = t.toLowerCase();
    return all.filter((r) => r.id && (tag === 'all' || (r.tags ?? []).includes(tag)));
  },
  normalize: (r) => job({
    source: 'remoteok', externalId: String(r.id), company: r.company, title: r.position, location: r.location || 'Remote',
    remote: true, url: r.url, applyUrl: r.apply_url, description: r.description,
    salaryMin: r.salary_min || undefined, salaryMax: r.salary_max || undefined, currency: r.salary_max ? 'USD' : undefined,
    postedAt: iso(r.date),
  }),
};

const wwr: SourceAdapter = {
  id: 'wwr', label: 'We Work Remotely RSS', targetHint: 'category, e.g. "remote-programming-jobs"',
  capabilities: { discovery: 'fetch', formFill: false },
  async fetchJobs(t, http) {
    const xml = await http.getText(`https://weworkremotely.com/categories/${board(t).slug}.rss`, { source: 'wwr' });
    const items = new XMLParser({ processEntities: true }).parse(xml)?.rss?.channel?.item ?? [];
    return Array.isArray(items) ? items : [items];
  },
  normalize(r) {
    const [company, ...rest] = String(r.title ?? '').split(':');
    return job({
      source: 'wwr', externalId: String(r.guid ?? r.link), company: company!.trim(), title: rest.join(':').trim(),
      location: r.region || 'Remote', remote: true, url: r.link, description: String(r.description ?? ''), postedAt: iso(r.pubDate),
    });
  },
};

const adzuna: SourceAdapter = {
  id: 'adzuna', label: 'Adzuna API (needs key)', targetHint: 'search terms, e.g. "react developer"',
  capabilities: { discovery: 'fetch', formFill: false },
  async fetchJobs(t, http) {
    const { ADZUNA_APP_ID: id, ADZUNA_APP_KEY: key, ADZUNA_COUNTRY: country = 'in' } = process.env;
    if (!id || !key) throw new Error('Set ADZUNA_APP_ID and ADZUNA_APP_KEY in .env');
    const base = `https://api.adzuna.com/v1/api/jobs/${encodeURIComponent(country)}/search/1?results_per_page=50&what=${encodeURIComponent(t)}`;
    const data = await json(http, `${base}&app_id=${encodeURIComponent(id)}&app_key=${encodeURIComponent(key)}`, 'adzuna', base);
    return data.results ?? [];
  },
  normalize: (r) => job({
    source: 'adzuna', externalId: String(r.id), company: r.company?.display_name, title: stripHtml(r.title ?? ''),
    location: r.location?.display_name, url: r.redirect_url, description: r.description,
    salaryMin: r.salary_min, salaryMax: r.salary_max, currency: r.salary_max ? 'INR' : undefined, postedAt: iso(r.created),
  }),
};

/** Company career pages that allow crawling and publish schema.org JobPosting JSON-LD. */
const careers: SourceAdapter = {
  id: 'careers', label: 'Career pages (JSON-LD)', targetHint: 'page URL',
  capabilities: { discovery: 'fetch', formFill: false },
  async fetchJobs(t, http) {
    const html = await http.getText(t, { source: 'careers' });
    const found: any[] = [];
    const walk = (n: any) => {
      if (Array.isArray(n)) return n.forEach(walk);
      if (!n || typeof n !== 'object') return;
      if (n['@type'] === 'JobPosting') found.push(n);
      else Object.values(n).forEach(walk);
    };
    for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
      try { walk(JSON.parse(m[1]!)); } catch { /* ignore malformed blocks */ }
    }
    return found;
  },
  normalize(r, t) {
    const loc = [r.jobLocation].flat()[0]?.address;
    return job({
      source: 'careers', externalId: String(r.identifier?.value ?? r.url ?? `${t}#${r.title}`),
      company: r.hiringOrganization?.name, title: r.title,
      location: [loc?.addressLocality, loc?.addressCountry?.name ?? loc?.addressCountry].filter(Boolean).join(', '),
      remote: r.jobLocationType === 'TELECOMMUTE' || undefined, url: r.url ?? t, description: r.description, postedAt: iso(r.datePosted),
    });
  },
};

/** LinkedIn, Naukri, Indeed etc.: the user pastes the posting. Nothing is fetched or automated. */
const manual: SourceAdapter = {
  id: 'manual', label: 'Manual import (LinkedIn, Naukri, Indeed, ...)', targetHint: 'paste on the Jobs page',
  capabilities: { discovery: 'manual', formFill: false },
  fetchJobs: async () => [],
  normalize: (r) => job({
    source: 'manual', externalId: r.url, company: r.company, title: r.title, location: r.location,
    url: r.url, description: r.description ?? '', postedAt: new Date().toISOString(),
  }),
};

export const adapters: Record<string, SourceAdapter> = Object.fromEntries(
  [greenhouse, lever, ashby, workable, remoteok, wwr, adzuna, careers, manual].map((a) => [a.id, a]),
);
