# Assets — source dump

Drop raw assets anywhere in this folder; `npm run prep` (runs automatically
before `dev` and `build`) normalizes everything into `public/assets/`:

- Names are kebab-cased (`Unstable Rifts/wiki/Boss health.png` →
  `unstable-rifts/wiki/boss-health.webp`) — spaces and accents are fine here.
- Large PNG/JPG are converted to WebP (max 1920 px wide; `bigmap` and `wiki/`
  images up to 4096 px). PNGs under 50 KB are kept as-is so pixel art stays
  crisp.
- `.glb` / `.gltf` / `.blockymodel` / their textures are copied verbatim and
  indexed into a manifest the 3D viewer reads. When a matching `.glb` or
  `.gltf` sits next to a `.blockymodel`, `.glb` is preferred.
- The manifest lives at `src/lib/assets-manifest.json` (generated, gitignored).

Components look assets up by key; anything missing renders a designed
placeholder, so partial asset drops never break a page.

## Folder layout

```
assets/
├── icons/<project>/…      project logos (SVG + PNG)
├── images/<project>/…     screenshots & art per project
└── models/<category>/<Entity>/{Model|model}/*.{glb,gltf,blockymodel} + *.png
```

The model entity convention: the folder holding `Model/` is one entity; PNGs
in subfolders (e.g. `acid/`, `fire/`) become selectable texture variants in
the viewer. Embedded `idle` animation clips in GLB/glTF files play
automatically.

## QA page

`/dev/models` (noindexed) renders every model in the manifest with clip and
skin switchers — open it after adding models to verify them.

## Nice-to-add list (site shows placeholders meanwhile)

- **Unstable Rifts trailer**: set `TRAILER_ID` at the top of
  `src/pages/projects/unstable-rifts.astro` once the video is on YouTube.
- Short looping gameplay clips (webm, < 3 MB) for BetterMap / Unstable Rifts.
- Logos for EPITECH, Tsinghua, Klesia, Geomatys, Coxidev, CurseForge
  (`icons/orgs/…`) to decorate the experience pages.
- A portrait or voxel avatar (`images/shared/portrait.*`) for the hero.
- CV PDF for a download button.
- EpiWise platform screenshot, Job Finder screenshot, BioTemporal paper
  figure.
