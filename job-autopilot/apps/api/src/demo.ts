import express from 'express';
import { DEMO_TARGETS } from '@ja/adapters/demo';
import { profileSchema, settingsSchema, type NormalizedJob } from '@ja/core';
import type { Service } from './service';

const page = (body: string) => `<!doctype html><html lang="en"><meta charset="utf-8"><title>Demo application</title><body>${body}</body></html>`;
const FORM = `<h1>Demo application form</h1><form method="post" action="/demo/submit" enctype="multipart/form-data">
<label>Full name * <input name="name" required></label><br>
<label>Email * <input type="email" name="email" required></label><br>
<label>Phone <input name="phone"></label><br>
<label>Resume/CV * <input type="file" name="resume" required></label><br>
<label>Cover letter <textarea name="cover_letter"></textarea></label><br>
<label>Notice period * <input name="notice" required></label><br>
<button type="submit">Submit application</button></form>`;

export function demoRoutes() {
  const r = express.Router();
  r.get('/apply/simple', (_q, res) => { res.send(page(FORM)); });
  r.get('/apply/captcha', (_q, res) => { res.send(page(`${FORM}<div class="g-recaptcha" data-sitekey="demo">CAPTCHA</div>`)); });
  r.post('/submit', (q, res) => { q.resume(); q.on('end', () => res.send(page('<p>Thank you, your application has been received.</p>'))); });
  return r;
}

/** Point form-fillable demo jobs at the local form; the Lever one demonstrates a CAPTCHA. */
export const demoRewrite = (base: string) => (j: NormalizedJob): NormalizedJob =>
  ['greenhouse', 'lever', 'ashby', 'workable'].includes(j.source)
    ? { ...j, applyUrl: `${base}/demo/apply/${j.source === 'lever' ? 'captcha' : 'simple'}` }
    : j;

export async function seed(svc: Service) {
  if ((await svc.getProfile()).name) return;
  await svc.saveSettings(settingsSchema.parse({
    sources: Object.fromEntries(Object.entries(DEMO_TARGETS).map(([id, t]) => [id, { enabled: true, targets: [t] }])),
  }));
  await svc.saveProfile(profileSchema.parse({
    name: 'Asha Demo', email: 'asha@example.com', phone: '+91 90000 00000', headline: 'Senior Frontend Engineer',
    summary: 'Builds fast, accessible web and mobile products.',
    skills: ['React', 'React Native', 'TypeScript', 'JavaScript', 'Redux', 'Node.js', 'Next.js', 'Jest', 'Accessibility', 'Performance', 'CI/CD'],
    yearsExperience: 7, targetTitles: ['Senior Frontend Engineer', 'React Native Developer', 'Full Stack Engineer'],
    locations: ['India', 'Remote'], noticePeriod: '60 days', workAuthorization: 'Authorized to work in India',
    experience: [
      { company: 'Sample Commerce', title: 'Senior Frontend Engineer', start: '2022', end: 'Present', bullets: ['Led the React and TypeScript rewrite of the checkout flow', 'Improved web performance across product pages', 'Mentored engineers on testing with Jest'] },
      { company: 'Example Apps', title: 'React Native Developer', start: '2019', end: '2022', bullets: ['Shipped iOS and Android apps with React Native', 'Set up CI/CD for mobile releases'] },
    ],
    education: ['B.Tech, Computer Science (sample)'],
  }));
  await svc.fetchAll();
}
