/**
 * Hytale .blockymodel / .blockyanim viewer for three.js.
 *
 * The formats are plain JSON (Blockbench Hytale plugin output):
 * - .blockymodel: a node tree; each node has position (relative to parent),
 *   orientation (quaternion) and optionally a box shape: settings.size
 *   (model units, zero/missing axis → flat plane), offset (box center
 *   relative to the node pivot), stretch (per-axis scale) and a
 *   textureLayout mapping each rendered face to a texel rect (1 model unit
 *   = 1 texel; faces missing from the layout are not rendered).
 * - .blockyanim: per-node keyframe tracks; position keys are deltas added
 *   to the rest pose, orientation keys are delta quaternions applied on top
 *   of the rest orientation. Times are in frames at 60 fps.
 *
 * Models are rendered unlit-ish (Lambert + strong hemisphere) with
 * NearestFilter to keep the voxel/pixel aesthetic crisp.
 */
import * as THREE from 'three';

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

interface AnimKey {
  time: number;
  delta: { x: number; y: number; z: number; w?: number };
  interpolationType?: string;
}

interface BlockyAnim {
  formatVersion?: number;
  duration: number;
  holdLastKeyframe?: boolean;
  nodeAnimations: Record<
    string,
    { position?: AnimKey[]; orientation?: AnimKey[]; [key: string]: unknown }
  >;
}

const FPS = 60;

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
}

export interface LoadedModel {
  root: THREE.Group;
  nodesByName: Map<string, THREE.Object3D>;
  restPose: Map<THREE.Object3D, RestPose>;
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
  });

  for (const child of node.children ?? []) {
    group.add(buildNode(child, material, texWidth, texHeight, out));
  }
  return group;
}

async function loadTexture(url: string): Promise<THREE.Texture> {
  const texture = await new THREE.TextureLoader().loadAsync(url);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  return texture;
}

