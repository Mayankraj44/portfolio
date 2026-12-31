import { describe, expect, it } from 'vitest';
import {
  answerFor, buildMaterials, canTransition, decideSubmission, effectiveMode, extractSkills, jobHash,
  parseResumeText, profileSchema, scoreJob, settingsSchema, unsupported, type NormalizedJob, type SubmitContext,
} from '../src';

const profile = profileSchema.parse({
  name: 'Asha Rao', skills: ['React', 'TypeScript', 'React Native', 'Node.js'], yearsExperience: 7,
  targetTitles: ['Senior Frontend Engineer'], locations: ['India', 'Remote'],
  experience: [{ company: 'Acme', title: 'Engineer', bullets: ['Wrote docs', 'Built a React app used by 2000 people'] }],
});
const job: NormalizedJob = {
  source: 'greenhouse', externalId: '1', company: 'Globex', title: 'Senior Frontend Engineer', location: 'Bengaluru, India',
  remote: false, url: 'https://x', applyUrl: 'https://x', description: '5+ years. React, TypeScript, GraphQL.',
};
const settings = settingsSchema.parse({});

describe('dedup', () => {
  it('ignores case, punctuation and whitespace', () => {
    expect(jobHash(job)).toBe(jobHash({ ...job, company: ' globex ', description: '5+ YEARS  react, typescript,\ngraphql' }));
  });
  it('differs by location', () => expect(jobHash(job)).not.toBe(jobHash({ ...job, location: 'Pune' })));
});

describe('scoring', () => {
  it('does not count React Native as React', () => expect(extractSkills('React Native developer')).toEqual(['React Native']));
  it('scores a good match and lists gaps', () => {
    const m = scoreJob(job, profile, settings);
    expect(m.score).toBeGreaterThanOrEqual(70);
    expect(m.missingSkills).toEqual(['GraphQL']);
    expect(m.dealBreakers).toEqual([]);
  });
  it('flags location, seniority, salary and blocklist', () => {
    const m = scoreJob(
      { ...job, location: 'Remote - US only', remote: true, description: '12+ years', salaryMax: 100, currency: 'INR' },
      { ...profile, salaryFloor: 500 }, settingsSchema.parse({ blockCompanies: ['globex'] }),
    );
    expect(m.dealBreakers.map((d) => d.split(/[: ]/)[0])).toEqual(['Seniority', 'Location', 'Salary', 'Company']);
  });
});

describe('resume parsing', () => {
  it('structures plain text', () => {
    const r = parseResumeText(`Asha Rao
Frontend Engineer
asha@example.com | +91 98765 43210 | linkedin.com/in/asha
SUMMARY
7 years building web apps.
SKILLS
Frontend: React, TypeScript
EXPERIENCE
Senior Engineer at Acme Jan 2021 - Present
- Built a design system
  used by five teams
Engineer | Initech 2018 - 2020
• Shipped checkout
EDUCATION
B.Tech, 2018`);
    expect(r.name).toBe('Asha Rao');
    expect(r.email).toBe('asha@example.com');
    expect(r.yearsExperience).toBe(7);
    expect(r.skills).toEqual(expect.arrayContaining(['React', 'TypeScript']));
    expect(r.experience?.map((e) => e.company)).toEqual(['Acme', 'Initech']);
    expect(r.experience?.[0]?.bullets[0]).toBe('Built a design system used by five teams');
  });
});

describe('truthfulness', () => {
  it('detects invented skills, numbers and employers', () => {
    expect(unsupported('Led Kubernetes work for 40 teams at Google', 'React engineer')).toEqual(
      expect.arrayContaining(['skill "Kubernetes"', 'number "40"', 'name "Google"']));
  });
  it('replaces bad generated text and keeps original bullets', () => {
    const match = scoreJob(job, profile, settings);
    const m = buildMaterials(job, profile, match, {
      generator: 'llm', summary: 'Expert in GraphQL.', coverLetter: 'Hello.',
      bullets: [{ original: 'Wrote docs', rewritten: 'Wrote Kubernetes docs' }],
    });
    expect(m.summary).not.toContain('GraphQL');
    expect(m.experience[0]!.bullets).toEqual(['Built a React app used by 2000 people', 'Wrote docs']);
    expect(m.warnings).toHaveLength(2);
  });
  it('never guesses work authorisation', () => {
    expect(answerFor('Are you authorized to work in the US?', { ...profile, workAuthorization: 'India citizen' })).toBeNull();
    expect(answerFor('Full name *', profile)).toBe('Asha Rao');
  });
});

describe('apply state machine', () => {
  const ctx: SubmitContext = {
    settings: settingsSchema.parse({ dryRun: false }), trigger: 'user', mode: 'review', status: 'Prepared', company: 'Globex',
    score: 90, dealBreakers: [], approved: true, submittedToday: 0, canFormFill: true, needsManual: false,
  };
  const act = (o: Partial<SubmitContext>) => decideSubmission({ ...ctx, ...o }).action;
  it('transitions', () => {
    expect(canTransition('Prepared', 'Applied')).toBe(true);
    expect(canTransition('Applied', 'Discovered')).toBe(false);
  });
  it('gates submission', () => {
    expect(act({})).toBe('submit');
    expect(act({ settings })).toBe('dry_run');
    expect(act({ settings: settingsSchema.parse({ killSwitch: true }) })).toBe('block');
    expect(act({ approved: false })).toBe('block');
    expect(act({ status: 'Applied' })).toBe('block');
    expect(act({ submittedToday: 5 })).toBe('block');
    expect(act({ canFormFill: false })).toBe('block');
    expect(act({ needsManual: true })).toBe('block');
  });
  it('gates auto mode', () => {
    const auto = { trigger: 'auto' as const, mode: 'auto' as const, approved: false };
    expect(act(auto)).toBe('submit');
    expect(act({ ...auto, mode: 'review' })).toBe('block');
    expect(act({ ...auto, score: 10 })).toBe('block');
    expect(act({ ...auto, dealBreakers: ['x'] })).toBe('block');
    expect(act({ ...auto, settings: settingsSchema.parse({ dryRun: false, allowCompanies: ['Other'] }) })).toBe('block');
  });
  it('company override beats source mode', () => {
    expect(effectiveMode(settingsSchema.parse({ companyModes: { Globex: 'assisted' } }), 'greenhouse', 'globex')).toBe('assisted');
  });
});
