import type * as THREE_NS from 'three';
import {
  createGlowSpriteTexture,
  createWebGLRenderer,
  disposeObjectTree,
  SkillNodeInput,
  ThreeSceneContext,
  ThreeSceneHandle,
} from '../webgl-utils';

interface NodeVisual {
  topic: string;
  group: THREE_NS.Group;
  core: THREE_NS.Mesh;
  ring: THREE_NS.Mesh;
  label: THREE_NS.Sprite;
  hitTarget: THREE_NS.Mesh;
  basePos: THREE_NS.Vector3;
  phase: number;
  attempted: boolean;
  hexColor: number;
}

/**
 * Skill Tracker 3D Scene: "C# Skill Telemetry Matrix"
 * - Central C# Hexagonal Hub
 * - 3D glass skill pods with score-arc rings, circuit filaments, and crisp HUD labels
 *   showing real topic names and backend metrics (score / attempts / untried)
 * - Raycast hover + click selection synced with the Skill Inspector
 */
export function createConstellationScene(ctx: ThreeSceneContext): ThreeSceneHandle {
  const { THREE, canvas, container, lowPower } = ctx;

  const renderer = createWebGLRenderer(ctx, 1.18);

  const scene = new THREE.Scene();
  const w = Math.max(1, container.clientWidth);
  const h = Math.max(1, container.clientHeight);
  const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 60);
  const baseZ = (aspect: number): number => Math.max(8.2, 8.2 * (1.45 / Math.max(0.75, aspect)));
  camera.position.set(0, 0.75, baseZ(w / h));
  renderer.setSize(w, h, false);

  scene.add(new THREE.AmbientLight(0x95a0e0, 0.95));

  const keyLight = new THREE.PointLight(0xa99bff, 32, 24, 1.5);
  keyLight.position.set(4.5, 4.5, 5.0);
  scene.add(keyLight);

  const fillLight = new THREE.PointLight(0x78b7ff, 24, 22, 1.5);
  fillLight.position.set(-4.5, -1.5, 4.5);
  scene.add(fillLight);

  const matrix = new THREE.Group();
  scene.add(matrix);

  // ------------------------------------------------------------------
  // 1. Central C# Hexagonal Hub
  // ------------------------------------------------------------------
  const hubGroup = new THREE.Group();
  matrix.add(hubGroup);

  const hexShape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const x = Math.cos(a) * 0.72;
    const y = Math.sin(a) * 0.72;
    if (i === 0) hexShape.moveTo(x, y);
    else hexShape.lineTo(x, y);
  }
  hexShape.closePath();

  const hexGeo = new THREE.ExtrudeGeometry(hexShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.028,
    bevelSegments: 2,
  });
  hexGeo.center();

  const hubMesh = new THREE.Mesh(
    hexGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0x161c38,
      emissive: 0x3b358f,
      emissiveIntensity: 0.55,
      metalness: 0.38,
      roughness: 0.15,
      clearcoat: 1,
    }),
  );
  hubMesh.rotation.x = -Math.PI * 0.18;
  hubGroup.add(hubMesh);

  hubMesh.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(hexGeo),
      new THREE.LineBasicMaterial({ color: 0x7be3e0, transparent: true, opacity: 0.72 }),
    ),
  );

  // C# emblem on hub face
  const cMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.21, 0.048, 12, 30, Math.PI * 1.44),
    new THREE.MeshStandardMaterial({ color: 0xf4f4ff, emissive: 0xa99bff, emissiveIntensity: 0.75 }),
  );
  cMesh.position.set(-0.15, 0, 0.11);
  cMesh.rotation.z = Math.PI * 0.28;
  hubMesh.add(cMesh);

  const hMat = new THREE.MeshStandardMaterial({ color: 0x7be3e0, emissive: 0x7be3e0, emissiveIntensity: 0.8 });
  const vGeo = new THREE.BoxGeometry(0.036, 0.28, 0.045);
  const hGeo = new THREE.BoxGeometry(0.22, 0.036, 0.045);
  const hashG = new THREE.Group();
  hashG.position.set(0.22, 0, 0.11);
  const hv1 = new THREE.Mesh(vGeo, hMat);
  hv1.position.x = -0.048;
  hv1.rotation.z = -0.15;
  const hv2 = new THREE.Mesh(vGeo, hMat);
  hv2.position.x = 0.048;
  hv2.rotation.z = -0.15;
  const hh1 = new THREE.Mesh(hGeo, hMat);
  hh1.position.y = 0.055;
  const hh2 = new THREE.Mesh(hGeo, hMat);
  hh2.position.y = -0.055;
  hashG.add(hv1, hv2, hh1, hh2);
  hubMesh.add(hashG);

  // Architectural telemetry guide rings aligned with the tilted skill plane
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xa99bff, transparent: true, opacity: 0.2 });
  const outerGuide = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.012, 10, lowPower ? 56 : 110), ringMat);
  outerGuide.rotation.x = -Math.PI * 0.26;
  matrix.add(outerGuide);

  const innerGuide = new THREE.Mesh(
    new THREE.TorusGeometry(1.45, 0.008, 8, lowPower ? 48 : 80),
    new THREE.MeshBasicMaterial({ color: 0x78b7ff, transparent: true, opacity: 0.15 }),
  );
  innerGuide.rotation.x = -Math.PI * 0.26;
  matrix.add(innerGuide);

  // Dynamic group for skill pods + filaments + packets
  const nodesGroup = new THREE.Group();
  matrix.add(nodesGroup);

  // Subtle depth particles
  const pCount = lowPower ? 45 : 95;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 12;
    pPos[i * 3 + 1] = (Math.random() - 0.5) * 6;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 7 - 1;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  scene.add(
    new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        size: 0.095,
        map: createGlowSpriteTexture(THREE, '#F4F4FF', '#78B7FF'),
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ),
  );

  const raycaster = new THREE.Raycaster();
  const pointerVec = new THREE.Vector2();
  let nodeVisuals: NodeVisual[] = [];
  let packets: Array<{ mesh: THREE_NS.Mesh; end: THREE_NS.Vector3; speed: number; offset: number }> = [];
  let selectedTopic: string | null = null;
  let hoveredTopic: string | null = null;
  let pointerX = 0;
  let pointerY = 0;
  let curX = 0;
  let curY = 0;
  const tmpScale = new THREE.Vector3();

  function statusForSkill(s: SkillNodeInput): { colorHex: number; cssColor: string; subtitle: string } {
    if (s.attempts === 0) {
      return { colorHex: 0x6b7496, cssColor: '#929BB8', subtitle: 'Untried' };
    }
    if (s.isWeakest) {
      const sub = s.average !== null ? `${Math.round(s.average)}/100 · Weakest` : `${s.attempts ?? ''} runs`;
      return { colorHex: 0xff8aa0, cssColor: '#FF8AA0', subtitle: sub };
    }
    if (s.average !== null) {
      if (s.average >= 80) return { colorHex: 0x7be3e0, cssColor: '#7BE3E0', subtitle: `${Math.round(s.average)}/100 · Strong` };
      if (s.average >= 50) return { colorHex: 0x78b7ff, cssColor: '#78B7FF', subtitle: `${Math.round(s.average)}/100 · Developing` };
      return { colorHex: 0xff8aa0, cssColor: '#FF8AA0', subtitle: `${Math.round(s.average)}/100 · Needs work` };
    }
    const runs = s.attempts !== null ? `${s.attempts} ${s.attempts === 1 ? 'run' : 'runs'}` : 'Practised';
    return { colorHex: 0xa99bff, cssColor: '#A99BFF', subtitle: runs };
  }

  function createHudSprite(skill: SkillNodeInput, cssColor: string, subtitle: string): THREE_NS.Sprite {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 104;
    const g = c.getContext('2d');
    if (g) {
      // Rounded glass pill
      const r = 20;
      const w = 308;
      const h = 92;
      const x = 6;
      const y = 6;
      g.fillStyle = 'rgba(11, 15, 32, 0.88)';
      g.beginPath();
      g.roundRect(x, y, w, h, r);
      g.fill();

      g.strokeStyle = cssColor;
      g.lineWidth = 2.5;
      g.stroke();

      // Status dot
      g.fillStyle = cssColor;
      g.beginPath();
      g.arc(34, 38, 7, 0, Math.PI * 2);
      g.fill();

      // Topic title
      g.fillStyle = '#F4F4FF';
      g.font = '700 26px "Space Grotesk", "Inter", system-ui, sans-serif';
      g.textBaseline = 'middle';
      g.fillText(skill.shortLabel, 52, 39);

      // Metric subtitle
      g.fillStyle = '#B8C2E0';
      g.font = '600 20px "Inter", system-ui, sans-serif';
      g.fillText(subtitle, 52, 72);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.52, 0.5, 1);
    sprite.position.set(0, 0.68, 0);
    return sprite;
  }

  function rebuildNodes(skills: SkillNodeInput[]): void {
    disposeObjectTree(nodesGroup);
    nodesGroup.clear();
    nodeVisuals = [];
    packets = [];
    if (!skills.length) return;

    const linePositions: number[] = [];
    const podGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.12, 6);
    const hitGeo = new THREE.SphereGeometry(0.62, 12, 12);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const packetGeo = new THREE.SphereGeometry(0.055, 8, 8);

    skills.forEach((s, idx) => {
      // Staggered 3D amphitheater pentagon so every floating HUD label stays separated across viewports
      const angle = (idx / skills.length) * Math.PI * 2;
      const basePos = new THREE.Vector3(
        Math.sin(angle) * 2.65,
        Math.cos(angle) * 1.05,
        -Math.cos(angle) * 1.15,
      );

      const { colorHex, cssColor, subtitle } = statusForSkill(s);
      const attempted = s.attempts !== 0;

      const group = new THREE.Group();
      group.position.copy(basePos);

      // Dark-glass hexagonal pod
      const coreMat = new THREE.MeshPhysicalMaterial({
        color: 0x161d3a,
        emissive: colorHex,
        emissiveIntensity: attempted ? 0.36 : 0.1,
        metalness: 0.35,
        roughness: 0.16,
        clearcoat: 1,
      });
      const core = new THREE.Mesh(podGeo.clone(), coreMat);
      core.rotation.x = Math.PI * 0.08;
      group.add(core);

      core.add(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(podGeo),
          new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: attempted ? 0.9 : 0.45 }),
        ),
      );

      // Score progress arc ring around the pod
      const arcFraction = s.average !== null ? Math.max(0.12, Math.min(1, s.average / 100)) : attempted ? 0.5 : 1;
      const ringGeo = new THREE.TorusGeometry(0.49, 0.028, 10, 42, Math.PI * 2 * arcFraction);
      const ringMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: attempted ? 0.85 : 0.28,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI * 0.48;
      group.add(ring);

      // Floating HUD label sprite showing topic name + live metric
      const label = createHudSprite(s, cssColor, subtitle);
      group.add(label);

      // Invisible generous raycast target
      const hitTarget = new THREE.Mesh(hitGeo, hitMat);
      hitTarget.userData = { topic: s.topic };
      group.add(hitTarget);

      nodesGroup.add(group);
      nodeVisuals.push({
        topic: s.topic,
        group,
        core,
        ring,
        label,
        hitTarget,
        basePos,
        phase: idx * 1.15,
        attempted,
        hexColor: colorHex,
      });

      // Circuit filament from C# hub to pod
      linePositions.push(0, 0, 0, basePos.x, basePos.y, basePos.z);

      // Animated data packet along attempted skill filaments
      if (attempted) {
        const pktMat = new THREE.MeshBasicMaterial({ color: colorHex });
        const pkt = new THREE.Mesh(packetGeo, pktMat);
        nodesGroup.add(pkt);
        packets.push({ mesh: pkt, end: basePos, speed: 0.42 + idx * 0.05, offset: idx * 0.23 });
      }
    });

    podGeo.dispose();

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
    nodesGroup.add(
      new THREE.LineSegments(
        lineGeo,
        new THREE.LineBasicMaterial({ color: 0x78b7ff, transparent: true, opacity: 0.28 }),
      ),
    );
  }

  return {
    resize(width: number, height: number): void {
      const rw = Math.max(1, width);
      const rh = Math.max(1, height);
      const aspect = rw / rh;
      camera.aspect = aspect;
      camera.position.z = baseZ(aspect);
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh, false);
    },
    setPointer(nx: number, ny: number): void {
      pointerX = nx;
      pointerY = ny;
      pointerVec.set(nx, ny);
      if (nodeVisuals.length) {
        raycaster.setFromCamera(pointerVec, camera);
        const hits = raycaster.intersectObjects(nodeVisuals.map((v) => v.hitTarget), false);
        hoveredTopic = hits.length ? ((hits[0].object.userData['topic'] as string) ?? null) : null;
        canvas.style.cursor = hoveredTopic ? 'pointer' : 'default';
      }
    },
    pickAt(nx: number, ny: number): string | null {
      if (!nodeVisuals.length) return null;
      pointerVec.set(nx, ny);
      raycaster.setFromCamera(pointerVec, camera);
      const hits = raycaster.intersectObjects(nodeVisuals.map((v) => v.hitTarget), false);
      return hits.length ? ((hits[0].object.userData['topic'] as string) ?? null) : null;
    },
    updateState(state): void {
      if (state.skills) {
        rebuildNodes(state.skills);
      }
      if ('selectedTopic' in state) {
        selectedTopic = state.selectedTopic ?? null;
      }
    },
    renderFrame(elapsedSec: number, deltaSec: number): void {
      const dt = Math.min(deltaSec, 0.05);
      curX += (pointerX - curX) * Math.min(1, dt * 4.5);
      curY += (pointerY - curY) * Math.min(1, dt * 4.5);

      // Gentle architectural sway + pointer parallax so all 5 labels stay legible
      matrix.rotation.y = Math.sin(elapsedSec * 0.22) * 0.16 + curX * 0.22;
      matrix.rotation.x = -curY * 0.1;

      hubMesh.rotation.y = Math.sin(elapsedSec * 0.5) * 0.18;

      for (const nv of nodeVisuals) {
        const active = nv.topic === selectedTopic || nv.topic === hoveredTopic;
        nv.group.position.y = nv.basePos.y + Math.sin(elapsedSec * 1.3 + nv.phase) * 0.07;
        const targetScale = active ? 1.18 : 1.0;
        tmpScale.setScalar(targetScale);
        nv.group.scale.lerp(tmpScale, Math.min(1, dt * 8));
        nv.core.rotation.y = elapsedSec * (active ? 0.9 : 0.25);
        nv.ring.rotation.z = elapsedSec * (active ? 1.35 : 0.35);

        const coreMat = nv.core.material as THREE_NS.MeshPhysicalMaterial;
        coreMat.emissiveIntensity = active ? 0.72 : nv.attempted ? 0.34 : 0.1;
        const labelMat = nv.label.material as THREE_NS.SpriteMaterial;
        labelMat.opacity = active ? 1.0 : 0.88;
      }

      for (const p of packets) {
        const t = (elapsedSec * p.speed + p.offset) % 1;
        p.mesh.position.set(p.end.x * t, p.end.y * t, p.end.z * t);
      }

      camera.position.x = curX * 0.28;
      camera.position.y = 0.75 + curY * 0.2;
      camera.lookAt(0, 0.08, 0);

      renderer.render(scene, camera);
    },
    dispose(): void {
      disposeObjectTree(scene);
      renderer.dispose();
    },
  };
}
