import { templateDraft, type Draft } from './tailor';
import type { MatchResult, NormalizedJob, Profile } from './types';

export interface LlmProvider {
  name: string;
  rationale(job: NormalizedJob, profile: Profile, match: MatchResult): Promise<string>;
  draft(job: NormalizedJob, profile: Profile, match: MatchResult): Promise<Draft>;
  parseResume?(text: string): Promise<Partial<Profile>>;
}

/** Offline provider: deterministic and built only from profile text. */
export const heuristicProvider: LlmProvider = {
  name: 'template',
  rationale: async (_job, _profile, match) => match.rationale,
  draft: async (job, profile, match) => templateDraft(job, profile, match),
};
