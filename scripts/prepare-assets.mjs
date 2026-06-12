/**
 * Asset preparation pipeline: assets/ (user-managed source dump) → public/assets/ (web-ready).
 *
 * - Normalizes messy names ("Unstable Rifts/wiki/Boss health.png" → "unstable-rifts/wiki/boss-health.webp")
 * - Converts large raster images to WebP via sharp (small PNGs are kept as-is: pixel art stays crisp)
 * - Copies Hytale .glb/.gltf/.blockymodel models + textures verbatim
 * - Emits src/lib/assets-manifest.json: an index of every image (with dimensions) and every
 *   3D model entity (model + texture) for build-time lookups.
 *
 * Incremental: outputs are skipped when newer than their source. Delete public/assets to force.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const sharp = require('sharp');

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'assets');
const OUT = path.join(ROOT, 'public', 'assets');
const MANIFEST = path.join(ROOT, 'src', 'lib', 'assets-manifest.json');

const RASTER = new Set(['.png', '.jpg', '.jpeg', '.webp']);
// PNGs below this size are pixel art / tiny icons → copied untouched.
const PIXEL_ART_MAX_BYTES = 50 * 1024;
const DEFAULT_MAX_WIDTH = 1920;
// Big gameplay captures and the world map deserve more resolution (pan/zoom viewer).
const LARGE_MAX_WIDTH = 4096;
const WEBP_QUALITY = 82;

/** kebab-case a single path segment, dropping diacritics and noise chars. */
function kebab(segment) {
  return segment
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[@']/g, '')
    .replace(/[^a-zA-Z0-9.]+/g, '-')
    .replace(/\.(?=.*\.)/g, '-') // keep only the final dot (extension)
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

/** Normalize a path relative to assets/ → web path segments. */
function normalizeRel(rel) {
  return rel.split(path.sep).map(kebab).join('/');
}

async function* walk(dir) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

async function isFresh(src, out) {
  try {
    const [s, o] = await Promise.all([fs.stat(src), fs.stat(out)]);
    return o.mtimeMs >= s.mtimeMs;
  } catch {
    return false;
  }
}

async function ensureDirFor(file) {
  await fs.mkdir(path.dirname(file), { recursive: true });
}

const manifest = { images: {}, models: [], docs: {} };
let converted = 0;
let copied = 0;
let skipped = 0;

/** Documents (CV, papers…): assets/docs/** copied verbatim to public/docs/. */
async function processDocs() {
  for await (const file of walk(path.join(SRC, 'docs'))) {
    const rel = path.relative(SRC, file);
    const normalized = normalizeRel(rel);
    const outFile = path.join(OUT, normalized);
    if (!(await isFresh(file, outFile))) {
      await ensureDirFor(outFile);
      await fs.copyFile(file, outFile);
      copied++;
    } else skipped++;
    // keyed by basename without extension: "cv-louis-rollet.pdf" → "cv-louis-rollet"
    const key = normalized.split('/').pop().replace(/\.[^.]+$/, '');
    manifest.docs[key] = { src: `/assets/${normalized}` };
  }
}

/** Images + icons → public/assets/<normalized>, large rasters → webp. */
async function processImages() {
  for (const top of ['images', 'icons']) {
    const srcDir = path.join(SRC, top);
    for await (const file of walk(srcDir)) {
      const rel = path.relative(SRC, file);
      const ext = path.extname(file).toLowerCase();
      const normalized = normalizeRel(rel);
      const key = normalized.replace(/\.[^.]+$/, '');

      if (ext === '.svg') {
        const outFile = path.join(OUT, normalized);
        if (!(await isFresh(file, outFile))) {
          await ensureDirFor(outFile);
          await fs.copyFile(file, outFile);
          copied++;
        } else skipped++;
        manifest.images[key] = { src: `/assets/${normalized}`, format: 'svg' };
        continue;
      }

      if (!RASTER.has(ext)) continue;

      const stat = await fs.stat(file);
      const keepPng = ext === '.png' && stat.size <= PIXEL_ART_MAX_BYTES;
      const outRel = keepPng ? normalized : normalized.replace(/\.[^.]+$/, '.webp');
      const outFile = path.join(OUT, outRel);
      const maxWidth =
        /bigmap|wiki\//.test(normalized) ? LARGE_MAX_WIDTH : DEFAULT_MAX_WIDTH;

      let width;
      let height;
      if (await isFresh(file, outFile)) {
        ({ width, height } = await sharp(outFile).metadata());
        skipped++;
      } else {
        await ensureDirFor(outFile);
        if (keepPng) {
          await fs.copyFile(file, outFile);
          ({ width, height } = await sharp(outFile).metadata());
          copied++;
        } else {
          const pipeline = sharp(file).rotate().resize({
            width: maxWidth,
            withoutEnlargement: true,
          });
          const info = await pipeline.webp({ quality: WEBP_QUALITY }).toFile(outFile);
          width = info.width;
          height = info.height;
          converted++;
        }
      }

      manifest.images[key] = {
        src: `/assets/${outRel}`,
        width,
        height,
        format: keepPng ? 'png' : 'webp',
        pixelArt: keepPng,
      };

      // Tiny blurred placeholder for the world map hero background.
      if (/bigmap/.test(key)) {
        const lqipRel = outRel.replace(/\.webp$/, '-lqip.webp');
        const lqipFile = path.join(OUT, lqipRel);
        if (!(await isFresh(file, lqipFile))) {
          await ensureDirFor(lqipFile);
          await sharp(file).resize({ width: 32 }).blur(1).webp({ quality: 40 }).toFile(lqipFile);
        }
        manifest.images[`${key}-lqip`] = { src: `/assets/${lqipRel}`, format: 'webp' };
      }
    }
  }
}

/**
 * Models: each .blockymodel or standalone .glb/.gltf becomes a manifest entity.
 * When a matching .glb or .gltf sibling exists for a .blockymodel, the manifest
 * points the viewer at that instead.
 * Entity dir = the folder holding the Model/ + Animations/ pair (or the model's own folder).
 * Textures = PNGs in the model's folder and subfolders (variant skins).
 */
async function processModels() {
  const modelsRoot = path.join(SRC, 'models');
  const blockyModels = [];
  const exportedModels = [];
  const allFiles = [];
  for await (const file of walk(modelsRoot)) {
    allFiles.push(file);
    if (file.toLowerCase().endsWith('.blockymodel')) blockyModels.push(file);
    if (/\.(gltf|glb)$/i.test(file)) exportedModels.push(file);
  }

  // Copy every model-related file verbatim under normalized names.
  const modelFileExts = new Set([
    '.blockymodel',
    '.gltf',
    '.glb',
    '.bin',
    '.png',
    '.jpg',
    '.jpeg',
    '.webp',
  ]);
  for (const file of allFiles) {
    const ext = path.extname(file).toLowerCase();
    if (!modelFileExts.has(ext)) continue;
    const rel = path.relative(SRC, file);
    const outFile = path.join(OUT, normalizeRel(rel));
    if (await isFresh(file, outFile)) {
      skipped++;
      continue;
    }
    await ensureDirFor(outFile);
    await fs.copyFile(file, outFile);
    copied++;
  }

  const webPath = (file) => `/assets/${normalizeRel(path.relative(SRC, file))}`;
  const indexedExports = new Set();
  const usedModelIds = new Set();
  const baseExportCounts = exportedModels.reduce((counts, file) => {
    const baseId = kebab(path.basename(file, path.extname(file)));
    counts.set(baseId, (counts.get(baseId) ?? 0) + 1);
    return counts;
  }, new Map());
  const uniqueModelId = (preferred) => {
    let id = preferred;
    let suffix = 2;
    while (usedModelIds.has(id)) {
      id = `${preferred}-${suffix}`;
      suffix++;
    }
    usedModelIds.add(id);
    return id;
  };

  for (const modelFile of blockyModels) {
    const modelDir = path.dirname(modelFile);
    const dirBase = path.basename(modelDir).toLowerCase();
    const entityDir = ['model', 'models'].includes(dirBase)
      ? path.dirname(modelDir)
      : modelDir;

    const inDir = (file, dir) => !path.relative(dir, file).startsWith('..');
    const textures = allFiles.filter(
      (f) => f.toLowerCase().endsWith('.png') && inDir(f, modelDir)
    );
    const base = path.basename(modelFile, path.extname(modelFile));
    const id = kebab(base);
    const modelExport = ['.glb', '.gltf']
      .map((ext) =>
        exportedModels.find(
          (candidate) =>
            path.dirname(candidate) === modelDir &&
            path.extname(candidate).toLowerCase() === ext &&
            kebab(path.basename(candidate, path.extname(candidate))) === id
        )
      )
      .find(Boolean);
    if (modelExport) indexedExports.add(modelExport);
    // Prefer the texture whose name is closest to the model's name.
    const scored = textures
      .map((t) => {
        const tb = kebab(path.basename(t, '.png'));
        let score = 0;
        if (tb === id) score = 3;
        else if (tb.includes(id) || id.includes(tb)) score = 2;
        else if (path.dirname(t) === modelDir) score = 1;
        return { t, score };
      })
      .sort((a, b) => b.score - a.score);

    const modelId = uniqueModelId(id);
    manifest.models.push({
      id: modelId,
      name: base.replace(/[_-]+/g, ' ').trim(),
      category: normalizeRel(path.relative(modelsRoot, entityDir)).split('/')[0] ?? '',
      model: webPath(modelExport ?? modelFile),
      format: modelExport ? path.extname(modelExport).slice(1).toLowerCase() : 'blockymodel',
      texture: modelExport ? null : scored[0] ? webPath(scored[0].t) : null,
      textures: textures.map(webPath),
    });
  }

  for (const modelFile of exportedModels.filter((file) => !indexedExports.has(file))) {
    const modelDir = path.dirname(modelFile);
    const dirBase = path.basename(modelDir).toLowerCase();
    const entityDir = ['model', 'models'].includes(dirBase)
      ? path.dirname(modelDir)
      : modelDir;
    const base = path.basename(modelFile, path.extname(modelFile));
    const baseId = kebab(base);
    const parentId = kebab(path.basename(modelDir));
    const needsPathPrefix = baseExportCounts.get(baseId) > 1 || usedModelIds.has(baseId);
    const id = uniqueModelId(needsPathPrefix ? `${parentId}-${baseId}` : baseId);
    const namePrefix = needsPathPrefix ? path.basename(modelDir).replace(/[_-]+/g, ' ').trim() : '';
    const baseName = base.replace(/[_-]+/g, ' ').trim();

    manifest.models.push({
      id,
      name: [namePrefix, baseName].filter(Boolean).join(' '),
      category: normalizeRel(path.relative(modelsRoot, entityDir)).split('/')[0] ?? '',
      model: webPath(modelFile),
      format: path.extname(modelFile).slice(1).toLowerCase(),
      texture: null,
      textures: [],
    });
  }

  manifest.models.sort((a, b) => a.id.localeCompare(b.id));
}

await processImages();
await processModels();
await processDocs();
await ensureDirFor(MANIFEST);
await fs.writeFile(MANIFEST, JSON.stringify(manifest, null, 2));

console.log(
  `[prepare-assets] images: ${Object.keys(manifest.images).length}, models: ${manifest.models.length} ` +
    `(converted ${converted}, copied ${copied}, up-to-date ${skipped})`
);
