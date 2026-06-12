/**
 * Hytale model viewer for three.js.
 *
 * The legacy .blockymodel format is plain JSON (Blockbench Hytale plugin output):
 * - .blockymodel: a node tree; each node has position (relative to parent),
 *   orientation (quaternion) and optionally a box shape: settings.size
 *   (model units, zero/missing axis → flat plane), offset (box center
 *   relative to the node pivot), stretch (per-axis scale) and a
 *   textureLayout mapping each rendered face to a texel rect (1 model unit
 *   = 1 texel; faces missing from the layout are not rendered).
 *
 * Prefer .glb/.gltf exports when present; .blockymodel remains as a fallback
 * for older static assets. Only embedded idle animation clips are played.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/* ------------------------------------------------------------------ */
/* Format types                                                        */
/* ------------------------------------------------------------------ */

interface Vec3 {
  x?: number;
  y?: number;
  z?: number;
}

interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

interface FaceLayout {
  offset: { x: number; y: number };
  mirror: { x: boolean; y: boolean };
  angle: number;
}

interface BlockyShape {
  type: string;
  offset: Vec3;
  stretch: Vec3;
  settings: { size: Vec3; [key: string]: unknown };
  textureLayout: Record<string, FaceLayout>;
  visible?: boolean;
  doubleSided?: boolean;
}

interface BlockyNode {
  id: string;
  name: string;
  position: Vec3;
  orientation: Quat;
  shape?: BlockyShape;
  children?: BlockyNode[];
}

interface BlockyModel {
  nodes: BlockyNode[];
  format?: string;
}

/* ------------------------------------------------------------------ */
/* Geometry building                                                   */
/* ------------------------------------------------------------------ */

type Corner = [number, number, number];

interface FaceDef {
  rect: (w: number, h: number, d: number) => [number, number];
  corners: (w: number, h: number, d: number) => [Corner, Corner, Corner, Corner]; // TL TR BL BR
}

const FACES: Record<string, FaceDef> = {
  front: {
    rect: (w, h) => [w, h],
    corners: (w, h, d) => [
      [-w / 2, h / 2, d / 2],
      [w / 2, h / 2, d / 2],
      [-w / 2, -h / 2, d / 2],
      [w / 2, -h / 2, d / 2],
    ],
  },
  back: {
    rect: (w, h) => [w, h],
    corners: (w, h, d) => [
      [w / 2, h / 2, -d / 2],
      [-w / 2, h / 2, -d / 2],
      [w / 2, -h / 2, -d / 2],
      [-w / 2, -h / 2, -d / 2],
    ],
  },
  right: {
    rect: (w, h, d) => [d, h],
    corners: (w, h, d) => [
      [w / 2, h / 2, d / 2],
      [w / 2, h / 2, -d / 2],
      [w / 2, -h / 2, d / 2],
      [w / 2, -h / 2, -d / 2],
    ],
  },
  left: {
    rect: (w, h, d) => [d, h],
    corners: (w, h, d) => [
      [-w / 2, h / 2, -d / 2],
      [-w / 2, h / 2, d / 2],
      [-w / 2, -h / 2, -d / 2],
      [-w / 2, -h / 2, d / 2],
    ],
  },
  top: {
    rect: (w, h, d) => [w, d],
    corners: (w, h, d) => [
      [-w / 2, h / 2, -d / 2],
      [w / 2, h / 2, -d / 2],
      [-w / 2, h / 2, d / 2],
      [w / 2, h / 2, d / 2],
    ],
  },
  bottom: {
    rect: (w, h, d) => [w, d],
    corners: (w, h, d) => [
      [-w / 2, -h / 2, d / 2],
      [w / 2, -h / 2, d / 2],
      [-w / 2, -h / 2, -d / 2],
      [w / 2, -h / 2, -d / 2],
    ],
  },
};

