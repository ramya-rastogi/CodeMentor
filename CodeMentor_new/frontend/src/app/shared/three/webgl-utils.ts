import type * as THREE_NS from 'three';

export type ThreeLib = typeof THREE_NS;

export interface SkillNodeInput {
  topic: string;
  shortLabel: string;
  attempts: number | null;
  average: number | null;
  isWeakest: boolean;
  accentHex: string;
}

export interface ThreeSceneContext {
  THREE: ThreeLib;
  canvas: HTMLCanvasElement;
  container: HTMLElement;
  lowPower: boolean;
  reducedMotion: boolean;
}

export interface ThreeSceneHandle {
  resize: (width: number, height: number) => void;
  setPointer: (nx: number, ny: number) => void;
  renderFrame: (elapsedSec: number, deltaSec: number) => void;
  updateState?: (state: {
    skills?: SkillNodeInput[];
    selectedTopic?: string | null;
    accentScore?: number | null;
  }) => void;
  pickAt?: (nx: number, ny: number) => string | null;
  dispose: () => void;
}

let cachedWebGL: boolean | null = null;

export function canUseWebGL(): boolean {
  if (cachedWebGL !== null) return cachedWebGL;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    cachedWebGL = false;
    return false;
  }
  if ('__karma__' in window) {
    cachedWebGL = false;
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { powerPreference: 'default', failIfMajorPerformanceCaveat: true }) ||
      canvas.getContext('webgl', { powerPreference: 'default', failIfMajorPerformanceCaveat: true });
    cachedWebGL = !!gl;
    return cachedWebGL;
  } catch {
    cachedWebGL = false;
    return false;
  }
}

export function isLowPowerDevice(): boolean {
  if (typeof window === 'undefined') return true;
  const narrow = window.innerWidth < 768;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const cores = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency ?? 4) : 4;
  return narrow || coarse || cores <= 2;
}

export function clampedPixelRatio(lowPower: boolean): number {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  return Math.min(dpr, lowPower ? 1.25 : 1.75);
}

/** Shared WebGLRenderer factory preserving identical pixel-ratio & tone-mapping settings across scenes. */
export function createWebGLRenderer(ctx: ThreeSceneContext, exposure = 1.18): THREE_NS.WebGLRenderer {
  const renderer = new ctx.THREE.WebGLRenderer({
    canvas: ctx.canvas,
    antialias: !ctx.lowPower,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(clampedPixelRatio(ctx.lowPower));
  renderer.toneMapping = ctx.THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  return renderer;
}

/** Generates a soft radial particle texture on an offscreen canvas (zero external HTTP requests). */
export function createGlowSpriteTexture(THREE: ThreeLib, innerHex = '#F4F4FF', outerHex = '#78B7FF'): THREE_NS.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, innerHex);
    g.addColorStop(0.28, outerHex + 'CC');
    g.addColorStop(0.62, outerHex + '33');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function disposeObjectTree(root: THREE_NS.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE_NS.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => disposeMaterial(m));
    } else if (mat) {
      disposeMaterial(mat);
    }
  });
}

function disposeMaterial(mat: THREE_NS.Material): void {
  const record = mat as unknown as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    const val = record[key];
    if (val && typeof val === 'object' && 'isTexture' in val && typeof (val as THREE_NS.Texture).dispose === 'function') {
      (val as THREE_NS.Texture).dispose();
    }
  }
  mat.dispose();
}
