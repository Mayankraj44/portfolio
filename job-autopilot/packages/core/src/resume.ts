import { extractSkills } from './text';
import type { Profile } from './types';

const HEADINGS: Record<string, RegExp> = {
  summary: /^(summary|profile|about( me)?|objective|professional summary)$/i,
  skills: /^(skills|technical skills|core competencies|technologies)$/i,
  experience: /^(experience|work experience|professional experience|employment( history)?)$/i,
  education: /^(education|academics)$/i,
  other: /^(projects|certifications?|achievements|awards|publications|interests|languages)$/i,
};
const DATE = String.raw`(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?(?:19|20)\d{2}`;
const RANGE = new RegExp(`(${DATE})\\s*(?:-|–|—|to)\\s*(${DATE}|present|current|now)`, 'i');
const BULLET = /^\s*[-•●▪*‣◦]\s*/;

/** Heuristic text -> profile fields. The user reviews and edits the result before it is used. */
export function parseResumeText(text: string): Partial<Profile> {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^-- \d+ of \d+ --$/.test(l));
  const sections: Record<string, string[]> = { header: [] };
  let current = 'header';
  for (const line of lines) {
    const bare = line.replace(/[:\s]+$/, '');
    const found = Object.entries(HEADINGS).find(([, re]) => re.test(bare));
    if (found) { current = found[0]; sections[current] ??= []; continue; }
    sections[current]!.push(line);
  }

  const email = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0] ?? '';
  const phone = text.match(/\+?\d[\d\s().-]{8,}\d/)?.[0]?.trim() ?? '';
  const link = (re: RegExp) => text.match(re)?.[0] ?? '';

  const experience: Profile['experience'] = [];
  const exp = sections.experience ?? [];
  for (let i = 0; i < exp.length; i++) {
    const line = exp[i]!;
    const range = line.match(RANGE);
    if (range && !BULLET.test(line)) {
      let head = line.replace(RANGE, '').replace(/[\s|,()–—-]+$/, '').trim();
      // dates on their own line: the role header is the previous non-bullet line
      if (!head) {
        const prev = exp[i - 1] ?? '';
        head = prev;
        const last = experience[experience.length - 1];
        if (last?.bullets[last.bullets.length - 1] === prev) last.bullets.pop();
      }
      const [title = '', company = ''] = head.split(/\s+(?:at|@)\s+|\s*[|–—]\s*|,\s+|\s+-\s+/);
      experience.push({ title: title.trim(), company: company.trim(), start: range[1]!, end: range[2]!, bullets: [] });
    } else if (experience.length) {
      const bullets = experience[experience.length - 1]!.bullets;
      if (BULLET.test(line)) bullets.push(line.replace(BULLET, ''));
      else if (bullets.length && /^[a-z(]/.test(line)) bullets[bullets.length - 1] += ` ${line}`;
      else if (!RANGE.test(exp[i + 1] ?? '')) bullets.push(line);
    }
  }

  const skillLines = (sections.skills ?? []).flatMap((l) => l.replace(BULLET, '').replace(/^[^:]{1,30}:/, '').split(/[,|•;]/));
  const listed = skillLines.map((s) => s.trim()).filter((s) => s.length > 1 && s.length < 40);
  const skills = [...new Map([...listed, ...extractSkills(text)].map((s) => [(extractSkills(s)[0] ?? s).toLowerCase(), extractSkills(s)[0] ?? s])).values()];

  const stated = text.match(/(\d{1,2})\+?\s*(?:years|yrs)/i);
  const starts = experience.map((e) => Number(e.start.match(/(19|20)\d{2}/)?.[0])).filter(Boolean);
  const yearsExperience = stated ? Number(stated[1]) : starts.length ? new Date().getFullYear() - Math.min(...starts) : 0;

  return {
    name: sections.header![0] ?? '',
    headline: sections.header!.slice(1).find((l) => !l.includes('@') && !/\d{5}/.test(l)) ?? '',
    email, phone,
    links: {
      linkedin: link(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[\w-]+/i),
      github: link(/(?:https?:\/\/)?(?:www\.)?github\.com\/[\w-]+/i),
      website: '',
    },
    summary: (sections.summary ?? []).join(' '),
    skills, experience,
    education: (sections.education ?? []).map((l) => l.replace(BULLET, '')),
    yearsExperience: Math.min(yearsExperience, 60),
  };
}