function buildShapeGeometry(
  shape: BlockyShape,
  texWidth: number,
  texHeight: number
): THREE.BufferGeometry | null {
  const size = shape.settings.size ?? {};
  const stretch = shape.stretch ?? {};
  const w = (size.x ?? 0) * (stretch.x ?? 1);
  const h = (size.y ?? 0) * (stretch.y ?? 1);
  const d = (size.z ?? 0) * (stretch.z ?? 1);
  const rawW = size.x ?? 0;
  const rawH = size.y ?? 0;
  const rawD = size.z ?? 0;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (const [faceName, layout] of Object.entries(shape.textureLayout ?? {})) {
    const def = FACES[faceName];
    if (!def) continue;

    const corners = def.corners(w, h, d);
    // texel rect uses the *unstretched* size (texture authored per voxel)
    const [rectW, rectH] = def.rect(rawW, rawH, rawD);
    if (rectW === 0 || rectH === 0) {
      // flat plane faces with zero area in texture space can still render
      // when the geometric face has area (one axis zero) — skip only if the
      // geometric quad is degenerate too.
      const geoArea =
        faceName === 'front' || faceName === 'back'
          ? w * h
          : faceName === 'left' || faceName === 'right'
            ? d * h
            : w * d;
      if (geoArea === 0) continue;
    }

    const ox = layout.offset?.x ?? 0;
    const oy = layout.offset?.y ?? 0;

    // UV corners in texture space (y-down → flip to GL y-up)
    const u0 = ox / texWidth;
    const u1 = (ox + rectW) / texWidth;
    const v0 = 1 - oy / texHeight;
    const v1 = 1 - (oy + rectH) / texHeight;

    // TL TR BL BR
    let uvQuad: [number, number][] = [
      [u0, v0],
      [u1, v0],
      [u0, v1],
      [u1, v1],
    ];

    if (layout.mirror?.x) uvQuad = [uvQuad[1]!, uvQuad[0]!, uvQuad[3]!, uvQuad[2]!];
    if (layout.mirror?.y) uvQuad = [uvQuad[2]!, uvQuad[3]!, uvQuad[0]!, uvQuad[1]!];

    // angle rotates the texture rect in 90° steps (TL→TR→BR→BL)
    const steps = ((Math.round((layout.angle ?? 0) / 90) % 4) + 4) % 4;
    for (let s = 0; s < steps; s++) {
      uvQuad = [uvQuad[2]!, uvQuad[0]!, uvQuad[3]!, uvQuad[1]!];
    }

    // face normal from corners
    const a = new THREE.Vector3(...corners[0]);
    const b = new THREE.Vector3(...corners[1]);
    const c = new THREE.Vector3(...corners[2]);
    const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize().negate();

    const base = positions.length / 3;
    for (let i = 0; i < 4; i++) {
      positions.push(...corners[i]!);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(...uvQuad[i]!);
    }
    // TL TR BL / TR BR BL (counter-clockwise when viewed from outside)
    indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }

  if (positions.length === 0) return null;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);

  const offset = shape.offset ?? {};
  geometry.translate(offset.x ?? 0, offset.y ?? 0, offset.z ?? 0);
  return geometry;
}

/* ------------------------------------------------------------------ */
/* Model assembly                                                      */
/* ------------------------------------------------------------------ */

interface RestPose {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  scale: THREE.Vector3;
}

export interface LoadedModel {
  root: THREE.Object3D;
  nodesByName: Map<string, THREE.Object3D>;
  restPose: Map<THREE.Object3D, RestPose>;
  materials: Set<THREE.Material>;
  textureFlipY: boolean;
  idleClip: LoadedClip | null;
}

function buildNode(
  node: BlockyNode,
  material: THREE.Material,
  texWidth: number,
  texHeight: number,
  out: LoadedModel
): THREE.Object3D {
  const group = new THREE.Group();
  group.name = node.name;
  group.position.set(node.position?.x ?? 0, node.position?.y ?? 0, node.position?.z ?? 0);
  if (node.orientation) {
    group.quaternion.set(
      node.orientation.x,
      node.orientation.y,
      node.orientation.z,
      node.orientation.w
    );
  }

  if (node.shape && node.shape.visible !== false) {
    const geometry = buildShapeGeometry(node.shape, texWidth, texHeight);
    if (geometry) {
      const mesh = new THREE.Mesh(geometry, material);
      group.add(mesh);
    }
  }

  if (!out.nodesByName.has(node.name)) out.nodesByName.set(node.name, group);
  out.restPose.set(group, {
    position: group.position.clone(),
    quaternion: group.quaternion.clone(),
    scale: group.scale.clone(),
  });

  for (const child of node.children ?? []) {
    group.add(buildNode(child, material, texWidth, texHeight, out));
  }
  return group;
}

function isMesh(object: THREE.Object3D): object is THREE.Mesh {
  return (object as THREE.Mesh).isMesh === true;
}

function eachMaterial(object: THREE.Object3D, fn: (material: THREE.Material) => void): void {
  if (!isMesh(object)) return;
  const materials = Array.isArray(object.material) ? object.material : [object.material];
  for (const material of materials) fn(material);
}

