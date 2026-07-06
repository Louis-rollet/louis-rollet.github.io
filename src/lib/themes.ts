/**
 * Theme registry. Palettes are grounded in the actual project logos
 * (assets/icons/*) and company branding — see src/styles/themes/*.css for
 * the CSS custom-property definitions; this file carries the metadata the
 * layouts need (meta theme-color, logo asset key, accent for OG images).
 */
import type { FeaturedSlug } from './curation';

export type ThemeId =
  | 'louis'
  | 'bettermap'
  | 'unstable-rifts'
  | 'blackout'
  | 'naucto'
  | 'epiwise'
  | 'klesia'
  | 'biotemporal'
  | 'job-finder';

export interface ThemeMeta {
  id: ThemeId;
  /** <meta name="theme-color"> — the page background. */
  themeColor: string;
  /** Main accent, used for OG images and decorations. */
  accent: string;
  /** Manifest key of the project logo, when one exists. */
  logoKey?: string;
  /** Short label describing the world, shown on teaser cards. */
  vibe: string;
}

/** Per-project logos (only a project's OWN logo — never the theme's). */
export const PROJECT_LOGO: Record<string, string> = {
  bettermap: 'icons/bettermap/bettermap/bettermap-logo-vec-orange-nostar',
  'unstable-rifts': 'icons/unstablerifts/unstablerifts/unstablerifts-logo-256x256',
  blackout: 'icons/blackout/logo',
  naucto: 'icons/naucto/logo',
  'epiwise-geospatial-llm-chatbot': 'icons/epiwise/logo',
  hylamity: 'icons/hylamity/hylamity-icon-no-background',
  electrain: 'icons/electrain/logo',
  'r-type': 'icons/r-type/logo',
};

export const THEMES: Record<ThemeId, ThemeMeta> = {
  louis: {
    id: 'louis',
    themeColor: '#edf3fb',
    accent: '#1a8fd1',
    vibe: 'Game & AI engineering',
  },
  bettermap: {
    id: 'bettermap',
    themeColor: '#f6ead0',
    accent: '#ee8a3c',
    logoKey: 'icons/bettermap/bettermap/bettermap-logo-vec-orange-nostar',
    vibe: 'Cartography & exploration',
  },
  'unstable-rifts': {
    id: 'unstable-rifts',
    themeColor: '#16101e',
    accent: '#c9a227',
    logoKey: 'icons/unstablerifts/unstablerifts/unstablerifts-logo-transp',
    vibe: 'Voxel dungeon crawl',
  },
  blackout: {
    id: 'blackout',
    themeColor: '#14120b',
    accent: '#ffc72e',
    logoKey: 'icons/blackout/logo',
    vibe: 'Co-op backrooms escape',
  },
  naucto: {
    id: 'naucto',
    themeColor: '#1a1c2c',
    accent: '#e0d068',
    logoKey: 'icons/naucto/logo',
    vibe: 'Fantasy console',
  },
  epiwise: {
    id: 'epiwise',
    themeColor: '#f4f9fb',
    accent: '#3dafa3',
    logoKey: 'icons/epiwise/logo',
    vibe: 'Geospatial intelligence',
  },
  klesia: {
    id: 'klesia',
    themeColor: '#f8f5f1',
    accent: '#f59c00',
    vibe: 'Insurance data science',
  },
  biotemporal: {
    id: 'biotemporal',
    themeColor: '#faf8f4',
    accent: '#0d9488',
    vibe: 'Time-series research',
  },
  'job-finder': {
    id: 'job-finder',
    themeColor: '#ffffff',
    accent: '#1a56db',
    vibe: 'Intelligent search',
  },
};

/** Featured project slug → theme. */
export const PROJECT_THEME: Record<FeaturedSlug, ThemeId> = {
  bettermap: 'bettermap',
  'unstable-rifts': 'unstable-rifts',
  blackout: 'blackout',
  electrain: 'naucto',
  naucto: 'naucto',
  'epiwise-geospatial-llm-chatbot': 'epiwise',
  'movie-recommendation-system': 'epiwise',
  'klesia-dsn-anomaly-detection': 'klesia',
  'biotemporal-har': 'biotemporal',
  'job-finder-ai-company-search': 'job-finder',
};

/** Archive (non-featured) projects reuse the closest world as a mini-theme. */
export const ARCHIVE_PROJECT_THEME: Record<string, ThemeId> = {
  hylamity: 'unstable-rifts',
  'r-type': 'naucto',
  raytracer: 'biotemporal',
  zappy: 'naucto',
  arcade: 'naucto',
  corewar: 'naucto',
  'neural-network-scratch': 'epiwise',
  area: 'job-finder',
};

export function getProjectTheme(slug: string): ThemeMeta {
  const id = (PROJECT_THEME as Record<string, ThemeId>)[slug] ?? ARCHIVE_PROJECT_THEME[slug] ?? 'louis';
  return THEMES[id];
}

/** Org logos available in assets (others render a monogram). */
export const ORG_LOGO: Record<string, string> = {
  coxidev: 'icons/coxidev/logo',
  epitech: 'icons/epitech/logo',
  geomatys: 'icons/geomatys/logo',
  klesia: 'icons/klesia/logo',
  ninesliced: 'icons/modding/modding/ninesliced-modding-mascot',
  tsinghua: 'icons/tsinghua/logo',
};

/** Experience / education id → org accent handled via [data-org] in orgs.css. */
export const ORG_OF: Record<string, string> = {
  'exp-ninesliced': 'ninesliced',
  'exp-geomatys-epiwise': 'geomatys',
  'exp-coxidev': 'coxidev',
  'exp-klesia': 'klesia',
  'education-tsinghua-exchange': 'tsinghua',
  'education-epitech': 'epitech',
  'education-baccalaureate': 'lycee',
};
