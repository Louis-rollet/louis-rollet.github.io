/**
 * Single access point for portfolio content. Every component imports from
 * here — never from the JSON directly — so privacy filtering and validation
 * happen in exactly one place, at build time.
 */
import raw from '../../portfolio-data-louis-rollet.en.json';
import type {
  Education,
  Experience,
  MasterTimepoint,
  Owner,
  PortfolioData,
  Project,
} from './types';

const data = raw as unknown as PortfolioData;

/* ------------------------------------------------------------------ */
/* Build-time validation: fail the build loudly on schema drift.       */
/* ------------------------------------------------------------------ */

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`[portfolio data] ${message}`);
}

assert(
  data.schemaVersion.startsWith('2.0'),
  `unsupported schemaVersion "${data.schemaVersion}" (expected 2.0*)`
);
assert(data.owner?.fullName, 'owner.fullName missing');
assert(Array.isArray(data.projects) && data.projects.length > 0, 'projects missing');
assert(Array.isArray(data.experience) && data.experience.length > 0, 'experience missing');
assert(Array.isArray(data.education) && data.education.length > 0, 'education missing');
assert(
  Array.isArray(data.masterTimeline?.timepoints) && data.masterTimeline.timepoints.length > 0,
  'masterTimeline.timepoints missing'
);
for (const project of data.projects) {
  assert(project.slug, `project ${project.id} missing slug`);
  assert(project.timeline?.timepoints, `project ${project.slug} missing timeline`);
}

/* ------------------------------------------------------------------ */
/* Privacy: schema 2.0 dropped per-field display flags, so the         */
/* allowlist lives here. The phone number must never reach HTML.       */
/* ------------------------------------------------------------------ */

const CONTACT_ALLOWLIST = ['email', 'github', 'linkedin', 'openreview', 'ninesliced'] as const;

export type PublicContacts = Partial<Record<(typeof CONTACT_ALLOWLIST)[number], string>>;

export function getOwner(): Omit<Owner, 'contacts'> & { contacts: PublicContacts } {
  const contacts: PublicContacts = {};
  for (const key of CONTACT_ALLOWLIST) {
    const value = data.owner.contacts[key];
    if (value) contacts[key] = value;
  }
  return { ...data.owner, contacts };
}

/* ------------------------------------------------------------------ */
/* Accessors                                                           */
/* ------------------------------------------------------------------ */

export const getHomepage = () => data.homepage;
export const getEducation = () => data.education;
export const getExperience = () => data.experience;
export const getProjects = () => data.projects;
export const getSkills = () => data.skills;
export const getLanguages = () => data.languages;
export const getAwards = () => data.awardsAndHighlights;
export const getVolunteeringAndInterests = () => data.volunteeringAndInterests;
export const getSeo = () => data.seo;
export const getMasterTimeline = (): MasterTimepoint[] => data.masterTimeline.timepoints;

export function getProject(slug: string): Project {
  const project = data.projects.find((p) => p.slug === slug);
  assert(project, `no project with slug "${slug}"`);
  return project;
}

export function getProjectById(id: string): Project | undefined {
  return data.projects.find((p) => p.id === id);
}

export function getExperienceById(id: string): Experience {
  const experience = data.experience.find((e) => e.id === id);
  assert(experience, `no experience with id "${id}"`);
  return experience;
}

export function getEducationById(id: string): Education {
  const education = data.education.find((e) => e.id === id);
  assert(education, `no education with id "${id}"`);
  return education;
}

/* ------------------------------------------------------------------ */
/* Date helpers (dates are "YYYY", "YYYY-MM" or "YYYY-MM-DD")          */
/* ------------------------------------------------------------------ */

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function formatDate(date: string | null | undefined, fallback = 'Present'): string {
  if (!date) return fallback;
  const [year, month] = date.split('-');
  if (!month) return year ?? fallback;
  const index = Number(month) - 1;
  return MONTHS[index] ? `${MONTHS[index]} ${year}` : (year ?? fallback);
}

export function formatRange(start?: string, end?: string | null): string {
  return `${formatDate(start, '')} — ${formatDate(end)}`.trim();
}

/** Sortable numeric value for a partial date ("2026" < "2026-05" < "2026-05-12"). */
export function dateValue(date: string): number {
  const [y = '0', m = '06', d = '15'] = date.split('-');
  return Number(y) * 10000 + Number(m) * 100 + Number(d);
}