function configureTexture(texture: THREE.Texture): void {
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
}

function configureMaterial(material: THREE.Material): void {
  material.alphaTest = Math.max(material.alphaTest ?? 0, 0.5);
  material.side = THREE.DoubleSide;
  const textured = material as THREE.Material & { map?: THREE.Texture | null };
  if (textured.map) configureTexture(textured.map);
}

async function loadTexture(url: string, flipY = true): Promise<THREE.Texture> {
  const texture = await new THREE.TextureLoader().loadAsync(url);
  texture.flipY = flipY;
  configureTexture(texture);
  return texture;
}

async function applyTexture(loaded: LoadedModel, url: string): Promise<void> {
  const texture = await loadTexture(url, loaded.textureFlipY);
  const previous = new Set<THREE.Texture>();

  if (loaded.materials.size === 0) {
    texture.dispose();
    return;
  }

  for (const material of loaded.materials) {
    const textured = material as THREE.Material & { map?: THREE.Texture | null };
    if (textured.map && textured.map !== texture) previous.add(textured.map);
    textured.map = texture;
    configureMaterial(material);
    material.needsUpdate = true;
  }

  for (const old of previous) old.dispose();
}

export async function loadBlockyModel(
  modelUrl: string,
  textureUrl: string | null
): Promise<LoadedModel> {
  const [model, texture] = await Promise.all([
    fetch(modelUrl).then((r) => {
      if (!r.ok) throw new Error(`model fetch failed: ${r.status}`);
      return r.json() as Promise<BlockyModel>;
    }),
    textureUrl ? loadTexture(textureUrl, true) : Promise.resolve(null),
  ]);

  const image = texture?.image as { width?: number; height?: number } | undefined;
  const texWidth = image?.width ?? 64;
  const texHeight = image?.height ?? 64;

  const material = new THREE.MeshLambertMaterial({
    color: texture ? 0xffffff : 0x9c8bb0,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
  });
  if (texture) material.map = texture;

  const loaded: LoadedModel = {
    root: new THREE.Group(),
    nodesByName: new Map(),
    restPose: new Map(),
    materials: new Set([material]),
    textureFlipY: true,
    idleClip: null,
  };

  for (const node of model.nodes) {
    loaded.root.add(buildNode(node, material, texWidth, texHeight, loaded));
  }

  return loaded;
}

export async function loadGltfModel(
  modelUrl: string,
  textureUrl: string | null
): Promise<LoadedModel> {
  const gltf = await new GLTFLoader().loadAsync(modelUrl);
  const loaded: LoadedModel = {
    root: gltf.scene,
    nodesByName: new Map(),
    restPose: new Map(),
    materials: new Set(),
    textureFlipY: false,
    idleClip: null,
  };

  loaded.root.traverse((object) => {
    if (object.name && !loaded.nodesByName.has(object.name)) {
      loaded.nodesByName.set(object.name, object);
    }
    loaded.restPose.set(object, {
      position: object.position.clone(),
      quaternion: object.quaternion.clone(),
      scale: object.scale.clone(),
    });
    eachMaterial(object, (material) => {
      configureMaterial(material);
      loaded.materials.add(material);
    });
  });

  if (textureUrl) await applyTexture(loaded, textureUrl);
  loaded.idleClip = loadGltfIdleClip(loaded.root, gltf.animations);

  return loaded;
}

/* ------------------------------------------------------------------ */
/* Animation sampling                                                  */
/* ------------------------------------------------------------------ */

export interface LoadedClip {
  name: string;
  duration: number; // seconds
  apply: (model: LoadedModel, timeSeconds: number) => void;
  dispose?: () => void;
}

function normalizeClipName(name: string, suffix = ''): string {
  return `${name.replace(/[_\s]+/g, '-').toLowerCase()}${suffix}`;
}

function loadGltfIdleClip(
  root: THREE.Object3D,
  clips: THREE.AnimationClip[]
): LoadedClip | null {
  const clip = clips.find((candidate) => /idle/i.test(candidate.name));
  if (!clip) return null;

  const mixer = new THREE.AnimationMixer(root);
  const action = mixer.clipAction(clip);
  action.enabled = true;
  action.setLoop(THREE.LoopRepeat, Infinity);
  action.play();

  return {
    name: normalizeClipName(clip.name || 'idle'),
    duration: Math.max(clip.duration, 0.001),
    apply(_model: LoadedModel, timeSeconds: number) {
      mixer.setTime(timeSeconds % Math.max(clip.duration, 0.001));
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
    },
  };
}

