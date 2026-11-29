import type * as THREE_NS from 'three';
import {
  createGlowSpriteTexture,
  createWebGLRenderer,
  disposeObjectTree,
  ThreeSceneContext,
  ThreeSceneHandle,
} from '../webgl-utils';

/**
 * Dashboard Hero 3D Scene: "C# Static Analysis Engine"
 * - Central beveled dark-glass C# Hexagon with sculpted 3D `C#` emblem
 * - Floating translucent code-inspection glass plates with glowing syntax token bars
 * - Sweeping cyan static-analysis scan line
 * - 5 orbiting rule-engine nodes (OOP, Collections, LINQ, Exceptions, Async)
 */
export function createHeroScene(ctx: ThreeSceneContext): ThreeSceneHandle {
  const { THREE, container, lowPower } = ctx;

  const renderer = createWebGLRenderer(ctx, 1.18);

  const scene = new THREE.Scene();
  const w = Math.max(1, container.clientWidth);
  const h = Math.max(1, container.clientHeight);
  const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 50);
  camera.position.set(0, 0.15, 6.2);
  renderer.setSize(w, h, false);

  scene.add(new THREE.AmbientLight(0x95a0e0, 0.9));

  const keyLight = new THREE.PointLight(0xa99bff, 30, 18, 1.5);
  keyLight.position.set(3.4, 3.2, 4.2);
  scene.add(keyLight);

  const fillLight = new THREE.PointLight(0x78b7ff, 24, 18, 1.6);
  fillLight.position.set(-3.6, -1.8, 3.4);
  scene.add(fillLight);

  const cyanLight = new THREE.PointLight(0x7be3e0, 20, 16, 1.5);
  cyanLight.position.set(0.4, 2.4, -2.5);
  scene.add(cyanLight);

  const root = new THREE.Group();
  root.rotation.set(0.08, -0.22, 0);
  scene.add(root);

  // ------------------------------------------------------------------
  // 1. Central C# Hexagonal Glass Core + 3D "C#" Emblem
  // ------------------------------------------------------------------
  const hexGroup = new THREE.Group();
  root.add(hexGroup);

  const hexShape = new THREE.Shape();
  const hexRadius = 1.08;
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + Math.PI / 6; // pointy-top hexagon
    const x = Math.cos(angle) * hexRadius;
    const y = Math.sin(angle) * hexRadius;
    if (i === 0) hexShape.moveTo(x, y);
    else hexShape.lineTo(x, y);
  }
  hexShape.closePath();

  const hexGeo = new THREE.ExtrudeGeometry(hexShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  hexGeo.center();

  const hexMat = new THREE.MeshPhysicalMaterial({
    color: 0x161c38,
    emissive: 0x352e7d,
    emissiveIntensity: 0.45,
    metalness: 0.32,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.86,
  });
  const hexMesh = new THREE.Mesh(hexGeo, hexMat);
  hexGroup.add(hexMesh);

  const hexEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(hexGeo),
    new THREE.LineBasicMaterial({ color: 0xa99bff, transparent: true, opacity: 0.72 }),
  );
  hexGroup.add(hexEdges);

  // 3D "C" arc
  const cMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4ff,
    emissive: 0xa99bff,
    emissiveIntensity: 0.65,
    metalness: 0.4,
    roughness: 0.2,
  });
  const cGeo = new THREE.TorusGeometry(0.32, 0.072, 14, 36, Math.PI * 1.44);
  const cMesh = new THREE.Mesh(cGeo, cMat);
  cMesh.position.set(-0.23, 0, 0.13);
  cMesh.rotation.z = Math.PI * 0.28;
  hexGroup.add(cMesh);

  // 3D "#" hash symbol
  const hashMat = new THREE.MeshStandardMaterial({
    color: 0x7be3e0,
    emissive: 0x45c4c0,
    emissiveIntensity: 0.75,
    metalness: 0.45,
    roughness: 0.18,
  });
  const hashGroup = new THREE.Group();
  hashGroup.position.set(0.33, 0, 0.13);

  const vBarGeo = new THREE.BoxGeometry(0.052, 0.42, 0.065);
  const hBarGeo = new THREE.BoxGeometry(0.34, 0.052, 0.065);

  const v1 = new THREE.Mesh(vBarGeo, hashMat);
  v1.position.set(-0.075, 0, 0);
  v1.rotation.z = -0.15;
  const v2 = new THREE.Mesh(vBarGeo, hashMat);
  v2.position.set(0.075, 0, 0);
  v2.rotation.z = -0.15;

  const h1 = new THREE.Mesh(hBarGeo, hashMat);
  h1.position.set(0, 0.085, 0);
  const h2 = new THREE.Mesh(hBarGeo, hashMat);
  h2.position.set(0, -0.085, 0);

  hashGroup.add(v1, v2, h1, h2);
  hexGroup.add(hashGroup);

  // ------------------------------------------------------------------
  // 2. Floating Translucent Code Inspection Plates (Left & Right Depth)
  // ------------------------------------------------------------------
  function createCodePlate(
    width: number,
    height: number,
    accentHex: number,
    bars: Array<{ y: number; w: number; xOffset: number; color: number }>,
  ): THREE_NS.Group {
    const plate = new THREE.Group();

    const cardGeo = new THREE.BoxGeometry(width, height, 0.035);
    const cardMat = new THREE.MeshPhysicalMaterial({
      color: 0x11162b,
      emissive: 0x191f38,
      emissiveIntensity: 0.35,
      metalness: 0.15,
      roughness: 0.16,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.72,
    });
    plate.add(new THREE.Mesh(cardGeo, cardMat));

    const border = new THREE.LineSegments(
      new THREE.EdgesGeometry(cardGeo),
      new THREE.LineBasicMaterial({ color: accentHex, transparent: true, opacity: 0.52 }),
    );
    plate.add(border);

    for (const b of bars) {
      const bGeo = new THREE.BoxGeometry(b.w, 0.042, 0.018);
      const bMat = new THREE.MeshStandardMaterial({
        color: b.color,
        emissive: b.color,
        emissiveIntensity: 0.7,
        roughness: 0.25,
      });
      const bar = new THREE.Mesh(bGeo, bMat);
      bar.position.set(-width / 2 + 0.14 + b.w / 2 + b.xOffset, b.y, 0.025);
      plate.add(bar);
    }

    return plate;
  }

  const leftCodePlate = createCodePlate(1.32, 0.94, 0x78b7ff, [
    { y: 0.28, w: 0.48, xOffset: 0, color: 0xa99bff },
    { y: 0.14, w: 0.78, xOffset: 0.1, color: 0x78b7ff },
    { y: 0.0, w: 0.62, xOffset: 0.18, color: 0x7be3e0 },
    { y: -0.14, w: 0.84, xOffset: 0.1, color: 0x78b7ff },
    { y: -0.28, w: 0.38, xOffset: 0, color: 0xa99bff },
  ]);
  leftCodePlate.position.set(-1.52, 0.26, -0.58);
  leftCodePlate.rotation.set(0.06, 0.32, -0.04);
  root.add(leftCodePlate);

  const rightCodePlate = createCodePlate(1.24, 0.86, 0x7be3e0, [
    { y: 0.24, w: 0.52, xOffset: 0, color: 0x7be3e0 },
    { y: 0.09, w: 0.74, xOffset: 0.08, color: 0xa99bff },
    { y: -0.06, w: 0.56, xOffset: 0.14, color: 0x78b7ff },
    { y: -0.21, w: 0.66, xOffset: 0, color: 0x7be3e0 },
  ]);
  rightCodePlate.position.set(1.52, -0.22, -0.46);
  rightCodePlate.rotation.set(-0.05, -0.34, 0.04);
  root.add(rightCodePlate);

  // ------------------------------------------------------------------
  // 3. Static-Analysis Telemetry Scan Line + 5 Rule Nodes Orbit
  // ------------------------------------------------------------------
  const scanGeo = new THREE.BoxGeometry(2.5, 0.016, 0.016);
  const scanMat = new THREE.MeshBasicMaterial({
    color: 0x7be3e0,
    transparent: true,
    opacity: 0.85,
  });
  const scanLine = new THREE.Mesh(scanGeo, scanMat);
  scanLine.position.set(0, 0, 0.34);
  root.add(scanLine);

  const orbitRingGeo = new THREE.TorusGeometry(2.05, 0.012, 10, lowPower ? 56 : 96);
  const orbitRingMat = new THREE.MeshBasicMaterial({
    color: 0x78b7ff,
    transparent: true,
    opacity: 0.26,
  });
  const orbitRing = new THREE.Mesh(orbitRingGeo, orbitRingMat);
  orbitRing.rotation.set(Math.PI * 0.42, -0.14, 0);
  root.add(orbitRing);

  const pillarColors = [0xa99bff, 0x78b7ff, 0x7be3e0, 0xff8aa0, 0xf7b955];
  const nodeGeo = new THREE.OctahedronGeometry(0.085, 0);
  const pillarNodes: Array<{ mesh: THREE_NS.Mesh; offset: number }> = [];
  for (let i = 0; i < 5; i++) {
    const nMat = new THREE.MeshStandardMaterial({
      color: pillarColors[i],
      emissive: pillarColors[i],
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const mesh = new THREE.Mesh(nodeGeo, nMat);
    root.add(mesh);
    pillarNodes.push({ mesh, offset: (i / 5) * Math.PI * 2 });
  }

  // Subtle ambient micro-particles
  const pCount = lowPower ? 45 : 95;
  const pos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 6.5;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 4.2;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 3.0 - 0.6;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pMat = new THREE.PointsMaterial({
    size: 0.09,
    map: createGlowSpriteTexture(THREE, '#F4F4FF', '#78B7FF'),
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  scene.add(new THREE.Points(pGeo, pMat));

  let targetX = 0;
  let targetY = 0;
  let curX = 0;
  let curY = 0;

  const applyScoreHue = (score: number | null | undefined): void => {
    if (score === null || score === undefined) {
      hexMat.emissive.setHex(0x352e7d);
      scanMat.color.setHex(0x7be3e0);
    } else if (score >= 80) {
      hexMat.emissive.setHex(0x215d6b);
      scanMat.color.setHex(0x7be3e0);
    } else if (score >= 50) {
      hexMat.emissive.setHex(0x314585);
      scanMat.color.setHex(0x78b7ff);
    } else {
      hexMat.emissive.setHex(0x523175);
      scanMat.color.setHex(0xa99bff);
    }
  };

  return {
    resize(width: number, height: number): void {
      const rw = Math.max(1, width);
      const rh = Math.max(1, height);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh, false);
    },
    setPointer(nx: number, ny: number): void {
      targetX = nx;
      targetY = ny;
    },
    updateState(state): void {
      if ('accentScore' in state) {
        applyScoreHue(state.accentScore);
      }
    },
    renderFrame(elapsedSec: number, deltaSec: number): void {
      const dt = Math.min(deltaSec, 0.05);
      curX += (targetX - curX) * Math.min(1, dt * 4.5);
      curY += (targetY - curY) * Math.min(1, dt * 4.5);

      root.position.y = Math.sin(elapsedSec * 0.9) * 0.08;
      root.rotation.y = -0.22 + curX * 0.28 + Math.sin(elapsedSec * 0.45) * 0.08;
      root.rotation.x = 0.08 - curY * 0.18;

      hexGroup.rotation.y = Math.sin(elapsedSec * 0.65) * 0.14;

      leftCodePlate.position.y = 0.26 + Math.sin(elapsedSec * 1.1) * 0.08;
      rightCodePlate.position.y = -0.22 + Math.cos(elapsedSec * 1.0) * 0.08;

      // Sweeping static-analysis scan laser
      scanLine.position.y = Math.sin(elapsedSec * 1.35) * 0.95;
      scanMat.opacity = 0.45 + Math.abs(Math.cos(elapsedSec * 1.35)) * 0.45;

      // 5 C# pillar satellites orbiting on the tilted telemetry ring
      for (const n of pillarNodes) {
        const a = elapsedSec * 0.35 + n.offset;
        const rx = Math.cos(a) * 2.05;
        const rz = Math.sin(a) * 2.05;
        n.mesh.position.set(rx, -rz * 0.26, rz * 0.96);
        n.mesh.rotation.y = elapsedSec * 1.4;
      }

      camera.position.x = curX * 0.22;
      camera.position.y = 0.15 + curY * 0.16;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
    },
    dispose(): void {
      disposeObjectTree(scene);
      renderer.dispose();
    },
  };
}
