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
import type { MasterTimepoint, Project } from './types';

/* ------------------------------------------------------------------ */
/* Featured projects (each has a bespoke themed page under /projects/) */
/* ------------------------------------------------------------------ */

export const FEATURED_SLUGS = [
  'bettermap',
  'unstable-rifts',
  'naucto',
  'epiwise-geospatial-llm-chatbot',
  'klesia-dsn-anomaly-detection',
  'biotemporal-har',
  'job-finder-ai-company-search',
] as const;

export type FeaturedSlug = (typeof FEATURED_SLUGS)[number];

export const getFeaturedProjects = (): Project[] =>
  FEATURED_SLUGS.map((slug) => getProject(slug));

export const getArchiveProjects = (): Project[] =>
  getProjects().filter((p) => !(FEATURED_SLUGS as readonly string[]).includes(p.slug));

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
  { label: 'Journey', href: '/#journey' },
  { label: 'Projects', href: '/projects/' },
  { label: 'Skills', href: '/#skills' },
  { label: 'Contact', href: '/#contact' },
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
  'job-finder-ai-company-search': '2025-11', // Tsinghua Web IR course period
};

/* ------------------------------------------------------------------ */
/* Skills, tied to the work that proves them                           */
/* ------------------------------------------------------------------ */

export interface SkillDomain {
  /** Theme of the world this domain belongs to (drives the card palette). */
  theme: 'klesia' | 'unstable-rifts' | 'job-finder' | 'epiwise' | 'naucto' | 'bettermap';
  title: string;
  /** Curated headline skills — the proof lives in the linked projects. */
  skills: string[];
  /** Slugs of projects where these skills shipped. */
  projectSlugs: string[];
}

export const SKILL_DOMAINS: SkillDomain[] = [
  {
    theme: 'klesia',
    title: 'AI & Machine Learning',
    skills: ['PyTorch', 'Azure ML', 'LangChain / LangGraph', 'LLM agents & tool calling', 'Time-series ML', 'Neural networks from scratch'],
    projectSlugs: [
      'klesia-dsn-anomaly-detection',
      'epiwise-geospatial-llm-chatbot',
      'biotemporal-har',
      'neural-network-scratch',
      'movie-recommendation-system',
    ],
  },
  {
    theme: 'job-finder',
    title: 'Web, Backend & Real-time',
    skills: ['React + TypeScript', 'NestJS · Prisma · PostgreSQL', 'WebRTC + Yjs collaboration', 'Docker & CI/CD', 'AWS S3 / CDN', 'OpenAPI & generated clients'],
    projectSlugs: ['naucto', 'job-finder-ai-company-search', 'area'],
  },
  {
    theme: 'unstable-rifts',
    title: 'Game Development',
    skills: ['Hytale modding (Java)', 'Gameplay & combat systems', 'Godot / GDScript', 'C++ engines & networking', 'Ray tracing & graphics', 'Release & community management'],
    projectSlugs: ['bettermap', 'unstable-rifts', 'hylamity', 'electrain', 'r-type', 'raytracer'],
  },
];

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
}

export const HERO_WORLDS: HeroBadge[] = [
  { label: 'BetterMap', theme: 'bettermap', href: '/projects/bettermap/', logoKey: 'icons/bettermap/bettermap/bettermap-logo-vec-orange-nostar' },
  { label: 'Unstable Rifts', theme: 'unstable-rifts', href: '/projects/unstable-rifts/', logoKey: 'icons/unstablerifts/unstablerifts/unstablerifts-logo-256x256' },
  { label: 'Naucto', theme: 'naucto', href: '/projects/naucto/', logoKey: 'icons/naucto/logo' },
  { label: 'EpiWise', theme: 'epiwise', href: '/projects/epiwise-geospatial-llm-chatbot/', logoKey: 'icons/epiwise/logo' },
  { label: 'Anomaly ML', theme: 'klesia', href: '/projects/klesia-dsn-anomaly-detection/' },
  { label: 'BioTemporal', theme: 'biotemporal', href: '/projects/biotemporal-har/' },
  { label: 'Job Finder', theme: 'job-finder', href: '/projects/job-finder-ai-company-search/' },
];

export const HERO_PLACES: HeroBadge[] = [
  { label: 'EPITECH', theme: 'louis', href: '/#journey', org: 'epitech' },
  { label: 'Tsinghua', theme: 'louis', href: '/#journey', org: 'tsinghua' },
  { label: 'Ninesliced', theme: 'louis', href: '/experience/exp-ninesliced/', org: 'ninesliced', logoKey: 'icons/modding/modding/ninesliced-modding-mascot' },
  { label: 'Geomatys', theme: 'louis', href: '/experience/exp-geomatys-epiwise/', org: 'geomatys' },
  { label: 'Klesia', theme: 'louis', href: '/experience/exp-klesia/', org: 'klesia' },
  { label: 'Coxidev', theme: 'louis', href: '/experience/exp-coxidev/', org: 'coxidev' },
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
export function getJourneyNodes(): JourneyNode[] {
  const milestones: JourneyNode[] = getMasterTimeline()
    .filter((tp) => JOURNEY_TYPES.has(tp.type) && !JOURNEY_EXCLUDE_IDS.has(tp.id))
    .map((point) => ({ kind: 'milestone' as const, date: point.date, point }));

  const teasers: JourneyNode[] = FEATURED_SLUGS.map((slug) => {
    const project = getProject(slug);
    const date =
      TEASER_ANCHOR_OVERRIDES[slug] ?? project.timeline.startDate ?? project.startDate ?? '2026';
    return { kind: 'teaser' as const, date, project };
  });

  return [...milestones, ...teasers].sort((a, b) => dateValue(a.date) - dateValue(b.date));
}
