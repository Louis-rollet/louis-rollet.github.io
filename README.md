# louis-rollet.github.io

Personal portfolio — a scroll-driven "journey" through education, work and
projects, where each featured project is a fully themed world (palette,
typography and motifs derived from its actual logo).

Built with **Astro 6 + React islands**. Highlights:

- **Custom Hytale model loader**: `.blockymodel` / `.blockyanim` files are
  parsed directly into three.js geometry and animation — the Unstable Rifts
  bosses on the site are the actual in-game models.
- **SVG treasure-route journey**: the homepage path draws itself on scroll
  (GSAP ScrollTrigger), with waypoint pins and themed teaser cards that morph
  into project pages via view transitions.
- **Single source of truth**: all content comes from
  `portfolio-data-louis-rollet.en.json` (schema 2.0 with timelines). A
  build-time privacy allowlist keeps non-public contact fields out of HTML.
- **Asset pipeline**: drop raw screenshots/logos/models into `assets/`;
  `npm run prep` converts, renames and indexes them (see `assets/README.md`).

## Commands

| Command           | Action                                            |
| ----------------- | ------------------------------------------------- |
| `npm install`     | Install dependencies                              |
| `npm run dev`     | Prep assets + dev server at `localhost:4321`      |
| `npm run build`   | Prep assets + production build to `dist/`         |
| `npm run preview` | Serve the production build locally                |
| `npm run check`   | Type-check (`astro check`)                        |

## Deployment

Pushing to `main` triggers `.github/workflows/deploy.yml`, which builds the
site and deploys it to GitHub Pages. One-time setup: repository **Settings →
Pages → Source = "GitHub Actions"** (the workflow also attempts to enable
this automatically on first run).

## Content updates

- Edit `portfolio-data-louis-rollet.en.json` — pages, cards, timelines and
  the journey all re-derive from it at build time.
- Featured-project curation and the journey's milestone selection live in
  `src/lib/curation.ts`; theme palettes in `src/styles/themes/` +
  `src/lib/themes.ts`.
