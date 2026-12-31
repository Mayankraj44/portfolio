import { canonicalSkill, extractSkills, norm } from './text';
import type { MatchResult, NormalizedJob, Profile, Settings } from './types';

const INDIA = /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|delhi|gurgaon|gurugram|noida|chennai|kolkata)\b/i;
/** remote roles restricted to a region the candidate is not in */
const REGION_LOCKED = /\b(us|usa|u\.s\.|united states|canada|europe|eu|emea|uk|united kingdom|latam|americas|australia)\b/i;

export function requiredYears(text: string): number | null {
  const m = text.match(/(\d{1,2})\s*(?:\+|\s*-\s*\d{1,2})?\s*\+?\s*(?:years|yrs)/i);
  const n = m ? Number(m[1]) : NaN;
  return n > 0 && n <= 20 ? n : null;
}

export function blockedReason(job: Pick<NormalizedJob, 'company' | 'title' | 'description'>, s: Settings): string | null {
  if (s.blockCompanies.some((c) => norm(c) && norm(c) === norm(job.company))) return `Company "${job.company}" is blocklisted`;
  const hay = ` ${norm(`${job.title} ${job.description}`)} `;
  const kw = s.blockKeywords.find((k) => norm(k) && hay.includes(` ${norm(k)} `));
  return kw ? `Blocklisted keyword "${kw}"` : null;
}

export function scoreJob(job: NormalizedJob, profile: Profile, settings: Settings): MatchResult {
  const mine = new Set(profile.skills.map(canonicalSkill).map((s) => s.toLowerCase()));
  const wanted = extractSkills(`${job.title}\n${job.description}`);
  const matchedSkills = wanted.filter((s) => mine.has(s.toLowerCase()));
  const missingSkills = wanted.filter((s) => !mine.has(s.toLowerCase()));
  // fewer than 4 detected skills is weak evidence, so don't award full marks for 1/1
  const skills = Math.round((50 * matchedSkills.length) / Math.max(wanted.length, 4));

  const titleWords = new Set(norm(job.title).split(' '));
  const overlap = Math.max(0, ...profile.targetTitles.map((t) => {
    const w = norm(t).split(' ').filter(Boolean);
    return w.length ? w.filter((x) => titleWords.has(x)).length / w.length : 0;
  }));
  const title = Math.round(20 * overlap);

  const dealBreakers: string[] = [];
  const reasons: string[] = [];

  const years = requiredYears(job.description);
  let experience = 15;
  if (years !== null && profile.yearsExperience < years) {
    experience = Math.max(0, 15 - (years - profile.yearsExperience) * 5);
    if (years - profile.yearsExperience >= 3) dealBreakers.push(`Seniority: asks ${years}+ years, you have ${profile.yearsExperience}`);
  }
  if (/\b(intern|internship|junior|fresher|graduate trainee)\b/i.test(job.title) && profile.yearsExperience >= 3) {
    experience = 0;
    dealBreakers.push('Seniority: junior/intern role');
  }

  const loc = job.location.toLowerCase();
  const inPreferred = profile.locations.some((l) => l.toLowerCase() !== 'remote' && loc.includes(l.toLowerCase()))
    || (profile.locations.some((l) => /india/i.test(l)) && INDIA.test(loc));
  const remoteFits = job.remote && profile.remoteOk && (!REGION_LOCKED.test(loc) || inPreferred);
  const location = inPreferred || remoteFits ? 15 : 0;
  if (!location) dealBreakers.push(`Location: "${job.location || 'unspecified'}" is outside your preferences`);

  if (job.salaryMax && profile.salaryFloor && job.currency === profile.salaryCurrency && job.salaryMax < profile.salaryFloor) {
    dealBreakers.push(`Salary: max ${job.salaryMax} ${job.currency} is below your floor`);
  }
  const blocked = blockedReason(job, settings);
  if (blocked) dealBreakers.push(blocked);

  if (matchedSkills.length) reasons.push(`Skill overlap: ${matchedSkills.join(', ')}`);
  if (title >= 10) reasons.push(`Title "${job.title}" is close to your targets`);
  if (location) reasons.push(inPreferred ? `Location fits: ${job.location}` : 'Remote role');
  if (years !== null) reasons.push(`Asks for ${years}+ years (you: ${profile.yearsExperience})`);

  const score = Math.min(100, skills + title + experience + location);
  const rationale = `Matches ${matchedSkills.length} of ${wanted.length} detected skills`
    + (missingSkills.length ? `; not on your profile: ${missingSkills.join(', ')}` : '') + '.';

  return { score, matchedSkills, missingSkills, requiredYears: years, dealBreakers, reasons, rationale, breakdown: { skills, title, experience, location } };
}
