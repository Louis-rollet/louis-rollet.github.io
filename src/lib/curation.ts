/**
 * Editorial decisions that schema 2.0 ("data-only") no longer carries:
 * which projects are featured, what the navigation contains, and which
 * masterTimeline milestones appear on the homepage journey.
 *
 * Content stays in the JSON; curation stays here.
 */
import {
  dateValue,
  getMasterTimeline,
  getProject,
  getProjects,
} from './portfolio';
import { DEFAULT_LOCALE, localizePath, type Locale } from './i18n';
import type { MasterTimepoint, Project } from './types';

/* ------------------------------------------------------------------ */
/* Featured projects (each has a bespoke themed page under /projects/) */
/* ------------------------------------------------------------------ */

export const FEATURED_SLUGS = [
  'bettermap',
  'unstable-rifts',
  'blackout',
  'electrain',
  'naucto',
  'epiwise-geospatial-llm-chatbot',
  'movie-recommendation-system',
  'klesia-dsn-anomaly-detection',
  'biotemporal-har',
  'job-finder-ai-company-search',
] as const;

export type FeaturedSlug = (typeof FEATURED_SLUGS)[number];

export const getFeaturedProjects = (locale: Locale = DEFAULT_LOCALE): Project[] =>
  FEATURED_SLUGS.map((slug) => getProject(slug, locale));

export const getArchiveProjects = (locale: Locale = DEFAULT_LOCALE): Project[] =>
  getProjects(locale).filter((p) => !(FEATURED_SLUGS as readonly string[]).includes(p.slug));

export const HOMEPAGE_FEATURED_SLUGS = [
  'bettermap',
  'unstable-rifts',
  'naucto',
  'epiwise-geospatial-llm-chatbot',
] as const;

export const getHomepageFeaturedProjects = (locale: Locale = DEFAULT_LOCALE): Project[] =>
  HOMEPAGE_FEATURED_SLUGS.map((slug) => getProject(slug, locale));

/** Every slug with its own page (featured + extra bespoke pages). */
export const BESPOKE_SLUGS: readonly string[] = [
  ...FEATURED_SLUGS,
];

/**
 * Link target for a project: its own page when one exists, otherwise the
 * archive anchored on its card (the archive auto-opens the card's details).
 */
export const projectHref = (slug: string, locale: Locale = DEFAULT_LOCALE): string =>
  localizePath(
    BESPOKE_SLUGS.includes(slug) ? `/projects/${slug}/` : `/projects/#${slug}`,
    locale
  );

