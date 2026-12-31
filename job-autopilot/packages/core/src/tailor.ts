import { canonicalSkill, extractSkills, norm } from './text';
import type { Answer, Claim, MatchResult, Materials, NormalizedJob, Profile } from './types';

export interface Draft { summary: string; coverLetter: string; bullets: { original: string; rewritten: string }[]; generator: string }

const corpus = (p: Profile) => [p.headline, p.summary, ...p.skills, ...p.education,
  ...p.experience.flatMap((e) => [e.company, e.title, e.start, e.end, ...e.bullets])].join('\n');

const COMMON = new Set(('i a an the and or but in on at to of for with my your our we you dear hiring team regards sincerely thank hello hi '
  + 'am as is are be have has this that it would role position company experience years').split(' '));

/**
 * Rejects generated text that introduces skills, numbers or names not found in `source`.
 * A lexical check: it cannot catch every semantic overstatement, which is why Review mode shows each claim.
 */
export function unsupported(text: string, source: string, allow = ''): string[] {
  const src = `${source}\n${allow}`;
  const have = new Set(extractSkills(source).map((s) => s.toLowerCase()));
  const words = new Set(norm(src).split(' '));
  const problems = extractSkills(text).filter((s) => !have.has(s.toLowerCase())).map((s) => `skill "${s}"`);
  const numbers = new Set(src.match(/\d+(?:\.\d+)?/g) ?? []);
  for (const n of text.match(/\d+(?:\.\d+)?/g) ?? []) if (!numbers.has(n)) problems.push(`number "${n}"`);
  // capitalised words that don't start a sentence are treated as names (employers, products, degrees)
  for (const m of text.matchAll(/(?<![.!?:\n]\s*)(?<=\s)([A-Z][A-Za-z0-9+#]+)/g)) {
    for (const w of norm(m[1]!).split(' ')) if (!words.has(w) && !COMMON.has(w)) problems.push(`name "${m[1]}"`);
  }
  return [...new Set(problems)];
}

export function templateDraft(job: NormalizedJob, profile: Profile, match: MatchResult): Draft {
  const top = match.matchedSkills.slice(0, 5);
  const role = profile.headline || profile.experience[0]?.title || 'Engineer';
  const summary = [
    `${role} with ${profile.yearsExperience} years of experience`,
    top.length ? `, working with ${top.join(', ')}` : '',
    '.', profile.summary ? ` ${profile.summary}` : '',
  ].join('');
  const current = profile.experience[0];
  const highlight = rankBullets(current?.bullets ?? [], match)[0];
  const coverLetter = [
    `Dear ${job.company} hiring team,`,
    `I am applying for the ${job.title} position. I bring ${profile.yearsExperience} years of experience${top.length ? ` with ${top.join(', ')}` : ''}.`,
    current && highlight ? `As ${current.title} at ${current.company}: ${highlight}` : '',
    profile.noticePeriod ? `My notice period is ${profile.noticePeriod}.` : '',
    `Thank you for your time.\n${profile.name}`,
  ].filter(Boolean).join('\n\n');
  return { summary, coverLetter, bullets: [], generator: 'template' };
}

function rankBullets(bullets: string[], match: MatchResult): string[] {
  const hits = (b: string) => extractSkills(b).filter((s) => match.matchedSkills.includes(s)).length;
  return [...bullets].sort((a, b) => hits(b) - hits(a));
}

const BASIC: [RegExp, (p: Profile) => string][] = [
  [/^(first name)/, (p) => p.name.split(' ')[0] ?? ''],
  [/^(last name|surname|family name)/, (p) => p.name.split(' ').slice(1).join(' ')],
  [/^(full name|name|your name)\b/, (p) => p.name],
  [/^(e ?mail)/, (p) => p.email],
  [/^(phone|mobile|contact number)/, (p) => p.phone],
  [/linkedin/, (p) => p.links.linkedin],
  [/github/, (p) => p.links.github],
  [/^(website|portfolio)/, (p) => p.links.website],
  [/notice period/, (p) => p.noticePeriod],
  [/^(total )?years of (professional )?experience\b(?!.*\b(with|in|of)\b)/, (p) => String(p.yearsExperience)],
];

/**
 * Answers come only from the profile. Work authorisation, sponsorship and anything else unrecognised
 * are answered only from a stored question with the same wording, never by keyword guessing.
 */
export function answerFor(question: string, profile: Profile): string | null {
  const q = norm(question);
  if (!q) return null;
  const stored = profile.answers.find((a) => norm(a.question) === q);
  if (stored) return stored.answer || null;
  if (/authori[sz]|sponsor|visa|citizen|relocat|salary|compensation|ctc/.test(q)) return null;
  for (const [re, get] of BASIC) if (re.test(q)) return get(profile) || null;
  return null;
}

export function buildMaterials(job: NormalizedJob, profile: Profile, match: MatchResult, draft: Draft): Materials {
  const source = corpus(profile);
  const allow = `${job.company} ${job.title} ${profile.name} ${profile.noticePeriod} ${profile.yearsExperience}`;
  const fallback = templateDraft(job, profile, match);
  const warnings: string[] = [];
  const guard = (label: string, text: string, safe: string) => {
    const bad = unsupported(text, source, allow);
    if (draft.generator === 'template' || !bad.length) return text;
    warnings.push(`Rejected generated ${label}: unsupported ${bad.join(', ')}`);
    return safe;
  };
  const summary = guard('summary', draft.summary, fallback.summary);
  const coverLetter = guard('cover letter', draft.coverLetter, fallback.coverLetter);

  const rewrites = new Map<string, string>();
  for (const { original, rewritten } of draft.bullets) {
    // a rewrite is checked against its own bullet so facts can't migrate between employers
    const bad = unsupported(rewritten, original);
    if (bad.length) warnings.push(`Kept original bullet; rewrite added ${bad.join(', ')}`);
    else rewrites.set(original, rewritten);
  }
  const claims: Claim[] = [
    { section: 'summary', text: summary, source: 'profile' },
    { section: 'coverLetter', text: coverLetter, source: 'profile + job title/company' },
  ];
  const experience = profile.experience.map((e) => ({
    ...e,
    bullets: rankBullets(e.bullets, match).map((b) => {
      const text = rewrites.get(b) ?? b;
      if (text !== b) claims.push({ section: 'bullet', text, source: b });
      return text;
    }),
  }));
  const wanted = new Set(match.matchedSkills);
  const skills = [...profile.skills].sort((a, b) => Number(wanted.has(canonicalSkill(b))) - Number(wanted.has(canonicalSkill(a))));
  const answers: Answer[] = [
    { question: 'Why are you interested in this role?', answer: `The ${job.title} role at ${job.company} overlaps with my experience in ${match.matchedSkills.slice(0, 4).join(', ') || 'software engineering'}.` },
    { question: 'Years of experience', answer: String(profile.yearsExperience) },
    { question: 'Notice period', answer: profile.noticePeriod },
    { question: 'Work authorization', answer: profile.workAuthorization },
    ...profile.answers,
  ].filter((a) => a.answer);

  return { summary, experience, skills, coverLetter, answers, claims, warnings, generator: draft.generator };
}

export function resumeText(m: { summary: string; skills: string[]; experience: Materials['experience'] }): string {
  return [
    'SUMMARY', m.summary, '', 'SKILLS', m.skills.join(', '), '', 'EXPERIENCE',
    ...m.experience.flatMap((e) => [`${e.title} | ${e.company} | ${e.start} - ${e.end}`, ...e.bullets.map((b) => `- ${b}`), '']),
  ].join('\n');
}
