import { norm } from './text';
import type { Mode, Settings, Status } from './types';

const TRANSITIONS: Record<Status, Status[]> = {
  Discovered: ['Shortlisted', 'Prepared', 'Applied', 'Rejected'],
  Shortlisted: ['Discovered', 'Prepared', 'Applied', 'Rejected'],
  Prepared: ['Shortlisted', 'Applied', 'Rejected'],
  Applied: ['Interview', 'Offer', 'Rejected'],
  Interview: ['Applied', 'Offer', 'Rejected'],
  Offer: ['Interview', 'Rejected'],
  Rejected: ['Discovered', 'Shortlisted'],
};

export const canTransition = (from: Status, to: Status) => TRANSITIONS[from].includes(to);

export function effectiveMode(settings: Settings, source: string, company: string): Mode {
  const override = Object.entries(settings.companyModes).find(([c]) => norm(c) === norm(company))?.[1];
  return override ?? settings.sources[source]?.mode ?? 'review';
}

export interface SubmitContext {
  settings: Settings;
  trigger: 'user' | 'auto';
  mode: Mode;
  status: Status;
  company: string;
  score: number;
  dealBreakers: string[];
  approved: boolean;
  submittedToday: number;
  canFormFill: boolean;
  needsManual: boolean;
}

export type Decision = { action: 'submit' | 'dry_run' | 'block'; reason: string };
const block = (reason: string): Decision => ({ action: 'block', reason });

/** The single gate every submission passes through. */
export function decideSubmission(c: SubmitContext): Decision {
  const s = c.settings;
  if (s.killSwitch) return block('Kill switch is on');
  if (!['Discovered', 'Shortlisted', 'Prepared'].includes(c.status)) return block(`Job is already ${c.status}`);
  if (!c.canFormFill) return block('This source does not support automated submission; apply manually');
  if (c.needsManual) return block('Job needs manual action');
  if (c.submittedToday >= s.dailyCap) return block(`Daily cap of ${s.dailyCap} reached`);
  if (c.mode === 'assisted') return block('Assisted mode: use "Open prefilled" and submit it yourself');
  if (c.trigger === 'user') {
    if (!c.approved) return block('Approve the prepared materials first');
  } else {
    if (c.mode !== 'auto') return block(`Mode is ${c.mode}, not auto`);
    if (c.score < s.autoThreshold) return block(`Score ${c.score} is below auto threshold ${s.autoThreshold}`);
    if (c.dealBreakers.length) return block(`Deal-breakers: ${c.dealBreakers.join('; ')}`);
    if (s.allowCompanies.length && !s.allowCompanies.some((a) => norm(a) === norm(c.company))) return block('Company is not on the allowlist');
  }
  return s.dryRun ? { action: 'dry_run', reason: 'Dry run is on: nothing will be sent' } : { action: 'submit', reason: 'ok' };
}
