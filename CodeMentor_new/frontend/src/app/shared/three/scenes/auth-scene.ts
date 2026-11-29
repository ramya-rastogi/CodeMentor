import type * as THREE_NS from 'three';
import {
  createGlowSpriteTexture,
  createWebGLRenderer,
  disposeObjectTree,
  ThreeSceneContext,
  ThreeSceneHandle,
} from '../webgl-utils';

/**
 * Auth 3D Scene: "Neural Glass Astrolabe"
 * Translucent faceted glass icosahedron, counter-rotating cyan inner core,
 * dual tilted metallic torus rings, 5 orbiting C# skill satellites, and depth-fogged particles.
 */
export function createAuthScene(ctx: ThreeSceneContext): ThreeSceneHandle {
  const { THREE, container, lowPower } = ctx;

  const renderer = createWebGLRenderer(ctx, 1.15);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x090b18, 0.068);

  const w = Math.max(1, container.clientWidth);
  const h = Math.max(1, container.clientHeight);
  const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 60);
  camera.position.set(0, 0.15, 7.6);
  renderer.setSize(w, h, false);

  // Studio-grade lavender / electric-blue / cyan lighting
  const ambient = new THREE.AmbientLight(0x8a95d6, 0.75);
  scene.add(ambient);

  const keyLight = new THREE.PointLight(0xa99bff, 32, 22, 1.5);
  keyLight.position.set(4.2, 3.8, 4.6);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0x78b7ff, 26, 20, 1.6);
  rimLight.position.set(-4.5, -2.5, 3.2);
  scene.add(rimLight);

  const cyanAccent = new THREE.PointLight(0x7be3e0, 18, 16, 1.6);
  cyanAccent.position.set(1.2, -3.6, -2.4);
  scene.add(cyanAccent);

  // Root sculptural assembly positioned right of the hero copy for split layout balance
  const astrolabe = new THREE.Group();
  astrolabe.position.set(1.05, 0.05, 0);
  scene.add(astrolabe);

  // 1. Outer liquid-glass faceted icosahedron
  const outerGeo = new THREE.IcosahedronGeometry(1.52, lowPower ? 0 : 1);
  const outerMat = new THREE.MeshPhysicalMaterial({
    color: 0x191f38,
    emissive: 0x262054,
    emissiveIntensity: 0.45,
    metalness: 0.18,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
  });
  const outerShell = new THREE.Mesh(outerGeo, outerMat);
  astrolabe.add(outerShell);

  // Specular wireframe lattice around the glass shell
  const wireGeo = new THREE.EdgesGeometry(outerGeo);
  const wireMat = new THREE.LineBasicMaterial({
    color: 0xa99bff,
    transparent: true,
    opacity: 0.58,
  });
  const outerWire = new THREE.LineSegments(wireGeo, wireMat);
  outerShell.add(outerWire);

  // 2. Inner 3D `< />` Code Core + counter-rotating cyan wireframe prism
  const innerGeo = new THREE.OctahedronGeometry(1.02, 0);
  const innerWireGeo = new THREE.EdgesGeometry(innerGeo);
  const innerWireMat = new THREE.LineBasicMaterial({
    color: 0x7be3e0,
    transparent: true,
    opacity: 0.45,
  });
  const innerCore = new THREE.LineSegments(innerWireGeo, innerWireMat);
  innerGeo.dispose();
  astrolabe.add(innerCore);

  // Sculpted 3D `< / >` code bracket assembly at the center
  const codeCore = new THREE.Group();
  const bracketMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4ff,
    emissive: 0xa99bff,
    emissiveIntensity: 0.85,
    roughness: 0.18,
    metalness: 0.45,
  });
  const slashMat = new THREE.MeshStandardMaterial({
    color: 0x7be3e0,
    emissive: 0x7be3e0,
    emissiveIntensity: 1.0,
    roughness: 0.18,
    metalness: 0.4,
  });

  const armGeo = new THREE.BoxGeometry(0.32, 0.068, 0.068);
  const lTop = new THREE.Mesh(armGeo, bracketMat);
  lTop.position.set(-0.34, 0.1, 0);
  lTop.rotation.z = 0.68;
  const lBot = new THREE.Mesh(armGeo, bracketMat);
  lBot.position.set(-0.34, -0.1, 0);
  lBot.rotation.z = -0.68;

  const rTop = new THREE.Mesh(armGeo, bracketMat);
  rTop.position.set(0.34, 0.1, 0);
  rTop.rotation.z = -0.68;
  const rBot = new THREE.Mesh(armGeo, bracketMat);
  rBot.position.set(0.34, -0.1, 0);
  rBot.rotation.z = 0.68;

  const slashGeo = new THREE.BoxGeometry(0.068, 0.56, 0.068);
  const slash = new THREE.Mesh(slashGeo, slashMat);
  slash.rotation.z = -0.34;

  codeCore.add(lTop, lBot, rTop, rBot, slash);
  astrolabe.add(codeCore);
  const nucleus = codeCore;

  // 3. Dual tilted orbital torus rings
  const ring1Geo = new THREE.TorusGeometry(2.22, 0.022, 16, lowPower ? 64 : 110);
  const ring1Mat = new THREE.MeshStandardMaterial({
    color: 0xa99bff,
    emissive: 0x6256c8,
    emissiveIntensity: 0.55,
    metalness: 0.82,
    roughness: 0.18,
  });
  const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
  ring1.rotation.set(Math.PI * 0.34, Math.PI * 0.14, 0);
  astrolabe.add(ring1);

  const ring2Geo = new THREE.TorusGeometry(2.68, 0.016, 12, lowPower ? 64 : 110);
  const ring2Mat = new THREE.MeshStandardMaterial({
    color: 0x78b7ff,
    emissive: 0x3b78c7,
    emissiveIntensity: 0.5,
    metalness: 0.85,
    roughness: 0.2,
    transparent: true,
    opacity: 0.82,
  });
  const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
  ring2.rotation.set(-Math.PI * 0.28, Math.PI * 0.42, 0.25);
  astrolabe.add(ring2);

  // 4. Five orbiting satellite nodes (5 C# pillars)
  const pillarColors = [0xa99bff, 0x78b7ff, 0x7be3e0, 0xff8aa0, 0xf7b955];
  const satellites: Array<{ mesh: THREE_NS.Mesh; radius: number; speed: number; offset: number; tilt: number }> = [];
  const satGeo = new THREE.OctahedronGeometry(0.11, 0);
  for (let i = 0; i < 5; i++) {
    const satMat = new THREE.MeshStandardMaterial({
      color: pillarColors[i],
      emissive: pillarColors[i],
      emissiveIntensity: 0.85,
      metalness: 0.5,
      roughness: 0.22,
    });
    const mesh = new THREE.Mesh(satGeo, satMat);
    astrolabe.add(mesh);
    satellites.push({
      mesh,
      radius: i % 2 === 0 ? 2.22 : 2.68,
      speed: 0.28 + i * 0.06,
      offset: (i / 5) * Math.PI * 2,
      tilt: i % 2 === 0 ? 0.55 : -0.48,
    });
  }

  // 5. Atmospheric particle starfield
  const particleCount = lowPower ? 90 : 210;
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 14;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 10;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 8 - 1.5;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const glowTex = createGlowSpriteTexture(THREE, '#F4F4FF', '#A99BFF');
  const particleMat = new THREE.PointsMaterial({
    size: lowPower ? 0.14 : 0.12,
    map: glowTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  scene.add(particles);

  let targetX = 0;
  let targetY = 0;
  let curX = 0;
  let curY = 0;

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
    renderFrame(elapsedSec: number, deltaSec: number): void {
      const dt = Math.min(deltaSec, 0.05);
      curX += (targetX - curX) * Math.min(1, dt * 4.5);
      curY += (targetY - curY) * Math.min(1, dt * 4.5);

      astrolabe.position.y = 0.05 + Math.sin(elapsedSec * 0.85) * 0.14;
      astrolabe.rotation.y = curX * 0.28;
      astrolabe.rotation.x = -curY * 0.18;

      outerShell.rotation.y = elapsedSec * 0.18;
      outerShell.rotation.x = elapsedSec * 0.11;

      innerCore.rotation.y = -elapsedSec * 0.34;
      innerCore.rotation.z = elapsedSec * 0.22;

      const pulse = 1 + Math.sin(elapsedSec * 2.1) * 0.045;
      nucleus.scale.setScalar(pulse);
      nucleus.rotation.y = Math.sin(elapsedSec * 0.7) * 0.32;

      ring1.rotation.z = elapsedSec * 0.16;
      ring2.rotation.z = -elapsedSec * 0.12;

      for (const s of satellites) {
        const a = elapsedSec * s.speed + s.offset;
        s.mesh.position.set(
          Math.cos(a) * s.radius,
          Math.sin(a) * Math.sin(s.tilt) * s.radius * 0.65,
          Math.sin(a) * Math.cos(s.tilt) * s.radius,
        );
        s.mesh.rotation.y = elapsedSec * 1.2;
      }

      particles.rotation.y = elapsedSec * 0.025 + curX * 0.08;
      particles.rotation.x = curY * 0.05;

      camera.position.x = curX * 0.45;
      camera.position.y = 0.15 + curY * 0.3;
      camera.lookAt(0.08, 0, 0);

      renderer.render(scene, camera);
    },
    dispose(): void {
      disposeObjectTree(scene);
      renderer.dispose();
    },
  };
}
