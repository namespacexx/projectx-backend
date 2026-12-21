import type {
  CompanyProfileRecord,
  PersonalProfileRecord,
  UserRecord,
} from '../../database/schema';

export interface ProfileCompletionResult {
  percentage: number;
  completedSteps: string[];
  missingSteps: string[];
}

export function calculateProfileCompletion(
  user: UserRecord,
  personal: PersonalProfileRecord | null | undefined,
  company: CompanyProfileRecord | null | undefined,
): ProfileCompletionResult {
  const checks: Array<{ label: string; done: boolean }> = [
    { label: 'Account roles selected', done: (user.roles?.length ?? 0) > 0 },
    { label: 'Industry & location set', done: Boolean(user.industry && user.primaryLocation) },
    { label: 'Personal headline & bio', done: Boolean(personal?.headline && personal?.about) },
    { label: 'Skills & expertise added', done: (personal?.skills?.length ?? 0) > 0 },
    { label: 'Company profile created', done: Boolean(company?.companyName && company?.description) },
    {
      label: 'Business details (GSTIN / capabilities)',
      done: Boolean(company?.gstin || company?.manufacturingCapabilities || company?.website),
    },
  ];

  const completedSteps = checks.filter((c) => c.done).map((c) => c.label);
  const missingSteps = checks.filter((c) => !c.done).map((c) => c.label);
  const percentage = Math.round((completedSteps.length / checks.length) * 100);

  return { percentage, completedSteps, missingSteps };
}
