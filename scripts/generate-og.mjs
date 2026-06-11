/**
 * Generates 1200×630 Open Graph share images: one default + one per theme,
 * composed from the theme palette and the project logo when available.
 * Output: public/og/*.png (gitignored along with public/assets).
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const sharp = require('sharp');

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'public', 'og');

const THEMES = [
  {
    id: 'default',
    bg: '#0e1420',
    accent: '#5eead4',
    accent2: '#f0b429',
    text: '#e8eaf0',
    title: 'Louis Rollet',
    subtitle: 'AI · Software Engineering · Game Development',
  },
  {
    id: 'bettermap',
    bg: '#f6ead0',
    accent: '#d96f1f',
    accent2: '#4a90c9',
    text: '#2a2237',
    title: 'BetterMap',
    subtitle: '824K+ downloads · Hytale map mod',
    logo: 'public/assets/icons/bettermap/bettermap/bettermap-logo-vec-orange-nostar.png',
  },
  {
    id: 'unstable-rifts',
    bg: '#16101e',
    accent: '#e8c547',
    accent2: '#9c5d8f',
    text: '#ece4f4',
    title: 'Unstable Rifts',
    subtitle: 'Award-winning Hytale roguelike game mode',
    logo: 'public/assets/icons/unstablerifts/unstablerifts/unstablerifts-logo-256x256.png',
  },
  {
    id: 'naucto',
    bg: '#1a1c2c',
    accent: '#e0d068',
    accent2: '#41a6f6',
    text: '#f4f4f4',
    title: 'Naucto',
    subtitle: 'Collaborative browser fantasy console',
    logo: 'public/assets/icons/naucto/logo.png',
  },
  {
    id: 'epiwise',
    bg: '#f4f9fb',
    accent: '#2a9d92',
    accent2: '#d9a521',
    text: '#0f2e3d',
    title: 'EpiWise LLM Chatbot',
    subtitle: 'Geospatial AI agent · LangGraph',
    logo: 'public/assets/icons/epiwise/logo.png',
  },
  {
    id: 'klesia',
    bg: '#0b1220',
    accent: '#22d3ee',
    accent2: '#e11d48',
    text: '#dbe4f3',
    title: 'Anomaly Detection',
    subtitle: 'PyTorch · Azure ML · insurance data',
  },
  {
    id: 'biotemporal',
    bg: '#faf8f4',
    accent: '#0d9488',
    accent2: '#7f1d1d',
    text: '#1c1917',
    title: 'BioTemporal-HAR',
    subtitle: 'Time-series research · wearable sensing',
  },
  {
    id: 'job-finder',
    bg: '#ffffff',
    accent: '#1a56db',
    accent2: '#188038',
    text: '#202124',
    title: 'Job Finder',
    subtitle: 'AI company search · Web IR',
  },
];

const escape = (value) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function svgFor(theme) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="1200" height="630" fill="${theme.bg}"/>
  <circle cx="1060" cy="-40" r="280" fill="${theme.accent2}" opacity="0.16"/>
  <circle cx="80" cy="640" r="220" fill="${theme.accent}" opacity="0.14"/>
  <path d="M80 520 C 300 480, 320 360, 560 380 S 980 300, 1120 220"
        fill="none" stroke="${theme.accent}" stroke-width="6"
        stroke-dasharray="2 26" stroke-linecap="round" opacity="0.8"/>
  <circle cx="1120" cy="220" r="16" fill="${theme.accent2}"/>
  <circle cx="1120" cy="220" r="7" fill="${theme.bg}"/>
  <text x="90" y="300" font-family="Arial, Helvetica, sans-serif" font-size="86"
        font-weight="800" fill="${theme.text}">${escape(theme.title)}</text>
  <text x="92" y="370" font-family="Arial, Helvetica, sans-serif" font-size="36"
        fill="${theme.accent}">${escape(theme.subtitle)}</text>
  <text x="92" y="560" font-family="Arial, Helvetica, sans-serif" font-size="28"
        fill="${theme.text}" opacity="0.7">louis-rollet.github.io</text>
</svg>`;
}

await fs.mkdir(OUT, { recursive: true });

for (const theme of THEMES) {
  let image = sharp(Buffer.from(svgFor(theme))).png();

  if (theme.logo) {
    try {
      const logo = await sharp(path.join(ROOT, theme.logo))
        .resize(220, 220, { fit: 'inside' })
        .toBuffer();
      image = sharp(await image.toBuffer()).composite([{ input: logo, top: 60, left: 900 }]);
    } catch {
      // logo missing — ship the text-only version
    }
  }

  await image.png().toFile(path.join(OUT, `og-${theme.id}.png`));
}

// favicon-derived touch icon
const pin = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="7" fill="#0e1420"/>
  <path d="M16 5a8.5 8.5 0 0 1 8.5 8.5C24.5 20 16 27 16 27S7.5 20 7.5 13.5A8.5 8.5 0 0 1 16 5Z" fill="#5eead4"/>
  <circle cx="16" cy="13.5" r="3.6" fill="#0e1420"/>
</svg>`;
await sharp(Buffer.from(pin)).resize(180, 180).png().toFile(path.join(ROOT, 'public', 'apple-touch-icon.png'));

console.log(`[generate-og] ${THEMES.length} share images + touch icon`);