/** Build-time guard: every featured slug must have a bespoke page file. */
export function assertFeaturedPagesExist(pageGlobs: Record<string, unknown>): void {
  const pages = Object.keys(pageGlobs).map((p) => p.split('/').pop()!.replace('.astro', ''));
  for (const slug of FEATURED_SLUGS) {
    if (!pages.includes(slug)) {
      throw new Error(`[curation] featured project "${slug}" has no page in src/pages/projects/`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */

export const NAV_ITEMS = [
  { key: 'nav.journey', href: '/journey/' },
  { key: 'nav.projects', href: '/projects/' },
  { key: 'nav.experience', href: '/experience/' },
  { key: 'nav.education', href: '/education/' },
  { key: 'nav.contact', href: '/#contact' },
] as const;

/* ------------------------------------------------------------------ */
/* Homepage journey                                                    */
/* ------------------------------------------------------------------ */

/** Milestone types that qualify as journey spine nodes. */
const JOURNEY_TYPES = new Set(['start', 'milestone', 'release', 'award', 'impact']);

/**
 * Duplicates/granularity drops. These events still exist on their detail
 * pages — the homepage journey only keeps one node per real-world moment.
 */
const JOURNEY_EXCLUDE_IDS = new Set([
  // mirrors of the same moment in another collection
  'project-klesia-dsn-anomaly-detection::klesia-project-start', // = exp-klesia start
  'project-epiwise-chatbot::epiwise-start', // = exp-geomatys start
  'education-epitech::epitech-tsinghua-exchange', // = tsinghua-exchange start
  'exp-ninesliced::ninesliced-contest-result', // = unstable-rifts award
  'education-epitech::epitech-naucto-greenlight', // = naucto greenlight jury
  'project-electrain::electrain-jam-start', // keep only the jam submission
  // the Blackout teaser card docks on the jam window; keep only the award
  'project-blackout::blackout-jam-start',
  'project-blackout::blackout-submission',
  // folded into the BetterMap / Naucto teaser cards as badges
  'project-bettermap::bettermap-release-1-2-0',
  'project-bettermap::bettermap-release-1-3-0',
  'project-bettermap::bettermap-community-support-peak',
  'project-bettermap::bettermap-most-downloaded-mod',
  'project-naucto::naucto-beta-access',
]);

/**
 * Where each featured project's themed teaser card docks on the journey.
 * Defaults to the project's timeline.startDate; overrides tell a better story.
 */
const TEASER_ANCHOR_OVERRIDES: Partial<Record<FeaturedSlug, string>> = {
  naucto: '2024-09', // project data says "2025" but development started in 2024
  'unstable-rifts': '2026-04-06', // the jam truly started 2026-03-05; dock the card after the "first version released" node
  'job-finder-ai-company-search': '2025-11', // Tsinghua Web IR course period
};

/* ------------------------------------------------------------------ */
/* Skills, tied to the work that proves them                           */
/* ------------------------------------------------------------------ */

export interface DomainSkill {
  label: string;
  /** Lowercased tokens matched against project.technologies. */
  match: string[];
}

export interface SkillDomain {
  /** Theme of the project family this domain belongs to (drives the card palette). */
  theme: 'klesia' | 'unstable-rifts' | 'job-finder' | 'epiwise' | 'naucto' | 'bettermap';
  title: Record<Locale, string>;
  skills: DomainSkill[];
}

export const SKILL_DOMAINS: SkillDomain[] = [
  {
    theme: 'klesia',
    title: { en: 'AI & Machine Learning', fr: 'IA & Machine Learning' },
    skills: [
      { label: 'PyTorch', match: ['pytorch'] },
      { label: 'Azure ML', match: ['azure ml'] },
      { label: 'LangChain / LangGraph', match: ['langchain', 'langgraph'] },
      { label: 'LLM agents & tool calling', match: ['llm', 'react', 'agents', 'mistral', 'rag'] },
      { label: 'Time-series ML', match: ['time-series', 'cnn-lstm', 'signal detection'] },
      { label: 'Recommender systems', match: ['recommendation', 'collaborative filtering'] },
      { label: 'Neural networks from scratch', match: ['neural network', 'relu', 'softmax'] },
    ],
  },
  {
    theme: 'job-finder',
    title: { en: 'Web, Backend & Real-time', fr: 'Web, Backend & Temps réel' },
    skills: [
      { label: 'React + TypeScript', match: ['react', 'typescript'] },
      { label: 'NestJS · Prisma · PostgreSQL', match: ['nestjs', 'prisma', 'postgresql'] },
      { label: 'WebRTC + Yjs collaboration', match: ['webrtc', 'yjs'] },
      { label: 'Docker & CI/CD', match: ['docker'] },
      { label: 'AWS S3 / CDN', match: ['aws s3', 'cdn'] },
      { label: 'OpenAPI & generated clients', match: ['openapi'] },
    ],
  },
  {
    theme: 'unstable-rifts',
    title: { en: 'Game Development', fr: 'Développement de jeux' },
    skills: [
      { label: 'Hytale modding (Java)', match: ['hytale', 'java'] },
      { label: 'Gameplay & combat systems', match: ['game systems', 'gameplay', 'game design', 'game balancing'] },
      { label: 'Godot / GDScript', match: ['godot', 'gdscript'] },
      { label: 'C++ engines & networking', match: ['c++', 'networking', 'game engine'] },
      { label: 'Ray tracing & graphics', match: ['ray tracing', 'computer graphics'] },
      { label: 'Release & community management', match: ['release management', 'community support'] },
    ],
  },
];

/** Programming-language → matching token in project.technologies. */
export const LANGUAGE_MATCH: Record<string, string[]> = {
  C: ['c'],
  'C++': ['c++'],
  Python: ['python'],
  Java: ['java', 'hytale'],
  TypeScript: ['typescript'],
  JavaScript: ['javascript', 'react'],
  SQL: ['postgresql', 'sql'],
  Shell: ['shell', 'linux'],
  Haskell: ['haskell'],
  GDScript: ['gdscript', 'godot'],
  GLSL: ['glsl', 'computer graphics'],
};

/** Projects whose technologies contain any of the given tokens. */
export function projectsMatching(tokens: string[], locale: Locale = DEFAULT_LOCALE): Project[] {
  const lowered = tokens.map((t) => t.toLowerCase().replaceAll('"', ''));
  return getProjects(locale).filter((project) =>
    project.technologies.some((tech) => {
      const lowTech = tech.toLowerCase();
      return lowered.some((token) =>
        token === 'c' ? lowTech === 'c' : lowTech.includes(token)
      );
    })
  );
}

/* ------------------------------------------------------------------ */
/* Hero "worlds & places" strip                                        */
/* ------------------------------------------------------------------ */

export interface HeroBadge {
  label: string;
  theme: string;
  href: string;
  /** Manifest key for a logo image; orgs without one get a monogram. */
  logoKey?: string;
  org?: string;
  kind?: 'education' | 'company';
}

export const HERO_WORLDS: HeroBadge[] = [
  { label: 'BetterMap', theme: 'bettermap', href: '/projects/bettermap/', logoKey: 'icons/bettermap/bettermap/bettermap-logo-vec-orange-nostar' },
  { label: 'Unstable Rifts', theme: 'unstable-rifts', href: '/projects/unstable-rifts/', logoKey: 'icons/unstablerifts/unstablerifts/unstablerifts-logo-256x256' },
  { label: 'Blackout', theme: 'blackout', href: '/projects/blackout/', logoKey: 'icons/blackout/logo' },
  { label: 'Naucto', theme: 'naucto', href: '/projects/naucto/', logoKey: 'icons/naucto/logo' },
  { label: 'EpiWise', theme: 'epiwise', href: '/projects/epiwise-geospatial-llm-chatbot/', logoKey: 'icons/epiwise/logo' },
];

export const HERO_PLACES: HeroBadge[] = [
  { label: 'EPITECH', theme: 'louis', href: '/education/education-epitech/', org: 'epitech', kind: 'education' },
  { label: 'Tsinghua', theme: 'louis', href: '/education/education-tsinghua-exchange/', org: 'tsinghua', kind: 'education' },
  { label: 'Ninesliced', theme: 'louis', href: '/experience/exp-ninesliced/', org: 'ninesliced', logoKey: 'icons/modding/modding/ninesliced-modding-mascot', kind: 'company' },
  { label: 'Geomatys', theme: 'louis', href: '/experience/exp-geomatys-epiwise/', org: 'geomatys', kind: 'company' },
  { label: 'Klesia', theme: 'louis', href: '/experience/exp-klesia/', org: 'klesia', kind: 'company' },
  { label: 'Coxidev', theme: 'louis', href: '/experience/exp-coxidev/', org: 'coxidev', kind: 'company' },
];

export interface JourneyTeaser {
  kind: 'teaser';
  date: string;
  project: Project;
}

export interface JourneyMilestone {
  kind: 'milestone';
  date: string;
  point: MasterTimepoint;
}

export type JourneyNode = JourneyTeaser | JourneyMilestone;

/**
 * The homepage journey: curated spine milestones + featured-project teaser
 * cards, merged chronologically (2020 baccalauréat → 2027 graduation).
 */
export function getJourneyNodes(locale: Locale = DEFAULT_LOCALE): JourneyNode[] {
  const milestones: JourneyNode[] = getMasterTimeline(locale)
    .filter((tp) => JOURNEY_TYPES.has(tp.type) && !JOURNEY_EXCLUDE_IDS.has(tp.id))
    .map((point) => ({ kind: 'milestone' as const, date: point.date, point }));

  const teasers: JourneyNode[] = FEATURED_SLUGS.map((slug) => {
    const project = getProject(slug, locale);
    const date =
      TEASER_ANCHOR_OVERRIDES[slug] ?? project.timeline.startDate ?? project.startDate ?? '2026';
    return { kind: 'teaser' as const, date, project };
  });

  return [...milestones, ...teasers].sort((a, b) => dateValue(a.date) - dateValue(b.date));
}
