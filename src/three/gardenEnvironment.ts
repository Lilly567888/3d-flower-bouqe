import * as THREE from 'three';
import { createLeafGeometry, createPetalGeometry } from './flowerBuilder';
import { ProceduralTextureSet } from './proceduralTextures';

interface BackgroundFlower {
  group: THREE.Group;
  head: THREE.Group;
  phase: number;
  targetScale: number;
  baseRotZ: number;
}

interface ButterflyData {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  centerX: number;
  centerY: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
  flapSpeed: number;
}

interface FloatingPetalData {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  scale: number;
  phase: number;
}

interface BurstParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

export interface GardenEnvironment {
  root: THREE.Group;
  triggerBurst: (origin: THREE.Vector3, count?: number) => void;
  update: (
    elapsed: number,
    delta: number,
    gardenReveal: number,
    breezeStrength: number,
    surpriseIntensity: number,
  ) => void;
  dispose: () => void;
}

export function createGardenEnvironment(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
): GardenEnvironment {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // ─── 1. CUSTOM GLSL DREAMY PASTEL SKY DOME ────────────────────────────────
  const skyGeo = new THREE.SphereGeometry(55, 32, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uHorizon: { value: new THREE.Color('#FFF9F5') },
      uBlush: { value: new THREE.Color('#F3E2F7') },
      uBabyPink: { value: new THREE.Color('#E3CEF2') },
      uLavender: { value: new THREE.Color('#CEB7EA') },
      uSoftPurple: { value: new THREE.Color('#B89CE0') },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uHorizon;
      uniform vec3 uBlush;
      uniform vec3 uBabyPink;
      uniform vec3 uLavender;
      uniform vec3 uSoftPurple;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

        vec3 col = mix(uHorizon, uBlush, smoothstep(0.45, 0.56, h));
        col = mix(col, uBabyPink, smoothstep(0.55, 0.72, h));
        col = mix(col, uLavender, smoothstep(0.70, 0.88, h));
        col = mix(col, uSoftPurple, smoothstep(0.86, 1.0, h));

        // Soft warm sun-halo behind horizon
        float sunGlow = pow(max(0.0, dot(dir, normalize(vec3(-0.3, 0.25, -0.9)))), 5.0);
        col += vec3(1.0, 0.94, 0.9) * sunGlow * 0.28;

        // Subtle high sky sparkle dust
        vec2 grid = floor(dir.xz * 48.0 + dir.y * 24.0);
        float star = step(0.992, hash(grid));
        float twinkle = 0.5 + 0.5 * sin(uTime * 1.8 + hash(grid + 4.2) * 20.0);
        col += vec3(1.0, 0.98, 1.0) * star * twinkle * smoothstep(0.55, 0.9, h) * 0.35;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  disposables.push(skyGeo, skyMat);
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  root.add(skyDome);

  // ─── 2. SCULPTED GARDEN MOUND & MEADOW TERRAIN ───────────────────────────
  const groundGeo = new THREE.CircleGeometry(28, 72);
  groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i);
    const dist = Math.hypot(x, z);
    // Gentle elevated central flower mound + softly rolling garden hills
    const mound = Math.exp(-dist * dist * 0.45) * 0.14;
    const waves =
      Math.sin(x * 0.42) * Math.cos(z * 0.38) * 0.22 * smoothstep(1.8, 8.0, dist);
    gPos.setY(i, mound + waves - 0.06);
  }
  groundGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.groundTexture,
    roughness: 0.88,
    metalness: 0.02,
    color: new THREE.Color('#E8EFE6'),
  });
  disposables.push(groundGeo, groundMat);
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  root.add(groundMesh);

  // Soft radial contact shadow directly beneath hero flower / bouquet
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sCtx = shadowCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  sGrad.addColorStop(0, 'rgba(92, 56, 82, 0.34)');
  sGrad.addColorStop(0.55, 'rgba(92, 56, 82, 0.12)');
  sGrad.addColorStop(1, 'rgba(92, 56, 82, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactTex = new THREE.CanvasTexture(shadowCanvas);
  const contactGeo = new THREE.PlaneGeometry(2.1, 2.1);
  contactGeo.rotateX(-Math.PI / 2);
  const contactMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  disposables.push(contactTex, contactGeo, contactMat);
  const contactShadow = new THREE.Mesh(contactGeo, contactMat);
  contactShadow.position.y = 0.095;
  root.add(contactShadow);

  // ─── 3. BACKGROUND 3D FLOWERS (MULTI-DEPTH GARDEN) ───────────────────────
  const bgFlowerGroup = new THREE.Group();
  root.add(bgFlowerGroup);

  const bgPetalGeo = createPetalGeometry({
    width: 0.28,
    length: 0.44,
    cup: 0.08,
    arch: 0.15,
    curlTip: 0.05,
    baseColor: new THREE.Color('#FFF9F5'),
    tipColor: new THREE.Color('#FFFFFF'),
  });
  const bgLeafGeo = createLeafGeometry(0.18, 0.44);
  const bgStemGeo = new THREE.CylinderGeometry(0.014, 0.022, 0.9, 6);
  bgStemGeo.translate(0, 0.45, 0);
  const bgCenterGeo = new THREE.SphereGeometry(0.055, 10, 8);
  const bgCenterMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#F6C453'),
    emissive: new THREE.Color('#D99B26'),
    emissiveIntensity: 0.22,
    roughness: 0.38,
    envMapIntensity: 0.25,
  });
  const bgStemMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#398B58'),
    roughness: 0.56,
    envMapIntensity: 0.2,
  });
  const bgLeafMat = new THREE.MeshStandardMaterial({
    map: textures.leafTexture,
    color: new THREE.Color('#D6EEDB'),
    roughness: 0.48,
    envMapIntensity: 0.22,
    side: THREE.DoubleSide,
  });

  const paletteHex = ['#FF4F91', '#FF9EBD', '#B99AEF', '#E83E78', '#9870D5'];
  const bgPetalMats = paletteHex.map((hex) => {
    const m = new THREE.MeshPhysicalMaterial({
      map: textures.petalTexture,
      color: new THREE.Color(hex),
      roughness: 0.48,
      envMapIntensity: 0.22,
      sheen: 0.65,
      sheenColor: new THREE.Color('#FFD8E8'),
      side: THREE.DoubleSide,
    });
    disposables.push(m);
    return m;
  });
  disposables.push(
    bgPetalGeo,
    bgLeafGeo,
    bgStemGeo,
    bgCenterGeo,
    bgCenterMat,
    bgStemMat,
    bgLeafMat,
  );

  const bgFlowers: BackgroundFlower[] = [];
  const bgCount = 18;
  for (let i = 0; i < bgCount; i++) {
    const angle = (i / bgCount) * Math.PI * 2 + (i % 3) * 0.18;
    const dist = 2.65 + (i % 4) * 1.45 + Math.random() * 0.7;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist - 0.6;
    const terrainY =
      Math.sin(x * 0.42) * Math.cos(z * 0.38) * 0.22 * smoothstep(1.8, 8.0, dist) -
      0.06;

    const g = new THREE.Group();
    g.position.set(x, terrainY, z);
    const targetScale = 0.65 + (i % 3) * 0.22;
    g.scale.setScalar(0.001);

    const stem = new THREE.Mesh(bgStemGeo, bgStemMat);
    g.add(stem);

    // 2 leaves
    for (let l = 0; l < 2; l++) {
      const leaf = new THREE.Mesh(bgLeafGeo, bgLeafMat);
      leaf.position.y = 0.26 + l * 0.16;
      leaf.rotation.y = l * Math.PI + i;
      leaf.rotation.x = 0.48;
      g.add(leaf);
    }

    const head = new THREE.Group();
    head.position.y = 0.88;
    head.rotation.x = 0.22;
    const c = new THREE.Mesh(bgCenterGeo, bgCenterMat);
    head.add(c);

    const pMat = bgPetalMats[i % bgPetalMats.length];
    const pCount = 7;
    for (let p = 0; p < pCount; p++) {
      const pPivot = new THREE.Group();
      const az = (p / pCount) * Math.PI * 2;
      pPivot.rotation.y = az;
      const pMesh = new THREE.Mesh(bgPetalGeo, pMat);
      pMesh.rotation.x = 0.88;
      pPivot.add(pMesh);
      head.add(pPivot);
    }

    g.add(head);
    bgFlowerGroup.add(g);
    bgFlowers.push({
      group: g,
      head,
      phase: i * 0.9,
      targetScale,
      baseRotZ: (Math.random() - 0.5) * 0.12,
    });
  }

  // ─── 4. SOFT GLOWING GARDEN LANTERN ORBS ─────────────────────────────────
  const orbGeo = new THREE.SphereGeometry(0.11, 14, 14);
  const orbMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#FFF4F8'),
    transparent: true,
    opacity: 0.45,
  });
  disposables.push(orbGeo, orbMat);
  const gardenOrbs: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + 0.4;
    const r = 3.2 + (i % 3) * 1.9;
    const orb = new THREE.Mesh(orbGeo, orbMat);
    const baseY = 0.55 + (i % 4) * 0.45;
    orb.position.set(Math.cos(ang) * r, baseY, Math.sin(ang) * r - 0.5);
    orb.scale.setScalar(0.6 + (i % 3) * 0.45);
    bgFlowerGroup.add(orb);
    gardenOrbs.push({ mesh: orb, baseY, phase: i * 1.2 });
  }

  // ─── 5. TINY GLOWING 3D BUTTERFLIES ──────────────────────────────────────
  const butterflyGeo = new THREE.PlaneGeometry(0.22, 0.24);
  butterflyGeo.translate(0.11, 0, 0); // pivot at body spine
  const butterflyMat = new THREE.MeshPhysicalMaterial({
    map: textures.butterflyWingTexture,
    emissive: new THREE.Color('#F8C8DC'),
    emissiveIntensity: 0.42,
    roughness: 0.3,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
  const bodyGeo = new THREE.CapsuleGeometry(0.012, 0.08, 4, 8);
  bodyGeo.rotateX(Math.PI / 2);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#FFF9F5'),
    emissive: new THREE.Color('#DCC6F5'),
    emissiveIntensity: 0.5,
  });
  disposables.push(butterflyGeo, butterflyMat, bodyGeo, bodyMat);

  const butterflies: ButterflyData[] = [];
  for (let i = 0; i < 6; i++) {
    const bGroup = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    const leftWing = new THREE.Mesh(butterflyGeo, butterflyMat);
    leftWing.rotation.x = -Math.PI / 2;
    const rightWing = new THREE.Mesh(butterflyGeo, butterflyMat);
    rightWing.rotation.x = -Math.PI / 2;
    rightWing.scale.x = -1;
    bGroup.add(body, leftWing, rightWing);
    root.add(bGroup);

    butterflies.push({
      group: bGroup,
      leftWing,
      rightWing,
      centerX: (Math.random() - 0.5) * 2.2,
      centerY: 1.85 + (i % 3) * 0.55,
      centerZ: (Math.random() - 0.5) * 1.8,
      radiusX: 1.15 + (i % 3) * 0.55,
      radiusZ: 1.05 + ((i + 1) % 3) * 0.5,
      speed: 0.35 + (i % 3) * 0.1,
      phase: i * 1.15,
      flapSpeed: 10 + (i % 3) * 2.2,
    });
  }

  // ─── 6. INSTANCED FLOATING 3D PETALS ─────────────────────────────────────
  const floatPetalGeo = createPetalGeometry({
    width: 0.14,
    length: 0.22,
    cup: 0.04,
    arch: 0.06,
    curlTip: 0.02,
    baseColor: new THREE.Color('#FFF9F5'),
    tipColor: new THREE.Color('#F8C8DC'),
  });
  const floatPetalMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.46,
    envMapIntensity: 0.24,
    sheen: 0.65,
    sheenColor: new THREE.Color('#FFE4EC'),
    emissive: new THREE.Color('#FF4F91'),
    emissiveIntensity: 0.04,
    side: THREE.DoubleSide,
  });
  disposables.push(floatPetalGeo, floatPetalMat);

  const petalCount = 140;
  const floatingPetalsMesh = new THREE.InstancedMesh(
    floatPetalGeo,
    floatPetalMat,
    petalCount,
  );
  floatingPetalsMesh.frustumCulled = false;
  const paletteColors = paletteHex.map((h) => new THREE.Color(h));
  for (let i = 0; i < petalCount; i++) {
    floatingPetalsMesh.setColorAt(i, paletteColors[i % paletteColors.length]);
  }
  if (floatingPetalsMesh.instanceColor) {
    floatingPetalsMesh.instanceColor.needsUpdate = true;
  }
  root.add(floatingPetalsMesh);

  const floatingPetals: FloatingPetalData[] = Array.from(
    { length: petalCount },
    (_, i) => ({
      x: (Math.random() - 0.5) * 14,
      y: Math.random() * 8 + 0.3,
      z: (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * 0.18,
      vy: -(0.14 + Math.random() * 0.24),
      vz: (Math.random() - 0.5) * 0.18,
      rx: Math.random() * Math.PI * 2,
      ry: Math.random() * Math.PI * 2,
      rz: Math.random() * Math.PI * 2,
      vrx: (Math.random() - 0.5) * 1.1,
      vry: (Math.random() - 0.5) * 1.1,
      scale: 0.65 + (i % 5) * 0.18,
      phase: Math.random() * Math.PI * 2,
    }),
  );

  // ─── 7. CUSTOM GLSL FIREFLY & BURST PARTICLES ────────────────────────────
  const fireflyCount = 260;
  const ffPos = new Float32Array(fireflyCount * 3);
  const ffColor = new Float32Array(fireflyCount * 3);
  const ffPhase = new Float32Array(fireflyCount);
  const ffSize = new Float32Array(fireflyCount);

  const ffPalette = [
    new THREE.Color('#FFF9F5'),
    new THREE.Color('#FFE4EC'),
    new THREE.Color('#F8C8DC'),
    new THREE.Color('#DCC6F5'),
    new THREE.Color('#FFE2A8'),
  ];

  const ffBasePositions: { x: number; y: number; z: number; r: number }[] = [];

  for (let i = 0; i < fireflyCount; i++) {
    const isNearSeed = i < 45;
    const rad = isNearSeed ? 0.35 + Math.random() * 1.1 : 1.0 + Math.random() * 8.5;
    const ang = Math.random() * Math.PI * 2;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    const y = isNearSeed ? 0.4 + Math.random() * 1.3 : 0.25 + Math.random() * 4.8;

    ffBasePositions.push({ x, y, z, r: rad });
    ffPos[i * 3] = x;
    ffPos[i * 3 + 1] = y;
    ffPos[i * 3 + 2] = z;

    const col = ffPalette[i % ffPalette.length];
    ffColor[i * 3] = col.r;
    ffColor[i * 3 + 1] = col.g;
    ffColor[i * 3 + 2] = col.b;

    ffPhase[i] = Math.random() * Math.PI * 2;
    ffSize[i] = isNearSeed ? 18 + Math.random() * 14 : 14 + Math.random() * 20;
  }

  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  ffGeo.setAttribute('aColor', new THREE.BufferAttribute(ffColor, 3));
  ffGeo.setAttribute('aPhase', new THREE.BufferAttribute(ffPhase, 1));
  ffGeo.setAttribute('aSize', new THREE.BufferAttribute(ffSize, 1));

  const ffMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aPhase;
      attribute float aSize;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = aColor;
        float twinkle = 0.4 + 0.6 * (0.5 + 0.5 * sin(uTime * 2.1 + aPhase));
        vAlpha = twinkle;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (1.0 / max(1.2, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float d = distance(gl_PointCoord, vec2(0.5));
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.2);
        gl_FragColor = vec4(vColor, glow * vAlpha * 0.85);
      }
    `,
  });
  disposables.push(ffGeo, ffMat);
  const fireflies = new THREE.Points(ffGeo, ffMat);
  fireflies.frustumCulled = false;
  root.add(fireflies);

  // Pooled burst particle system (90 particles, zero GC)
  const burstMax = 90;
  const bPos = new Float32Array(burstMax * 3);
  const bCol = new Float32Array(burstMax * 3);
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  bGeo.setAttribute('color', new THREE.BufferAttribute(bCol, 3));

  const bMat = new THREE.PointsMaterial({
    size: 0.16,
    map: textures.sparkleTexture,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.95,
  });
  disposables.push(bGeo, bMat);
  const burstPoints = new THREE.Points(bGeo, bMat);
  burstPoints.frustumCulled = false;
  root.add(burstPoints);

  const burstPool: BurstParticle[] = Array.from({ length: burstMax }, (_, i) => ({
    active: false,
    x: 0,
    y: -50,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 1.5,
    color: ffPalette[i % ffPalette.length],
  }));

  const triggerBurst = (origin: THREE.Vector3, count = 42): void => {
    let spawned = 0;
    for (let i = 0; i < burstMax && spawned < count; i++) {
      const p = burstPool[i];
      if (!p.active) {
        p.active = true;
        p.x = origin.x + (Math.random() - 0.5) * 0.25;
        p.y = origin.y + (Math.random() - 0.5) * 0.25;
        p.z = origin.z + (Math.random() - 0.5) * 0.25;

        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 0.8 + Math.random() * 1.9;

        p.vx = Math.sin(phi) * Math.cos(theta) * speed;
        p.vy = Math.abs(Math.cos(phi)) * speed * 0.85 + 0.55;
        p.vz = Math.sin(phi) * Math.sin(theta) * speed;
        p.life = 0;
        p.maxLife = 1.2 + Math.random() * 0.9;
        spawned++;
      }
    }
  };

  // Pre-allocated dummy for InstancedMesh updates
  const _dummy = new THREE.Object3D();
  const _nextPos = new THREE.Vector3();

  const update = (
    elapsed: number,
    delta: number,
    gardenReveal: number,
    breezeStrength: number,
    surpriseIntensity: number,
  ): void => {
    const dt = Math.min(delta, 0.05);
    skyMat.uniforms.uTime.value = elapsed;
    ffMat.uniforms.uTime.value = elapsed;

    // Background 3D flowers reveal & sway
    const gEase = THREE.MathUtils.smoothstep(gardenReveal, 0, 1);
    bgFlowerGroup.visible = gEase > 0.01;
    if (bgFlowerGroup.visible) {
      bgFlowers.forEach((f) => {
        const s = f.targetScale * gEase;
        f.group.scale.setScalar(Math.max(0.001, s));
        f.group.rotation.z =
          f.baseRotZ +
          Math.sin(elapsed * 1.1 + f.phase) * 0.055 * breezeStrength;
        f.group.rotation.x =
          Math.cos(elapsed * 0.9 + f.phase) * 0.035 * breezeStrength;
      });

      gardenOrbs.forEach((o) => {
        o.mesh.position.y =
          o.baseY + Math.sin(elapsed * 0.9 + o.phase) * 0.16;
        o.mesh.visible = gEase > 0.25;
      });
    }

    // Butterflies glide & flap
    butterflies.forEach((b) => {
      const visibleFactor = gEase;
      b.group.visible = visibleFactor > 0.12;
      if (!b.group.visible) return;

      const t = elapsed * b.speed + b.phase;
      const nx = b.centerX + Math.sin(t) * b.radiusX;
      const nz = b.centerZ + Math.sin(t * 2) * b.radiusZ * 0.55;
      const ny = b.centerY + Math.sin(t * 2.4) * 0.28;

      _nextPos.set(nx, ny, nz);
      b.group.lookAt(_nextPos);
      b.group.position.copy(_nextPos);
      b.group.scale.setScalar(visibleFactor);

      const flap = Math.sin(elapsed * b.flapSpeed + b.phase) * 0.95;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    });

    // Floating 3D petals (drifting faster & fuller during surprise)
    const activePetals = Math.floor(
      THREE.MathUtils.lerp(42, petalCount, Math.max(gEase * 0.72, surpriseIntensity)),
    );
    const windSpeed = 1 + surpriseIntensity * 1.45;
    for (let i = 0; i < petalCount; i++) {
      const p = floatingPetals[i];
      if (i >= activePetals) {
        _dummy.position.set(0, -40, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        floatingPetalsMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      p.x += (p.vx * breezeStrength + Math.sin(elapsed * 0.8 + p.phase) * 0.22) * dt * windSpeed;
      p.y += p.vy * dt * windSpeed;
      p.z += (p.vz * breezeStrength + Math.cos(elapsed * 0.7 + p.phase) * 0.18) * dt * windSpeed;

      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;

      if (p.y < 0.05) {
        p.y = 6.5 + Math.random() * 2.5;
        p.x = (Math.random() - 0.5) * (surpriseIntensity > 0.3 ? 10 : 14);
        p.z = (Math.random() - 0.5) * (surpriseIntensity > 0.3 ? 10 : 14);
      }

      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.rx, p.ry, p.rz);
      _dummy.scale.setScalar(p.scale * (1 + surpriseIntensity * 0.25));
      _dummy.updateMatrix();
      floatingPetalsMesh.setMatrixAt(i, _dummy.matrix);
    }
    floatingPetalsMesh.instanceMatrix.needsUpdate = true;

    // Gentle firefly drift
    const ffAttr = ffGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < fireflyCount; i++) {
      const b = ffBasePositions[i];
      const ph = ffPhase[i];
      const spread = i < 45 ? 1 + gEase * 1.4 : 1;
      ffAttr.setXYZ(
        i,
        b.x * spread + Math.sin(elapsed * 0.65 + ph) * 0.28,
        b.y + Math.sin(elapsed * 0.9 + ph * 1.3) * 0.24,
        b.z * spread + Math.cos(elapsed * 0.6 + ph) * 0.28,
      );
    }
    ffAttr.needsUpdate = true;

    // Burst particles physics
    const bPosAttr = bGeo.attributes.position as THREE.BufferAttribute;
    const bColAttr = bGeo.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < burstMax; i++) {
      const p = burstPool[i];
      if (!p.active) {
        bPosAttr.setXYZ(i, 0, -50, 0);
        continue;
      }
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        bPosAttr.setXYZ(i, 0, -50, 0);
        continue;
      }
      p.vy -= 0.72 * dt; // soft gravity float
      p.vx *= 0.985;
      p.vz *= 0.985;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const fade = 1 - p.life / p.maxLife;
      bPosAttr.setXYZ(i, p.x, p.y, p.z);
      bColAttr.setXYZ(i, p.color.r * fade, p.color.g * fade, p.color.b * fade);
    }
    bPosAttr.needsUpdate = true;
    bColAttr.needsUpdate = true;
  };

  return {
    root,
    triggerBurst,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}
