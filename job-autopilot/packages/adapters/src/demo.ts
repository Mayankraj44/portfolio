import type { Fetcher } from '@ja/core';

/** Saved sample responses (fictional companies), used by demo mode and adapter tests. */
const ex = 'https://example.com';
const RESPONSES: Record<string, string> = {
  greenhouse: JSON.stringify({ jobs: [
    { id: 101, title: 'Senior Frontend Engineer', company_name: 'Nimbus Labs', location: { name: 'Bengaluru, India' }, absolute_url: `${ex}/nimbus/101`, content: '&lt;p&gt;5+ years building web apps.&lt;/p&gt;&lt;ul&gt;&lt;li&gt;React, TypeScript, Redux, Jest&lt;/li&gt;&lt;li&gt;Web performance and accessibility&lt;/li&gt;&lt;/ul&gt;', updated_at: '2026-12-29T10:00:00Z' },
    { id: 102, title: 'Staff Data Scientist', company_name: 'Nimbus Labs', location: { name: 'New York, US' }, absolute_url: `${ex}/nimbus/102`, content: '10+ years of Python and Kafka', updated_at: '2026-12-28T10:00:00Z' },
  ] }),
  lever: JSON.stringify([
    { id: 'lv-1', text: 'Senior React Native Developer', categories: { location: 'Remote - India' }, workplaceType: 'remote', descriptionPlain: '6+ years. React Native, TypeScript, Expo, iOS, Android, CI/CD.', lists: [{ text: 'Nice to have', content: '<li>GraphQL</li>' }], hostedUrl: `${ex}/orbit/lv-1`, applyUrl: `${ex}/orbit/lv-1/apply`, createdAt: 1798500000000 },
  ]),
  ashby: JSON.stringify({ jobs: [
    { id: 'ab-1', title: 'Full Stack Engineer', location: 'Hyderabad, India', isRemote: false, isListed: true, descriptionPlain: '4+ years. React, Node.js, PostgreSQL, AWS, Docker, REST APIs.', jobUrl: `${ex}/kite/ab-1`, applyUrl: `${ex}/kite/ab-1/application`, publishedAt: '2026-12-30T08:00:00Z' },
  ] }),
  workable: JSON.stringify({ name: 'Harbor', jobs: [
    { shortcode: 'WK1', title: 'Frontend Engineer', city: 'Pune', country: 'India', telecommuting: false, url: `${ex}/harbor/WK1`, application_url: `${ex}/harbor/WK1/apply`, description: '<p>3+ years of React and CSS.</p>', published_on: '2026-12-27' },
  ] }),
  remoteok: JSON.stringify([
    { legal: 'terms' },
    { id: '900', position: 'Senior Full Stack Developer', company: 'Driftwood', location: 'Worldwide', tags: ['react'], description: 'React, Node.js, TypeScript, Kubernetes', url: `${ex}/driftwood/900`, apply_url: `${ex}/driftwood/900/apply`, salary_min: 80000, salary_max: 120000, date: '2026-12-30T00:00:00Z' },
  ]),
  wwr: `<?xml version="1.0"?><rss version="2.0"><channel><item><title>Lantern: Senior Frontend Engineer</title><region>Anywhere in the World</region><description>&lt;p&gt;React, Next.js, TypeScript, Tailwind. 5+ years.&lt;/p&gt;</description><link>${ex}/lantern/1</link><guid>${ex}/lantern/1</guid><pubDate>Tue, 29 Dec 2026 09:00:00 +0000</pubDate></item></channel></rss>`,
  careers: `<script type="application/ld+json">{"@context":"https://schema.org","@type":"JobPosting","title":"Lead React Engineer","hiringOrganization":{"name":"Quartz"},"jobLocation":{"address":{"addressLocality":"Gurugram","addressCountry":"India"}},"url":"${ex}/quartz/lead","description":"8+ years of React, TypeScript, Microfrontends and system design","datePosted":"2026-12-26"}</script>`,
};

export const fixtureFetcher: Fetcher = {
  getText: async (_url, opts) => {
    const body = RESPONSES[opts?.source ?? ''];
    if (body === undefined) throw new Error(`No sample data for ${opts?.source}`);
    return body;
  },
};

export const DEMO_TARGETS: Record<string, string> = {
  greenhouse: 'nimbus|Nimbus Labs', lever: 'orbit', ashby: 'kite', workable: 'harbor', remoteok: 'react',
  wwr: 'remote-programming-jobs', careers: `${ex}/quartz/careers`,
};
