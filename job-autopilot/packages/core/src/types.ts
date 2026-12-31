import { z } from 'zod';

export const STATUSES = ['Discovered', 'Shortlisted', 'Prepared', 'Applied', 'Interview', 'Offer', 'Rejected'] as const;
export type Status = (typeof STATUSES)[number];

export const MODES = ['review', 'assisted', 'auto'] as const;
export type Mode = (typeof MODES)[number];

export const profileSchema = z.object({
  name: z.string().default(''),
  email: z.string().default(''),
  phone: z.string().default(''),
  links: z.object({ linkedin: z.string().default(''), github: z.string().default(''), website: z.string().default('') }).prefault({}),
  headline: z.string().default(''),
  summary: z.string().default(''),
  skills: z.array(z.string()).default([]),
  yearsExperience: z.number().min(0).max(60).default(0),
  experience: z.array(z.object({
    company: z.string(), title: z.string(), start: z.string().default(''), end: z.string().default(''),
    bullets: z.array(z.string()).default([]),
  })).default([]),
  education: z.array(z.string()).default([]),
  targetTitles: z.array(z.string()).default([]),
  locations: z.array(z.string()).default([]),
  remoteOk: z.boolean().default(true),
  salaryFloor: z.number().min(0).default(0),
  salaryCurrency: z.string().default('INR'),
  noticePeriod: z.string().default(''),
  workAuthorization: z.string().default(''),
  answers: z.array(z.object({ question: z.string(), answer: z.string() })).default([]),
});
export type Profile = z.infer<typeof profileSchema>;

export const sourceSettingSchema = z.object({
  enabled: z.boolean().default(false),
  mode: z.enum(MODES).default('review'),
  /** board slugs (greenhouse/lever/ashby/workable), page URLs (careers) or search terms (adzuna) */
  targets: z.array(z.string()).default([]),
});
export type SourceSetting = z.infer<typeof sourceSettingSchema>;

export const settingsSchema = z.object({
  sources: z.record(z.string(), sourceSettingSchema).default({}),
  companyModes: z.record(z.string(), z.enum(MODES)).default({}),
  cron: z.string().default('0 */6 * * *'),
  shortlistThreshold: z.number().int().min(0).max(100).default(60),
  autoThreshold: z.number().int().min(0).max(100).default(85),
  dailyCap: z.number().int().min(0).max(50).default(5),
  blockCompanies: z.array(z.string()).default([]),
  blockKeywords: z.array(z.string()).default([]),
  /** when non-empty, auto mode only submits to these companies */
  allowCompanies: z.array(z.string()).default([]),
  dryRun: z.boolean().default(true),
  killSwitch: z.boolean().default(false),
  notify: z.boolean().default(true),
});
export type Settings = z.infer<typeof settingsSchema>;

export interface NormalizedJob {
  source: string;
  externalId: string;
  company: string;
  title: string;
  location: string;
  remote: boolean;
  url: string;
  applyUrl: string;
  description: string;
  salaryMin?: number;
  salaryMax?: number;
  currency?: string;
  postedAt?: string;
}

export interface MatchResult {
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  requiredYears: number | null;
  dealBreakers: string[];
  reasons: string[];
  rationale: string;
  breakdown: { skills: number; title: number; experience: number; location: number };
}

export interface Claim { section: 'summary' | 'bullet' | 'coverLetter'; text: string; source: string }
export interface Answer { question: string; answer: string }
export interface Materials {
  summary: string;
  experience: { company: string; title: string; start: string; end: string; bullets: string[] }[];
  skills: string[];
  coverLetter: string;
  answers: Answer[];
  claims: Claim[];
  warnings: string[];
  generator: string;
}