/* ------------------------------------------------------------------ */
/* Viewer                                                              */
/* ------------------------------------------------------------------ */

function isGltfUrl(url: string): boolean {
  return /\.(gltf|glb)(?:$|[?#])/i.test(url);
}

async function loadModel(options: ViewerOptions): Promise<LoadedModel> {
  return isGltfUrl(options.modelSrc)
    ? loadGltfModel(options.modelSrc, options.textureSrc)
    : loadBlockyModel(options.modelSrc, options.textureSrc);
}

function disposeLoadedModel(loaded: LoadedModel): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  loaded.root.traverse((object) => {
    if (!isMesh(object)) return;
    geometries.add(object.geometry);
    eachMaterial(object, (material) => {
      materials.add(material);
      const textured = material as THREE.Material & { map?: THREE.Texture | null };
      if (textured.map) textures.add(textured.map);
    });
  });

  for (const geometry of geometries) geometry.dispose();
  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
}

export interface ViewerOptions {
  modelSrc: string;
  textureSrc: string | null;
  /** Spin slowly when idle (disabled for reduced motion). */
  idleSpin?: boolean;
}

export interface ModelViewerHandle {
  setPlaying(playing: boolean): void;
  setTexture(url: string): Promise<void>;
  dispose(): void;
}

export type BlockyViewer = ModelViewerHandle;

export async function createModelViewer(
  container: HTMLElement,
  options: ViewerOptions
): Promise<ModelViewerHandle> {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'pan-y';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x55506a, 2.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(3, 6, 4);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 5000);

  const loaded = await loadModel(options);
  const pivot = new THREE.Group();
  pivot.add(loaded.root);
  scene.add(pivot);

  // center the model on the pivot and frame the camera
  const frame = () => {
    const box = new THREE.Box3().setFromObject(loaded.root);
    const center = box.getCenter(new THREE.Vector3());
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    loaded.root.position.sub(center);
    const rootRest = loaded.restPose.get(loaded.root);
    if (rootRest) rootRest.position.copy(loaded.root.position);
    const dist = (sphere.radius / Math.tan((camera.fov * Math.PI) / 360)) * 1.15;
    camera.position.set(dist * 0.55, dist * 0.4, dist * 0.85);
    camera.lookAt(0, 0, 0);
  };
  frame();

  const idleClip = loaded.idleClip;
  let playing = !reducedMotion && idleClip !== null;
  let clipTime = 0;
  let needsRender = true;
  let disposed = false;
  let spin = options.idleSpin !== false && !reducedMotion;

  // drag to rotate
  let dragging = false;
  let lastX = 0;
  renderer.domElement.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    renderer.domElement.setPointerCapture(e.pointerId);
  });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    pivot.rotation.y += (e.clientX - lastX) * 0.01;
    lastX = e.clientX;
    spin = false;
    needsRender = true;
  });
  renderer.domElement.addEventListener('pointerup', () => {
    dragging = false;
  });

  const resize = () => {
    const rect = container.getBoundingClientRect();
    const width = Math.max(rect.width, 1);
    const height = Math.max(rect.height, 1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    needsRender = true;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  // pause rendering offscreen
  let visible = true;
  const io = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true;
  });
  io.observe(container);

  let lastTime = performance.now();
  const tick = () => {
    if (disposed) return;
    requestAnimationFrame(tick);
    const now = performance.now();
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    if (!visible) return;

    if (playing && idleClip) {
      clipTime += dt;
      idleClip.apply(loaded, clipTime);
      needsRender = true;
    }
    if (spin && !dragging) {
      pivot.rotation.y += dt * 0.35;
      needsRender = true;
    }
    if (needsRender) {
      renderer.render(scene, camera);
      needsRender = false;
    }
  };
  if (idleClip) idleClip.apply(loaded, 0);
  tick();

  return {
    setPlaying(value) {
      playing = value && idleClip !== null;
    },
    async setTexture(url) {
      await applyTexture(loaded, url);
      needsRender = true;
    },
    dispose() {
      disposed = true;
      ro.disconnect();
      io.disconnect();
      renderer.dispose();
      renderer.domElement.remove();
      idleClip?.dispose?.();
      disposeLoadedModel(loaded);
    },
  };
}

export const createBlockyViewer = createModelViewer;