export async function loadBlockyModel(
  modelUrl: string,
  textureUrl: string | null
): Promise<LoadedModel & { material: THREE.MeshLambertMaterial }> {
  const [model, texture] = await Promise.all([
    fetch(modelUrl).then((r) => {
      if (!r.ok) throw new Error(`model fetch failed: ${r.status}`);
      return r.json() as Promise<BlockyModel>;
    }),
    textureUrl ? loadTexture(textureUrl) : Promise.resolve(null),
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
  };

  for (const node of model.nodes) {
    loaded.root.add(buildNode(node, material, texWidth, texHeight, loaded));
  }

  return { ...loaded, material };
}

/* ------------------------------------------------------------------ */
/* Animation sampling                                                  */
/* ------------------------------------------------------------------ */

export interface LoadedClip {
  name: string;
  duration: number; // seconds
  apply: (model: LoadedModel, timeSeconds: number) => void;
}

function sampleKeys(
  keys: AnimKey[],
  frame: number,
  duration: number,
  hold: boolean
): { a: AnimKey; b: AnimKey; t: number } | null {
  if (keys.length === 0) return null;
  const wrapped = hold ? Math.min(frame, duration) : frame % Math.max(duration, 1);
  let prev = keys[0]!;
  let next = keys[keys.length - 1]!;
  for (let i = 0; i < keys.length; i++) {
    if (keys[i]!.time <= wrapped) prev = keys[i]!;
    if (keys[i]!.time >= wrapped) {
      next = keys[i]!;
      break;
    }
  }
  const span = next.time - prev.time;
  let t = span > 0 ? (wrapped - prev.time) / span : 0;
  if (prev.interpolationType === 'smooth') t = t * t * (3 - 2 * t); // smoothstep
  return { a: prev, b: next, t };
}

export async function loadBlockyAnim(url: string, name: string): Promise<LoadedClip> {
  const anim = (await fetch(url).then((r) => {
    if (!r.ok) throw new Error(`anim fetch failed: ${r.status}`);
    return r.json();
  })) as BlockyAnim;

  const durationSeconds = Math.max(anim.duration, 1) / FPS;
  const hold = anim.holdLastKeyframe ?? false;

  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();
  const qd = new THREE.Quaternion();

  const apply = (model: LoadedModel, timeSeconds: number) => {
    const frame = (timeSeconds * FPS) % Math.max(anim.duration, 1);
    for (const [nodeName, tracks] of Object.entries(anim.nodeAnimations)) {
      const node = model.nodesByName.get(nodeName);
      if (!node) continue;
      const rest = model.restPose.get(node);
      if (!rest) continue;

      const pos = sampleKeys(tracks.position ?? [], frame, anim.duration, hold);
      if (pos) {
        const dx = pos.a.delta.x + (pos.b.delta.x - pos.a.delta.x) * pos.t;
        const dy = pos.a.delta.y + (pos.b.delta.y - pos.a.delta.y) * pos.t;
        const dz = pos.a.delta.z + (pos.b.delta.z - pos.a.delta.z) * pos.t;
        node.position.set(rest.position.x + dx, rest.position.y + dy, rest.position.z + dz);
      }

      const rot = sampleKeys(tracks.orientation ?? [], frame, anim.duration, hold);
      if (rot) {
        qa.set(rot.a.delta.x, rot.a.delta.y, rot.a.delta.z, rot.a.delta.w ?? 1);
        qb.set(rot.b.delta.x, rot.b.delta.y, rot.b.delta.z, rot.b.delta.w ?? 1);
        qd.slerpQuaternions(qa, qb, rot.t);
        node.quaternion.copy(rest.quaternion).multiply(qd);
      }
    }
  };

  return { name, duration: durationSeconds, apply };
}

export function resetPose(model: LoadedModel): void {
  for (const [node, rest] of model.restPose) {
    node.position.copy(rest.position);
    node.quaternion.copy(rest.quaternion);
  }
}

/* ------------------------------------------------------------------ */
/* Viewer                                                              */
/* ------------------------------------------------------------------ */

export interface ViewerOptions {
  modelSrc: string;
  textureSrc: string | null;
  animations?: { name: string; src: string }[];
  /** Spin slowly when idle (disabled for reduced motion). */
  idleSpin?: boolean;
}

export interface BlockyViewer {
  clips: string[];
  setClip(name: string | null): void;
  /** Drive the current clip externally (0..1), e.g. from a ScrollTrigger. */
  setProgress(progress: number): void;
  setPlaying(playing: boolean): void;
  setTexture(url: string): Promise<void>;
  dispose(): void;
}

export async function createBlockyViewer(
  container: HTMLElement,
  options: ViewerOptions
): Promise<BlockyViewer> {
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

  const loaded = await loadBlockyModel(options.modelSrc, options.textureSrc);
  const pivot = new THREE.Group();
  pivot.add(loaded.root);
  scene.add(pivot);

  // center the model on the pivot and frame the camera
  const frame = () => {
    const box = new THREE.Box3().setFromObject(loaded.root);
    const center = box.getCenter(new THREE.Vector3());
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    loaded.root.position.sub(center);
    const dist = (sphere.radius / Math.tan((camera.fov * Math.PI) / 360)) * 1.15;
    camera.position.set(dist * 0.55, dist * 0.4, dist * 0.85);
    camera.lookAt(0, 0, 0);
  };
  frame();

  // animations
  const clipList: LoadedClip[] = [];
  for (const anim of options.animations ?? []) {
    try {
      clipList.push(await loadBlockyAnim(anim.src, anim.name));
    } catch {
      // missing/corrupt animation: skip silently, model still shows
    }
  }

  let activeClip: LoadedClip | null =
    clipList.find((c) => c.name === 'idle') ?? clipList[0] ?? null;
  let playing = !reducedMotion && activeClip !== null;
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

    if (playing && activeClip) {
      clipTime += dt;
      activeClip.apply(loaded, clipTime);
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
  if (activeClip) activeClip.apply(loaded, 0);
  tick();

  return {
    clips: clipList.map((c) => c.name),
    setClip(name) {
      activeClip = name ? (clipList.find((c) => c.name === name) ?? null) : null;
      clipTime = 0;
      resetPose(loaded);
      if (activeClip) activeClip.apply(loaded, 0);
      needsRender = true;
    },
    setProgress(progress) {
      if (!activeClip) return;
      playing = false;
      clipTime = progress * activeClip.duration;
      activeClip.apply(loaded, clipTime);
      needsRender = true;
    },
    setPlaying(value) {
      playing = value && activeClip !== null;
    },
    async setTexture(url) {
      const texture = await loadTexture(url);
      const material = (loaded as unknown as { material?: THREE.MeshLambertMaterial }).material;
      // material reference also lives on every mesh — update via traversal
      loaded.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const mat = obj.material as THREE.MeshLambertMaterial;
          mat.map?.dispose();
          mat.map = texture;
          mat.needsUpdate = true;
        }
      });
      void material;
      needsRender = true;
    },
    dispose() {
      disposed = true;
      ro.disconnect();
      io.disconnect();
      renderer.dispose();
      renderer.domElement.remove();
      loaded.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mat = obj.material as THREE.MeshLambertMaterial;
          mat.map?.dispose();
          mat.dispose();
        }
      });
    },
  };
}
