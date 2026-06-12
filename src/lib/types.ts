/**
 * TypeScript model of portfolio-data-louis-rollet.en.json
 * (schemaVersion "2.0-data-only-with-timelines").
 *
 * The JSON is the single source of truth for content; these types are the
 * contract the site is built against. portfolio.ts validates the critical
 * parts at build time and fails the build loudly on drift.
 */

export type DatePrecision = 'day' | 'month' | 'year';

export interface Timepoint {
  id: string;
  date: string;
  endDate: string | null;
  precision: DatePrecision;
  approximate: boolean;
  type: string;
  title: string;
  description?: string;
  tags?: string[];
  status?: string | null;
  metrics?: ProjectMetric[];
  links?: LinkRef[];
  lane: string;
}

export interface RecurringTimepoint {
  id: string;
  startDate: string;
  endDate: string | null;
  precision: DatePrecision;
  frequency: string;
  title: string;
  description?: string;
  tags?: string[];
  lane: string;
}

export interface TimelineLane {
  id: string;
  label: string;
  order: number;
}

export interface Timeline {
  startDate: string;
  endDate: string | null;
  precision: DatePrecision;
  summary: string;
  lanes: TimelineLane[];
  timepoints: Timepoint[];
  recurringTimepoints?: RecurringTimepoint[];
}

export interface MasterTimepoint {
  id: string;
  parentId: string;
  parentTitle: string;
  collection: 'education' | 'experience' | 'projects';
  date: string;
  endDate: string | null;
  precision: DatePrecision;
  approximate: boolean;
  type: string;
  title: string;
  lane: string;
  status: string | null;
}

export interface LinkRef {
  type?: string;
  label: string;
  url: string;
}

export interface ProjectMetric {
  label: string;
  value: string;
  displayValue?: string;
}

export interface ProjectAward {
  title: string;
  placement?: string;
  prize?: string;
  date?: string;
  organizers?: string[];
}

export interface Project {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  category: string;
  status: string;
  startDate?: string;
  endDate?: string | null;
  teamSize?: string;
  role?: string;
  shortDescription: string;
  longDescription?: string;
  problem?: string;
  solution?: string;
  responsibilities?: string[];
  features?: string[];
  awards?: ProjectAward[];
  metrics?: ProjectMetric[];
  technologies: string[];
  links?: LinkRef[];
  timeline: Timeline;
  tags?: string[];
  authors?: string[];
  keywords?: string[];
}

export interface Experience {
  id: string;
  organization: string;
  role: string;
  location?: string;
  startDate: string;
  endDate: string | null;
  current: boolean;
  type: string;
  summary: string;
  responsibilities?: string[];
  achievements?: string[];
  technologies?: string[];
  relatedProjectIds?: string[];
  timeline: Timeline;
}

export interface Education {
  id: string;
  institution: string;
  schoolOrDepartment?: string;
  location?: string;
  type: string;
  degreeOrProgram: string;
  startDate: string;
  endDate: string;
  gpa?: string;
  status?: string;
  description?: string;
  courses?: string[];
  activities?: string[];
  highlights?: string[];
  relatedProjectIds?: string[];
  timeline: Timeline;
}

export interface OwnerContacts {
  email?: string;
  academicEmail?: string;
  phone?: string;
  github?: string;
  linkedin?: string;
  openreview?: string;
  ninesliced?: string;
  [key: string]: string | undefined;
}

export interface SocialLink {
  label: string;
  url: string;
}

export interface Owner {
  fullName: string;
  preferredName: string;
  currentTitle: string;
  headline: string;
  shortBio: string;
  longBio: string;
  location: { base: string; currentContext?: string };
  contacts: OwnerContacts;
  availability?: {
    status: string;
    summary?: string;
    preferredDomains?: string[];
  };
  socialLinks?: SocialLink[];
}

export interface HighlightMetric {
  label: string;
  value: string;
}

export interface Homepage {
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    highlightMetrics: HighlightMetric[];
  };
  aboutCards: { title: string; description: string }[];
}

export interface ProgrammingLanguage {
  name: string;
  level: string;
}

export interface Skills {
  programmingLanguages: ProgrammingLanguage[];
  aiAndData: string[];
  webAndBackend: string[];
  realtimeAndCollaboration: string[];
  gameDevelopment: string[];
  geospatial: string[];
  tools: string[];
  topSkills?: string[];
}

export interface SpokenLanguage {
  language: string;
  level: string;
  cefr?: string;
}

export interface Award {
  id: string;
  title: string;
  result?: string;
  prize?: string;
  date?: string;
  projectId?: string;
  organizers?: string[];
}

export interface VolunteeringAndInterests {
  volunteering: { title: string }[];
  interests: { name: string; details?: string }[];
}

export interface Seo {
  siteTitle: string;
  siteDescription: string;
  keywords: string[];
}

export interface PortfolioData {
  schemaVersion: string;
  generatedAt: string;
  language: string;
  owner: Owner;
  homepage: Homepage;
  education: Education[];
  experience: Experience[];
  projects: Project[];
  skills: Skills;
  languages: SpokenLanguage[];
  awardsAndHighlights: Award[];
  volunteeringAndInterests: VolunteeringAndInterests;
  seo: Seo;
  masterTimeline: { timepoints: MasterTimepoint[] };
}
