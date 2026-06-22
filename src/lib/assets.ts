/**
 * Build-time access to the generated asset manifest
 * (created by scripts/prepare-assets.mjs before dev/build).
 *
 * Components ask for assets by key and receive `undefined` when missing —
 * callers render a themed <Placeholder/> instead, so the site never breaks
 * when a source file hasn't been dropped into assets/ yet.
 */
import manifest from './assets-manifest.json';

export interface ImageAsset {
  src: string;
  width?: number;
  height?: number;
  format: string;
  pixelArt?: boolean;
}

export interface ModelAsset {
  id: string;
  name: string;
  category: string;
  model: string;
  format?: 'gltf' | 'glb' | 'blockymodel';
  texture: string | null;
  textures: string[];
}

const images = manifest.images as Record<string, ImageAsset>;
const models = manifest.models as ModelAsset[];
const docs = ((manifest as { docs?: Record<string, { src: string }> }).docs ?? {}) as Record<
  string,
  { src: string }
>;

/**
 * Look up a document by key prefix, e.g. getDoc('cv') matches
 * "cv-louis-rollet" (drop files into assets/docs/).
 */
export function getDoc(prefix: string): { src: string } | undefined {
  const exact = docs[prefix];
  if (exact) return exact;
  const key = Object.keys(docs).find((k) => k.startsWith(prefix));
  return key ? docs[key] : undefined;
}

/**
 * Locale-aware document lookup: prefers a doc whose key starts with `prefix`
 * and ends with `-<locale>` (e.g. getLocalizedDoc('cv', 'fr') matches
 * "cv-louis-rollet-fr"), falling back to any doc matching the prefix.
 */
export function getLocalizedDoc(prefix: string, locale: string): { src: string } | undefined {
  const keys = Object.keys(docs).filter((k) => k.startsWith(prefix));
  const localized = keys.find((k) => k.endsWith(`-${locale}`));
  const key = localized ?? keys[0];
  return key ? docs[key] : undefined;
}

/** Look up an image by manifest key, e.g. "images/bettermap/bigmap". */
export function getImage(key: string): ImageAsset | undefined {
  return images[key];
}

export function hasImage(key: string): boolean {
  return key in images;
}

/** All images under a key prefix, e.g. "images/electrain/". */
export function getImagesByPrefix(prefix: string): { key: string; image: ImageAsset }[] {
  return Object.entries(images)
    .filter(([key]) => key.startsWith(prefix))
    .map(([key, image]) => ({ key, image }))
    .sort((a, b) => a.key.localeCompare(b.key));
}

export function getModel(id: string): ModelAsset | undefined {
  return models.find((m) => m.id === id);
}

export function getAllModels(): ModelAsset[] {
  return models;
}
