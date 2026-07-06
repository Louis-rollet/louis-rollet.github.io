/**
 * Single access point for portfolio content. Every component imports from
 * here — never from the JSON directly — so privacy filtering and validation
 * happen in exactly one place, at build time.
 */
import rawEn from '../../portfolio-data-louis-rollet.en.json';
import rawFr from '../../portfolio-data-louis-rollet.fr.json';
import { DEFAULT_LOCALE, type Locale } from './i18n';
import type {
  Education,
  Experience,
  MasterTimepoint,
  Owner,
  PortfolioData,
  Project,
} from './types';

const DATA_BY_LOCALE: Record<Locale, PortfolioData> = {
  en: rawEn as unknown as PortfolioData,
  fr: rawFr as unknown as PortfolioData,
};

const dataFor = (locale: Locale = DEFAULT_LOCALE): PortfolioData =>
  DATA_BY_LOCALE[locale] ?? DATA_BY_LOCALE[DEFAULT_LOCALE];

/* ------------------------------------------------------------------ */
/* Build-time validation: fail the build loudly on schema drift.       */
/* ------------------------------------------------------------------ */

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`[portfolio data] ${message}`);
}

for (const [locale, data] of Object.entries(DATA_BY_LOCALE)) {
  assert(
    data.schemaVersion.startsWith('2.0'),
    `${locale}: unsupported schemaVersion "${data.schemaVersion}" (expected 2.0*)`
  );
  assert(data.owner?.fullName, `${locale}: owner.fullName missing`);
  assert(Array.isArray(data.projects) && data.projects.length > 0, `${locale}: projects missing`);
  assert(Array.isArray(data.experience) && data.experience.length > 0, `${locale}: experience missing`);
  assert(Array.isArray(data.education) && data.education.length > 0, `${locale}: education missing`);
  assert(
    Array.isArray(data.masterTimeline?.timepoints) && data.masterTimeline.timepoints.length > 0,
    `${locale}: masterTimeline.timepoints missing`
  );
  for (const project of data.projects) {
    assert(project.slug, `${locale}: project ${project.id} missing slug`);
    assert(project.timeline?.timepoints, `${locale}: project ${project.slug} missing timeline`);
  }
}

/* ------------------------------------------------------------------ */
/* Privacy: schema 2.0 dropped per-field display flags, so the         */
/* allowlist lives here. The phone number must never reach HTML.       */
/* ------------------------------------------------------------------ */

const CONTACT_ALLOWLIST = ['email', 'github', 'linkedin', 'openreview', 'ninesliced'] as const;

export type PublicContacts = Partial<Record<(typeof CONTACT_ALLOWLIST)[number], string>>;

export function getOwner(locale: Locale = DEFAULT_LOCALE): Omit<Owner, 'contacts'> & { contacts: PublicContacts } {
  const data = dataFor(locale);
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

export const getHomepage = (locale: Locale = DEFAULT_LOCALE) => dataFor(locale).homepage;
export const getEducation = (locale: Locale = DEFAULT_LOCALE) => dataFor(locale).education;
export const getExperience = (locale: Locale = DEFAULT_LOCALE) => dataFor(locale).experience;
export const getProjects = (locale: Locale = DEFAULT_LOCALE) => dataFor(locale).projects;
export const getSkills = (locale: Locale = DEFAULT_LOCALE) => dataFor(locale).skills;
export const getLanguages = (locale: Locale = DEFAULT_LOCALE) => dataFor(locale).languages;
export const getAwards = (locale: Locale = DEFAULT_LOCALE) => dataFor(locale).awardsAndHighlights;
export const getVolunteeringAndInterests = (locale: Locale = DEFAULT_LOCALE) => dataFor(locale).volunteeringAndInterests;
export const getSeo = (locale: Locale = DEFAULT_LOCALE) => dataFor(locale).seo;
export const getMasterTimeline = (locale: Locale = DEFAULT_LOCALE): MasterTimepoint[] =>
  dataFor(locale).masterTimeline.timepoints;

export function getProject(slug: string, locale: Locale = DEFAULT_LOCALE): Project {
  const data = dataFor(locale);
  const project = data.projects.find((p) => p.slug === slug);
  assert(project, `no project with slug "${slug}"`);
  return project;
}

export function getProjectById(id: string, locale: Locale = DEFAULT_LOCALE): Project | undefined {
  return dataFor(locale).projects.find((p) => p.id === id);
}

export function getExperienceById(id: string, locale: Locale = DEFAULT_LOCALE): Experience {
  const data = dataFor(locale);
  const experience = data.experience.find((e) => e.id === id);
  assert(experience, `no experience with id "${id}"`);
  return experience;
}

export function getEducationById(id: string, locale: Locale = DEFAULT_LOCALE): Education {
  const data = dataFor(locale);
  const education = data.education.find((e) => e.id === id);
  assert(education, `no education with id "${id}"`);
  return education;
}

/* ------------------------------------------------------------------ */
/* Date helpers (dates are "YYYY", "YYYY-MM" or "YYYY-MM-DD")          */
/* ------------------------------------------------------------------ */

const MONTHS: Record<Locale, string[]> = {
  en: [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ],
  fr: [
    'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
    'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.',
  ],
};

export function formatDate(
  date: string | null | undefined,
  fallback = 'Present',
  locale: Locale = DEFAULT_LOCALE
): string {
  if (!date) return fallback;
  const [year, month] = date.split('-');
  if (!month) return year ?? fallback;
  const index = Number(month) - 1;
  const months = MONTHS[locale] ?? MONTHS[DEFAULT_LOCALE];
  return months[index] ? `${months[index]} ${year}` : (year ?? fallback);
}

export function formatRange(
  start?: string,
  end?: string | null,
  locale: Locale = DEFAULT_LOCALE
): string {
  const fallback = locale === 'fr' ? 'Aujourd’hui' : 'Present';
  const from = formatDate(start, '', locale);
  const to = formatDate(end, fallback, locale);
  // single-month projects (jams) read better as one date than "Jun - Jun"
  if (from === to) return from;
  return `${from} - ${to}`.trim();
}

/** Sortable numeric value for a partial date ("2026" < "2026-05" < "2026-05-12"). */
export function dateValue(date: string): number {
  const [y = '0', m = '06', d = '15'] = date.split('-');
  return Number(y) * 10000 + Number(m) * 100 + Number(d);
}
