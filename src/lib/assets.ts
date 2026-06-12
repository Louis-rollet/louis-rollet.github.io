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

export interface ModelAnimation {
  name: string;
  src: string;
}

export interface ModelAsset {
  id: string;
  name: string;
  category: string;
  model: string;
  texture: string | null;
  textures: string[];
  animations: ModelAnimation[];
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
