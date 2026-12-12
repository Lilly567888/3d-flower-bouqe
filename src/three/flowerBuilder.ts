import * as THREE from 'three';
import { ProceduralTextureSet } from './proceduralTextures';

export interface PetalSpec {
  width: number;
  length: number;
  cup: number;
  arch: number;
  curlTip: number;
  thickness?: number;
  baseColor: THREE.Color;
  tipColor: THREE.Color;
}

/**
 * Creates a genuine 3D thickened petal BufferGeometry (front face + back face + smooth margin)
 * so overlapping petals catch light along their edges and hold natural botanical volume.
 */
export function createPetalGeometry(spec: PetalSpec): THREE.BufferGeometry {
  const uSegs = 14;
  const vSegs = 18;
  const cols = uSegs + 1;
  const rows = vSegs + 1;
  const halfVerts = cols * rows;
  const thickness = spec.thickness ?? 0.015;

  const positions = new Float32Array(halfVerts * 2 * 3);
  const colors = new Float32Array(halfVerts * 2 * 3);
  const uvs = new Float32Array(halfVerts * 2 * 2);
  const indices: number[] = [];

  const tmpColor = new THREE.Color();

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs; // 0 at base, 1 at tip
    const widthProfile =
      Math.pow(Math.sin(Math.pow(v, 0.72) * Math.PI * 0.92), 0.78) *
        (0.24 + 0.84 * Math.sin(v * Math.PI * 0.65)) +
      0.06 * (1 - v);

    const y = v * spec.length;
    const archZ =
      Math.sin(v * Math.PI * 0.85) * spec.arch +
      (v > 0.72 ? Math.pow((v - 0.72) / 0.28, 2) * spec.curlTip : 0);

    // Rich botanical throat-to-tip gradient
    tmpColor.copy(spec.baseColor).lerp(spec.tipColor, Math.pow(v, 0.76));

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = (iu / uSegs) * 2 - 1; // -1..1
      const idxFront = iv * cols + iu;
      const idxBack = halfVerts + idxFront;

      const x = u * spec.width * 0.5 * widthProfile;
      const cupZ = -(1 - u * u) * spec.cup * Math.sin(v * Math.PI * 0.9);
      const ruffle =
        v > 0.62
          ? Math.sin(u * Math.PI * 2.5) * 0.012 * ((v - 0.62) / 0.38)
          : 0;
      const zCenter = archZ + cupZ + ruffle;

      // Natural petal thickness tapers smoothly to 0 at margins and tip
      const edgeTaper = Math.sqrt(Math.max(0, 1 - u * u * 0.94));
      const tipTaper = 1 - 0.65 * Math.pow(v, 1.4);
      const halfT = thickness * 0.5 * edgeTaper * tipTaper;

      // Front (concave upper) surface (-Z offset)
      positions[idxFront * 3] = x;
      positions[idxFront * 3 + 1] = y;
      positions[idxFront * 3 + 2] = zCenter - halfT;

      // Back (convex underside) surface (+Z offset)
      positions[idxBack * 3] = x;
      positions[idxBack * 3 + 1] = y;
      positions[idxBack * 3 + 2] = zCenter + halfT;

      // Slightly richer underside color for depth
      const backShade = 0.9;
      colors[idxFront * 3] = tmpColor.r;
      colors[idxFront * 3 + 1] = tmpColor.g;
      colors[idxFront * 3 + 2] = tmpColor.b;

      colors[idxBack * 3] = tmpColor.r * backShade;
      colors[idxBack * 3 + 1] = tmpColor.g * backShade;
      colors[idxBack * 3 + 2] = tmpColor.b * backShade;

      const uCoord = iu / uSegs;
      uvs[idxFront * 2] = uCoord;
      uvs[idxFront * 2 + 1] = v;
      uvs[idxBack * 2] = uCoord;
      uvs[idxBack * 2 + 1] = v;
    }
  }

  // Front & back surface triangles
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      // Front face (facing -Z)
      indices.push(a, d, b, a, c, d);

      // Back face (facing +Z)
      const ba = halfVerts + a;
      const bb = halfVerts + b;
      const bc = halfVerts + c;
      const bd = halfVerts + d;
      indices.push(ba, bb, bd, ba, bd, bc);
    }
  }

  // Stitch left & right petal margins for seamless 3D rim thickness
  for (let iv = 0; iv < vSegs; iv++) {
    const l0 = iv * cols;
    const l1 = (iv + 1) * cols;
    indices.push(l0, halfVerts + l0, halfVerts + l1, l0, halfVerts + l1, l1);

    const r0 = iv * cols + uSegs;
    const r1 = (iv + 1) * cols + uSegs;
    indices.push(r0, r1, halfVerts + r1, r0, halfVerts + r1, halfVerts + r0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createLeafGeometry(
  width = 0.44,
  length = 0.96,
): THREE.BufferGeometry {
  const uSegs = 12;
  const vSegs = 18;
  const cols = uSegs + 1;
  const rows = vSegs + 1;

  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    const envelope = Math.sin(Math.pow(v, 0.78) * Math.PI);
    const serration =
      v > 0.15 && v < 0.95 ? 1 + Math.sin(v * 34) * 0.035 : 1;

    // Leaf arches outward along +Z and gently droops at tip
    const z = v * length;
    const yArch = Math.sin(v * Math.PI * 0.85) * 0.14 - Math.pow(v, 2.2) * 0.22;

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = (iu / uSegs) * 2 - 1;
      const idx = iv * cols + iu;
      const x = u * width * 0.5 * envelope * serration;
      const midribY = Math.abs(u) * 0.055 * envelope;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = yArch + midribY;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = iu / uSegs;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, c, d, a, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createSepalGeometry(): THREE.BufferGeometry {
  return createLeafGeometry(0.18, 0.54);
}

interface PetalPivotData {
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  tier: number;
  closedAngle: number;
  openAngle: number;
  baseAzimuth: number;
  phaseOffset: number;
  openStart: number;
  openEnd: number;
}

interface LeafPivotData {
  anchor: THREE.Group;
  pivot: THREE.Group;
  stemT: number;
  appearAt: number;
  targetScale: number;
  basePitch: number;
  azimuth: number;
}

export interface HeroFlowerState {
  seedGlow: number;
  seedScale: number;
  seedY: number;
  sproutProgress: number;
  stemProgress: number;
  budProgress: number;
  bloomProgress: number;
  shiverEnergy: number;
  pointerTiltX: number;
  pointerTiltZ: number;
}

export interface HeroFlowerRig {
  root: THREE.Group;
  flowerHead: THREE.Group;
  clickProxy: THREE.Mesh;
  state: HeroFlowerState;
  update: (elapsed: number, breezeStrength: number) => void;
  getHeadWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  dispose: () => void;
}

export function createHeroFlowerRig(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
): HeroFlowerRig {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const state: HeroFlowerState = {
    seedGlow: 1,
    seedScale: 1,
    seedY: 0.92,
    sproutProgress: 0,
    stemProgress: 0,
    budProgress: 0,
    bloomProgress: 0,
    shiverEnergy: 0,
    pointerTiltX: 0,
    pointerTiltZ: 0,
  };

  // ─── 1. MAGICAL GLOWING SEED ─────────────────────────────────────────────
  const seedGroup = new THREE.Group();
  seedGroup.position.set(0, state.seedY, 0);
  root.add(seedGroup);

  const seedPoints = [
    new THREE.Vector2(0.0, -0.15),
    new THREE.Vector2(0.075, -0.09),
    new THREE.Vector2(0.105, -0.01),
    new THREE.Vector2(0.085, 0.08),
    new THREE.Vector2(0.032, 0.16),
    new THREE.Vector2(0.0, 0.2),
  ];
  const seedGeo = new THREE.LatheGeometry(seedPoints, 24);
  disposables.push(seedGeo);

  const seedMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FF9EBD'),
    emissive: new THREE.Color('#FF4F91'),
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.06,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
    iridescence: 0.55,
  });
  disposables.push(seedMat);

  const seedMesh = new THREE.Mesh(seedGeo, seedMat);
  seedMesh.castShadow = !isSoftwareGl;
  seedGroup.add(seedMesh);

  const ringGeo1 = new THREE.TorusGeometry(0.19, 0.0055, 8, 48);
  const ringGeo2 = new THREE.TorusGeometry(0.25, 0.004, 8, 48);
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#FFE4EC'),
    transparent: true,
    opacity: 0.72,
  });
  disposables.push(ringGeo1, ringGeo2, ringMat);

  const seedRing1 = new THREE.Mesh(ringGeo1, ringMat);
  seedRing1.rotation.x = Math.PI * 0.36;
  const seedRing2 = new THREE.Mesh(ringGeo2, ringMat);
  seedRing2.rotation.y = Math.PI * 0.3;
  seedRing2.rotation.x = -Math.PI * 0.25;
  seedGroup.add(seedRing1, seedRing2);

  const seedPointLight = new THREE.PointLight('#FF9EBD', 1.15, 4.2, 1.8);
  seedGroup.add(seedPointLight);

  // ─── 2. TENDER NEWBORN SPROUT ────────────────────────────────────────────
  const sproutGroup = new THREE.Group();
  sproutGroup.position.set(0, 0.02, 0);
  root.add(sproutGroup);

  const sproutLeafGeo = createLeafGeometry(0.13, 0.28);
  const leafMat = new THREE.MeshPhysicalMaterial({
    map: textures.leafTexture,
    color: new THREE.Color('#FFFFFF'),
    roughness: 0.48,
    metalness: 0.02,
    envMapIntensity: 0.25,
    clearcoat: 0.16,
    clearcoatRoughness: 0.42,
    side: THREE.DoubleSide,
  });
  disposables.push(sproutLeafGeo, leafMat);

  const sproutStemGeo = new THREE.CylinderGeometry(0.018, 0.026, 0.28, 12);
  sproutStemGeo.translate(0, 0.14, 0);
  const stemMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#23643D'),
    roughness: 0.56,
    metalness: 0.02,
    envMapIntensity: 0.22,
    clearcoat: 0.12,
    clearcoatRoughness: 0.45,
  });
  disposables.push(sproutStemGeo, stemMat);

  const sproutStem = new THREE.Mesh(sproutStemGeo, stemMat);
  sproutGroup.add(sproutStem);

  const cotyledonL = new THREE.Mesh(sproutLeafGeo, leafMat);
  cotyledonL.position.set(0, 0.24, 0);
  cotyledonL.rotation.y = Math.PI * 0.5;
  const cotyledonR = new THREE.Mesh(sproutLeafGeo, leafMat);
  cotyledonR.position.set(0, 0.24, 0);
  cotyledonR.rotation.y = -Math.PI * 0.5;
  sproutGroup.add(cotyledonL, cotyledonR);

  // ─── 3. DYNAMIC ORGANIC CURVED STEM ──────────────────────────────────────
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.07, 0.72, 0.04),
    new THREE.Vector3(0.08, 1.52, -0.05),
    new THREE.Vector3(0.01, 2.32, 0.03),
    new THREE.Vector3(0, 2.68, 0.02),
  ]);

  const stemRings = 44;
  const radialSegs = 12;
  const stemVertCount = (stemRings + 1) * (radialSegs + 1);
  const stemPos = new Float32Array(stemVertCount * 3);
  const stemNorm = new Float32Array(stemVertCount * 3);
  const stemUvs = new Float32Array(stemVertCount * 2);
  const stemIndices: number[] = [];

  for (let r = 0; r < stemRings; r++) {
    for (let s = 0; s <= radialSegs; s++) {
      if (s < radialSegs) {
        const a = r * (radialSegs + 1) + s;
        const b = a + 1;
        const c = a + (radialSegs + 1);
        const d = c + 1;
        stemIndices.push(a, c, b, b, c, d);
      }
    }
  }

  for (let r = 0; r <= stemRings; r++) {
    for (let s = 0; s <= radialSegs; s++) {
      const idx = r * (radialSegs + 1) + s;
      stemUvs[idx * 2] = s / radialSegs;
      stemUvs[idx * 2 + 1] = r / stemRings;
    }
  }

  const stemGeo = new THREE.BufferGeometry();
  stemGeo.setAttribute('position', new THREE.BufferAttribute(stemPos, 3));
  stemGeo.setAttribute('normal', new THREE.BufferAttribute(stemNorm, 3));
  stemGeo.setAttribute('uv', new THREE.BufferAttribute(stemUvs, 2));
  stemGeo.setIndex(stemIndices);
  disposables.push(stemGeo);

  const stemMesh = new THREE.Mesh(stemGeo, stemMat);
  stemMesh.castShadow = !isSoftwareGl;
  stemMesh.receiveShadow = true;
  root.add(stemMesh);

  const _pt = new THREE.Vector3();
  const _tan = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _binormal = new THREE.Vector3();
  const _normal = new THREE.Vector3();
  const _vNorm = new THREE.Vector3();
  const _headPos = new THREE.Vector3();
  const _headTan = new THREE.Vector3();
  const _quat = new THREE.Quaternion();

  function updateStemGeometry(
    progress: number,
    swayX: number,
    swayZ: number,
  ): void {
    const posAttr = stemGeo.attributes.position as THREE.BufferAttribute;
    const normAttr = stemGeo.attributes.normal as THREE.BufferAttribute;
    const maxT = Math.max(0.002, THREE.MathUtils.clamp(progress, 0, 1));

    for (let r = 0; r <= stemRings; r++) {
      const frac = r / stemRings;
      const t = frac * maxT;
      stemCurve.getPointAt(t, _pt);
      stemCurve.getTangentAt(t, _tan);

      const bend = frac * frac * maxT;
      _pt.x += swayX * bend;
      _pt.z += swayZ * bend;

      _binormal.crossVectors(_tan, _up);
      if (_binormal.lengthSq() < 0.0001) {
        _binormal.set(1, 0, 0);
      } else {
        _binormal.normalize();
      }
      _normal.crossVectors(_binormal, _tan).normalize();

      const baseRadius = 0.058 * (1 - 0.38 * t);
      const tipTaper =
        frac > 0.92 && maxT < 0.96
          ? 1 - ((frac - 0.92) / 0.08) * 0.65
          : 1;
      const radius = baseRadius * tipTaper * Math.min(1, progress * 3.5);

      for (let s = 0; s <= radialSegs; s++) {
        const theta = (s / radialSegs) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        _vNorm
          .set(0, 0, 0)
          .addScaledVector(_binormal, cosT)
          .addScaledVector(_normal, sinT)
          .normalize();

        const idx = r * (radialSegs + 1) + s;
        posAttr.setXYZ(
          idx,
          _pt.x + _vNorm.x * radius,
          _pt.y + _vNorm.y * radius,
          _pt.z + _vNorm.z * radius,
        );
        normAttr.setXYZ(idx, _vNorm.x, _vNorm.y, _vNorm.z);
      }
    }

    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
    stemGeo.computeBoundingSphere();
  }

  // ─── 4. BOTANICAL STEM LEAVES ────────────────────────────────────────────
  const stemLeafGeo = createLeafGeometry(0.48, 1.0);
  disposables.push(stemLeafGeo);

  const leafConfigs = [
    { stemT: 0.25, appearAt: 0.28, targetScale: 0.74, azimuth: 0.6, basePitch: 0.45 },
    { stemT: 0.42, appearAt: 0.45, targetScale: 0.98, azimuth: 2.75, basePitch: 0.4 },
    { stemT: 0.58, appearAt: 0.61, targetScale: 0.9, azimuth: 4.5, basePitch: 0.48 },
    { stemT: 0.73, appearAt: 0.75, targetScale: 0.7, azimuth: 1.45, basePitch: 0.52 },
  ];

  const leafPivots: LeafPivotData[] = leafConfigs.map((cfg) => {
    const anchor = new THREE.Group();
    const pivot = new THREE.Group();
    const mesh = new THREE.Mesh(stemLeafGeo, leafMat);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    pivot.add(mesh);
    anchor.add(pivot);
    root.add(anchor);
    return {
      anchor,
      pivot,
      stemT: cfg.stemT,
      appearAt: cfg.appearAt,
      targetScale: cfg.targetScale,
      basePitch: cfg.basePitch,
      azimuth: cfg.azimuth,
    };
  });

  // ─── 5. HERO FLOWER HEAD (THICK LAYERED ROSE-PINK PETALS + GOLDEN CENTER) ──
  const flowerHead = new THREE.Group();
  root.add(flowerHead);

  const calyxPoints = [
    new THREE.Vector2(0.036, -0.06),
    new THREE.Vector2(0.065, 0.0),
    new THREE.Vector2(0.14, 0.08),
    new THREE.Vector2(0.11, 0.14),
    new THREE.Vector2(0.0, 0.14),
  ];
  const calyxGeo = new THREE.LatheGeometry(calyxPoints, 20);
  disposables.push(calyxGeo);
  const calyxMesh = new THREE.Mesh(calyxGeo, stemMat);
  calyxMesh.castShadow = !isSoftwareGl;
  flowerHead.add(calyxMesh);

  const sepalGeo = createSepalGeometry();
  disposables.push(sepalGeo);
  const sepalPivots: THREE.Group[] = [];
  for (let i = 0; i < 5; i++) {
    const sPivot = new THREE.Group();
    sPivot.position.set(0, 0.08, 0);
    sPivot.rotation.y = (i / 5) * Math.PI * 2 + 0.25;
    const sMesh = new THREE.Mesh(sepalGeo, leafMat);
    sMesh.rotation.x = -Math.PI * 0.42;
    sPivot.add(sMesh);
    flowerHead.add(sPivot);
    sepalPivots.push(sPivot);
  }

  // Three rich tiers of thick sculpted petals (#E83E78 -> #FF4F91 -> #FF9EBD)
  const innerPetalGeo = createPetalGeometry({
    width: 0.48,
    length: 0.78,
    cup: 0.15,
    arch: 0.16,
    curlTip: 0.06,
    thickness: 0.016,
    baseColor: new THREE.Color('#D9326A'),
    tipColor: new THREE.Color('#FF4F91'),
  });
  const midPetalGeo = createPetalGeometry({
    width: 0.65,
    length: 0.98,
    cup: 0.17,
    arch: 0.22,
    curlTip: 0.11,
    thickness: 0.016,
    baseColor: new THREE.Color('#E83E78'),
    tipColor: new THREE.Color('#FF80B0'),
  });
  const outerPetalGeo = createPetalGeometry({
    width: 0.78,
    length: 1.12,
    cup: 0.15,
    arch: 0.28,
    curlTip: 0.15,
    thickness: 0.015,
    baseColor: new THREE.Color('#FF4F91'),
    tipColor: new THREE.Color('#FF9EBD'),
  });
  disposables.push(innerPetalGeo, midPetalGeo, outerPetalGeo);

  const petalMat = new THREE.MeshPhysicalMaterial({
    map: textures.petalTexture,
    bumpMap: textures.petalBumpTexture,
    bumpScale: 0.012,
    vertexColors: true,
    roughness: 0.52,
    metalness: 0.0,
    envMapIntensity: 0.22,
    sheen: 0.65,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color('#FFB8D4'),
    clearcoat: 0.06,
    clearcoatRoughness: 0.5,
    emissive: new THREE.Color('#D9326A'),
    emissiveIntensity: 0.02,
  });
  disposables.push(petalMat);

  const petals: PetalPivotData[] = [];
  const tierDefs = [
    {
      count: 6,
      geo: innerPetalGeo,
      radius: 0.06,
      yOffset: 0.12,
      closedAngle: -0.24,
      openAngle: 0.36,
      openStart: 0.38,
      openEnd: 0.98,
      azimuthOffset: 0,
    },
    {
      count: 8,
      geo: midPetalGeo,
      radius: 0.095,
      yOffset: 0.1,
      closedAngle: -0.18,
      openAngle: 0.76,
      openStart: 0.18,
      openEnd: 0.85,
      azimuthOffset: Math.PI / 8,
    },
    {
      count: 10,
      geo: outerPetalGeo,
      radius: 0.125,
      yOffset: 0.08,
      closedAngle: -0.12,
      openAngle: 1.16,
      openStart: 0.0,
      openEnd: 0.68,
      azimuthOffset: Math.PI / 10,
    },
  ];

  const dewGeo = new THREE.SphereGeometry(0.02, 12, 12);
  dewGeo.scale(1, 0.72, 1.15);
  const dewMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FFFFFF'),
    roughness: 0.05,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    ior: 1.48,
    transparent: true,
    opacity: 0.82,
  });
  disposables.push(dewGeo, dewMat);

  tierDefs.forEach((tier, tierIdx) => {
    for (let i = 0; i < tier.count; i++) {
      const azimuth =
        (i / tier.count) * Math.PI * 2 +
        tier.azimuthOffset +
        (Math.random() - 0.5) * 0.08;

      const pivot = new THREE.Group();
      pivot.position.set(
        Math.sin(azimuth) * tier.radius,
        tier.yOffset,
        Math.cos(azimuth) * tier.radius,
      );
      pivot.rotation.y = azimuth;

      const mesh = new THREE.Mesh(tier.geo, petalMat);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = true;
      pivot.add(mesh);

      if (tierIdx >= 1 && i % 3 === 0) {
        const dew = new THREE.Mesh(dewGeo, dewMat);
        dew.position.set(
          (i % 2 === 0 ? 1 : -1) * 0.09,
          0.54 + (i % 2) * 0.12,
          0.038,
        );
        mesh.add(dew);
      }

      flowerHead.add(pivot);

      const stagger = (i / tier.count) * 0.16;
      petals.push({
        pivot,
        mesh,
        tier: tierIdx,
        closedAngle: tier.closedAngle,
        openAngle: tier.openAngle + (Math.random() - 0.5) * 0.08,
        baseAzimuth: azimuth,
        phaseOffset: i * 0.85 + tierIdx * 1.4,
        openStart: Math.min(0.8, tier.openStart + stagger),
        openEnd: Math.min(1.0, tier.openEnd + stagger * 0.5),
      });
    }
  });

  // ─── 6. DETAILED GOLDEN FLOWER CENTER (#F6C453) ──────────────────────────
  const centerGroup = new THREE.Group();
  centerGroup.position.set(0, 0.15, 0);
  flowerHead.add(centerGroup);

  const domeGeo = new THREE.SphereGeometry(0.11, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.65);
  const domeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#F6C453'),
    emissive: new THREE.Color('#D99B26'),
    emissiveIntensity: 0.2,
    roughness: 0.4,
    envMapIntensity: 0.25,
    clearcoat: 0.25,
  });
  disposables.push(domeGeo, domeMat);
  const centerDome = new THREE.Mesh(domeGeo, domeMat);
  centerGroup.add(centerDome);

  const filamentGeo = new THREE.CylinderGeometry(0.0045, 0.007, 0.24, 6);
  filamentGeo.translate(0, 0.12, 0);
  const filamentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#FFE5A3'),
    roughness: 0.45,
  });
  const antherGeo = new THREE.SphereGeometry(0.017, 10, 10);
  antherGeo.scale(1.3, 0.85, 0.9);
  const antherMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#F6C453'),
    emissive: new THREE.Color('#E3A632'),
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  disposables.push(filamentGeo, filamentMat, antherGeo, antherMat);

  const stamenCount = 24;
  for (let i = 0; i < stamenCount; i++) {
    const ring = i < 10 ? 0.05 : 0.088;
    const angle = (i / (i < 10 ? 10 : 14)) * Math.PI * 2 + (i < 10 ? 0 : 0.22);
    const sGroup = new THREE.Group();
    sGroup.position.set(Math.sin(angle) * ring, 0.04, Math.cos(angle) * ring);
    sGroup.rotation.y = angle;
    sGroup.rotation.x = i < 10 ? 0.22 : 0.44;

    const fil = new THREE.Mesh(filamentGeo, filamentMat);
    const ant = new THREE.Mesh(antherGeo, antherMat);
    ant.position.y = 0.24;
    sGroup.add(fil, ant);
    centerGroup.add(sGroup);
  }

  // Subtle calibrated warm center light (never blows out petal colors)
  const heartLight = new THREE.PointLight('#FF9EBD', 0, 4.2, 1.8);
  heartLight.position.set(0, 0.38, 0);
  flowerHead.add(heartLight);

  const proxyGeo = new THREE.SphereGeometry(0.88, 12, 12);
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(proxyGeo, proxyMat);
  const clickProxy = new THREE.Mesh(proxyGeo, proxyMat);
  clickProxy.position.set(0, 0.42, 0);
  clickProxy.layers.set(1);
  clickProxy.userData.isHeroFlower = true;
  flowerHead.add(clickProxy);

  const update = (elapsed: number, breezeStrength: number): void => {
    const swayX =
      (Math.sin(elapsed * 1.15) * 0.065 +
        Math.sin(elapsed * 2.3) * 0.018) *
        breezeStrength +
      state.pointerTiltZ * 0.16;
    const swayZ =
      (Math.cos(elapsed * 0.95) * 0.055 +
        Math.cos(elapsed * 1.9) * 0.015) *
        breezeStrength +
      state.pointerTiltX * 0.14;

    seedGroup.visible = state.seedScale > 0.01;
    seedGroup.position.y =
      state.seedY + Math.sin(elapsed * 2.1) * 0.045 * state.seedGlow;
    seedGroup.scale.setScalar(Math.max(0.001, state.seedScale));
    seedGroup.rotation.y = elapsed * 0.65;
    seedRing1.rotation.z = elapsed * 0.9;
    seedRing2.rotation.z = -elapsed * 0.7;
    seedMat.emissiveIntensity =
      (0.45 + Math.sin(elapsed * 3.0) * 0.15) * state.seedGlow;
    seedPointLight.intensity = 1.1 * state.seedGlow;

    sproutGroup.visible = state.sproutProgress > 0.01 && state.stemProgress < 0.7;
    const spFade =
      state.stemProgress > 0.35
        ? 1 - THREE.MathUtils.clamp((state.stemProgress - 0.35) / 0.35, 0, 1)
        : 1;
    const spScale = THREE.MathUtils.smoothstep(state.sproutProgress, 0, 1) * spFade;
    sproutGroup.scale.setScalar(Math.max(0.001, spScale));
    const cotyOpen = THREE.MathUtils.smoothstep(state.sproutProgress, 0.2, 1);
    cotyledonL.rotation.x = -0.35 * cotyOpen;
    cotyledonR.rotation.x = -0.35 * cotyOpen;

    stemMesh.visible = state.stemProgress > 0.008;
    if (stemMesh.visible) {
      updateStemGeometry(state.stemProgress, swayX, swayZ);
    }

    const maxT = Math.max(0.002, THREE.MathUtils.clamp(state.stemProgress, 0, 1));
    leafPivots.forEach((leaf, idx) => {
      if (state.stemProgress < leaf.appearAt) {
        leaf.anchor.visible = false;
        return;
      }
      leaf.anchor.visible = true;
      const tPos = Math.min(leaf.stemT, maxT);
      stemCurve.getPointAt(tPos, _pt);
      const bend = (tPos / maxT) * (tPos / maxT) * maxT;
      _pt.x += swayX * bend;
      _pt.z += swayZ * bend;
      leaf.anchor.position.copy(_pt);
      leaf.anchor.rotation.y = leaf.azimuth;

      const unfold = THREE.MathUtils.smoothstep(
        state.stemProgress,
        leaf.appearAt,
        Math.min(1, leaf.appearAt + 0.24),
      );
      leaf.pivot.scale.setScalar(Math.max(0.001, leaf.targetScale * unfold));
      const flutter =
        Math.sin(elapsed * 1.8 + idx * 1.3) * 0.04 * breezeStrength +
        state.shiverEnergy * Math.sin(elapsed * 14 + idx) * 0.06;
      leaf.pivot.rotation.x =
        THREE.MathUtils.lerp(-Math.PI * 0.42, leaf.basePitch, unfold) + flutter;
    });

    flowerHead.visible = state.budProgress > 0.01;
    if (flowerHead.visible) {
      stemCurve.getPointAt(maxT, _headPos);
      stemCurve.getTangentAt(maxT, _headTan);
      _headPos.x += swayX * maxT;
      _headPos.z += swayZ * maxT;
      flowerHead.position.copy(_headPos);

      _quat.setFromUnitVectors(_up, _headTan.normalize());
      flowerHead.quaternion.copy(_quat);
      flowerHead.rotation.x += 0.34 + state.pointerTiltX * 0.22;
      flowerHead.rotation.z += -state.pointerTiltZ * 0.22;
      flowerHead.rotation.y += state.pointerTiltZ * 0.32;

      const headScale = THREE.MathUtils.smoothstep(state.budProgress, 0, 1) * 1.18;
      flowerHead.scale.setScalar(Math.max(0.001, headScale));

      const sepalOpen = THREE.MathUtils.smoothstep(state.bloomProgress, 0.0, 0.55);
      sepalPivots.forEach((sp, i) => {
        const sFlutter = Math.sin(elapsed * 1.7 + i) * 0.03 * breezeStrength;
        sp.children[0].rotation.x =
          THREE.MathUtils.lerp(-Math.PI * 0.4, 0.65, sepalOpen) + sFlutter;
      });

      petals.forEach((p) => {
        const localT = THREE.MathUtils.smoothstep(
          state.bloomProgress,
          p.openStart,
          p.openEnd,
        );
        const eased = localT < 1 ? 1 - Math.pow(1 - localT, 2.4) : 1;
        const breathe =
          Math.sin(elapsed * 1.45 + p.phaseOffset) *
          0.032 *
          breezeStrength *
          (0.3 + 0.7 * eased);
        const shiver =
          state.shiverEnergy *
          Math.sin(elapsed * 18 + p.phaseOffset * 2) *
          0.075;

        const pitch =
          THREE.MathUtils.lerp(p.closedAngle, p.openAngle, eased) +
          breathe +
          shiver;
        p.mesh.rotation.x = pitch;
      });

      const bloomGlow = THREE.MathUtils.smoothstep(state.bloomProgress, 0.35, 1.0);
      heartLight.intensity = 0.55 * bloomGlow + state.shiverEnergy * 0.85;
      petalMat.emissiveIntensity = 0.02 + state.shiverEnergy * 0.08;
      centerGroup.scale.setScalar(0.45 + 0.55 * bloomGlow);
    }

    if (state.shiverEnergy > 0.001) {
      state.shiverEnergy *= 0.94;
    } else {
      state.shiverEnergy = 0;
    }
  };

  updateStemGeometry(0.01, 0, 0);

  return {
    root,
    flowerHead,
    clickProxy,
    state,
    update,
    getHeadWorldPosition: (out: THREE.Vector3) => {
      flowerHead.getWorldPosition(out);
      return out;
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

// ─── LUXURY PROFESSIONALLY ARRANGED 3D BOUQUET BUILDER ──────────────────────

interface BouquetAnimatedPetal {
  mesh: THREE.Mesh;
  closedAngle: number;
  openAngle: number;
  openStart: number;
  openEnd: number;
  phase: number;
}

interface BouquetFlowerInstance {
  group: THREE.Group;
  baseRotX: number;
  baseRotZ: number;
  phase: number;
  petals: BouquetAnimatedPetal[];
}

interface BouquetLeafInstance {
  pivot: THREE.Group;
  basePitch: number;
  phase: number;
}

interface BouquetFloatingPetal {
  mesh: THREE.Mesh;
  radius: number;
  baseY: number;
  speed: number;
  phase: number;
}

export interface BouquetRig {
  root: THREE.Group;
  update: (
    elapsed: number,
    breezeStrength: number,
    revealProgress: number,
    bloomProgress?: number,
  ) => void;
  dispose: () => void;
}

export function createBouquetRig(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
): BouquetRig {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const bouquetBody = new THREE.Group();
  root.add(bouquetBody);

  // ─── 1. SOFT PINK GLOW BEHIND BOUQUET ────────────────────────────────────
  const glowPlaneGeo = new THREE.PlaneGeometry(4.6, 4.6);
  const glowPlaneMat = new THREE.MeshBasicMaterial({
    map: textures.pinkGlowTexture,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  disposables.push(glowPlaneGeo, glowPlaneMat);
  const backGlow = new THREE.Mesh(glowPlaneGeo, glowPlaneMat);
  backGlow.position.set(0, 2.2, -1.1);
  bouquetBody.add(backGlow);

  // ─── 2. ELEGANT PASTEL PINK WRAPPING PAPER + INNER BLUSH COLLAR ──────────
  const outerWrapPoints = [
    new THREE.Vector2(0.16, 0.14),
    new THREE.Vector2(0.24, 0.72),
    new THREE.Vector2(0.56, 1.48),
    new THREE.Vector2(0.96, 1.98),
    new THREE.Vector2(1.12, 2.16),
  ];
  const outerWrapGeo = new THREE.LatheGeometry(outerWrapPoints, 36);
  const owPos = outerWrapGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < owPos.count; i++) {
    const x = owPos.getX(i);
    const y = owPos.getY(i);
    const z = owPos.getZ(i);
    if (y > 1.35) {
      const ang = Math.atan2(z, x);
      const t = (y - 1.35) / 0.81;
      const pleat = Math.sin(ang * 8) * 0.075 * t;
      const flare = Math.cos(ang * 4) * 0.04 * t;
      owPos.setY(i, y + pleat);
      owPos.setX(i, x * (1 + flare));
      owPos.setZ(i, z * (1 + flare));
    }
  }
  outerWrapGeo.computeVertexNormals();

  // Inner ruffled soft pink tissue collar peeking slightly above outer paper
  const innerWrapPoints = [
    new THREE.Vector2(0.22, 0.85),
    new THREE.Vector2(0.5, 1.5),
    new THREE.Vector2(0.86, 2.02),
    new THREE.Vector2(1.02, 2.24),
  ];
  const innerWrapGeo = new THREE.LatheGeometry(innerWrapPoints, 36);
  const iwPos = innerWrapGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < iwPos.count; i++) {
    const x = iwPos.getX(i);
    const y = iwPos.getY(i);
    const z = iwPos.getZ(i);
    if (y > 1.45) {
      const ang = Math.atan2(z, x);
      const t = (y - 1.45) / 0.79;
      iwPos.setY(i, y + Math.cos(ang * 9 + 0.4) * 0.055 * t);
    }
  }
  innerWrapGeo.computeVertexNormals();

  const outerWrapMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#F5A2C1'), // Elegant pastel pink craft paper
    roughness: 0.62,
    metalness: 0.0,
    envMapIntensity: 0.22,
    sheen: 0.55,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color('#FFD0E2'),
    side: THREE.DoubleSide,
  });
  const innerWrapMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FFC6DA'), // Soft baby pink inner tissue
    roughness: 0.58,
    metalness: 0.0,
    envMapIntensity: 0.2,
    sheen: 0.5,
    sheenColor: new THREE.Color('#FFE4EE'),
    side: THREE.DoubleSide,
  });
  disposables.push(outerWrapGeo, innerWrapGeo, outerWrapMat, innerWrapMat);

  const outerWrapMesh = new THREE.Mesh(outerWrapGeo, outerWrapMat);
  outerWrapMesh.castShadow = !isSoftwareGl;
  outerWrapMesh.receiveShadow = true;
  const innerWrapMesh = new THREE.Mesh(innerWrapGeo, innerWrapMat);
  innerWrapMesh.receiveShadow = true;
  bouquetBody.add(outerWrapMesh, innerWrapMesh);

  // ─── 3. SATIN PINK RIBBON & BOW (#FF4F91 / #E83E78) ─────────────────────
  const ribbonMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FF4F91'),
    roughness: 0.24,
    metalness: 0.08,
    envMapIntensity: 0.45,
    clearcoat: 0.65,
    clearcoatRoughness: 0.2,
    sheen: 0.85,
    sheenColor: new THREE.Color('#FF9EBD'),
  });
  const collarGeo = new THREE.TorusGeometry(0.32, 0.058, 16, 40);
  collarGeo.rotateX(Math.PI / 2);
  disposables.push(ribbonMat, collarGeo);
  const collar = new THREE.Mesh(collarGeo, ribbonMat);
  collar.position.set(0, 0.96, 0);
  collar.castShadow = !isSoftwareGl;
  bouquetBody.add(collar);

  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, 0.96, 0.34);
  bouquetBody.add(bowGroup);

  const loopGeo = new THREE.TorusGeometry(0.15, 0.04, 14, 28);
  loopGeo.scale(1.4, 0.85, 0.52);
  const knotGeo = new THREE.SphereGeometry(0.072, 16, 16);
  const tailCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.04, -0.02, 0),
    new THREE.Vector3(-0.18, -0.32, 0.09),
    new THREE.Vector3(-0.24, -0.66, 0.04),
  ]);
  const tailCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.04, -0.02, 0),
    new THREE.Vector3(0.2, -0.36, 0.1),
    new THREE.Vector3(0.26, -0.7, 0.02),
  ]);
  const tailGeoL = new THREE.TubeGeometry(tailCurveL, 20, 0.028, 8, false);
  const tailGeoR = new THREE.TubeGeometry(tailCurveR, 20, 0.028, 8, false);
  disposables.push(loopGeo, knotGeo, tailGeoL, tailGeoR);

  const bowL = new THREE.Mesh(loopGeo, ribbonMat);
  bowL.position.set(-0.16, 0.04, 0);
  bowL.rotation.z = 0.28;
  bowL.rotation.y = -0.25;

  const bowR = new THREE.Mesh(loopGeo, ribbonMat);
  bowR.position.set(0.16, 0.04, 0);
  bowR.rotation.z = -0.28;
  bowR.rotation.y = 0.25;

  const bowKnot = new THREE.Mesh(knotGeo, ribbonMat);
  const tailL = new THREE.Mesh(tailGeoL, ribbonMat);
  const tailR = new THREE.Mesh(tailGeoR, ribbonMat);
  bowGroup.add(bowL, bowR, bowKnot, tailL, tailR);

  // ─── 4. NATURAL GREEN STEMS & BOTANICAL LEAVES (#398B58 / #23643D) ────────
  const stemMatMain = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#398B58'),
    roughness: 0.56,
    envMapIntensity: 0.2,
  });
  const stemMatDark = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#23643D'),
    roughness: 0.58,
    envMapIntensity: 0.2,
  });
  const leafMatBright = new THREE.MeshPhysicalMaterial({
    map: textures.leafTexture,
    color: new THREE.Color('#FFFFFF'),
    roughness: 0.46,
    envMapIntensity: 0.24,
    clearcoat: 0.14,
    clearcoatRoughness: 0.45,
    side: THREE.DoubleSide,
  });
  const leafMatDark = new THREE.MeshPhysicalMaterial({
    map: textures.leafTexture,
    color: new THREE.Color('#8AB898'),
    roughness: 0.5,
    envMapIntensity: 0.22,
    clearcoat: 0.12,
    clearcoatRoughness: 0.45,
    side: THREE.DoubleSide,
  });

  // Natural slightly curved stems visible inside bouquet and extending neatly out bottom
  const bStemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -1.55, 0),
    new THREE.Vector3(0.02, -0.8, 0.015),
    new THREE.Vector3(-0.015, -0.32, -0.01),
    new THREE.Vector3(0, 0, 0),
  ]);
  const bStemGeo = new THREE.TubeGeometry(bStemCurve, 12, 0.028, 8, false);
  const bottomStemGeo = new THREE.CylinderGeometry(0.026, 0.022, 0.44, 8);
  const bLeafGeo = createLeafGeometry(0.38, 0.84);
  const bSepalGeo = createLeafGeometry(0.12, 0.34);

  disposables.push(
    stemMatMain,
    stemMatDark,
    leafMatBright,
    leafMatDark,
    bStemGeo,
    bottomStemGeo,
    bLeafGeo,
    bSepalGeo,
  );

  // Stems peeking below the pastel pink wrapping paper
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const rad = 0.03 + (i % 3) * 0.025;
    const st = new THREE.Mesh(
      bottomStemGeo,
      i % 2 === 0 ? stemMatMain : stemMatDark,
    );
    st.position.set(Math.cos(ang) * rad, -0.02, Math.sin(ang) * rad);
    st.rotation.z = (Math.random() - 0.5) * 0.16;
    st.rotation.x = (Math.random() - 0.5) * 0.16;
    bouquetBody.add(st);
  }

  // ─── 5. SHARED FLOWER CENTER & DISTINCT PETAL GEOMETRIES ─────────────────
  const goldCenterGeo = new THREE.SphereGeometry(0.095, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.72);
  const goldCenterMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#F6C453'),
    emissive: new THREE.Color('#D4931E'),
    emissiveIntensity: 0.18,
    roughness: 0.42,
    envMapIntensity: 0.24,
    clearcoat: 0.15,
  });
  const stamenDotGeo = new THREE.SphereGeometry(0.018, 8, 8);
  const stamenDotMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#F6C453'),
    emissive: new THREE.Color('#D99B26'),
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });

  // Rose petals (3 rich layered pink tiers: #E83E78 -> #FF4F91 -> #FF9EBD)
  const roseInnerGeo = createPetalGeometry({
    width: 0.34,
    length: 0.48,
    cup: 0.14,
    arch: 0.1,
    curlTip: 0.04,
    thickness: 0.016,
    baseColor: new THREE.Color('#C92862'),
    tipColor: new THREE.Color('#E83E78'),
  });
  const roseMidGeo = createPetalGeometry({
    width: 0.44,
    length: 0.6,
    cup: 0.15,
    arch: 0.15,
    curlTip: 0.09,
    thickness: 0.016,
    baseColor: new THREE.Color('#E83E78'),
    tipColor: new THREE.Color('#FF4F91'),
  });
  const roseOuterGeo = createPetalGeometry({
    width: 0.52,
    length: 0.68,
    cup: 0.13,
    arch: 0.2,
    curlTip: 0.13,
    thickness: 0.015,
    baseColor: new THREE.Color('#FF4F91'),
    tipColor: new THREE.Color('#FF9EBD'),
  });

  // Lavender flower petals (#9870D5 -> #B99AEF)
  const lavInnerGeo = createPetalGeometry({
    width: 0.32,
    length: 0.48,
    cup: 0.12,
    arch: 0.12,
    curlTip: 0.05,
    thickness: 0.014,
    baseColor: new THREE.Color('#8054C7'),
    tipColor: new THREE.Color('#9870D5'),
  });
  const lavOuterGeo = createPetalGeometry({
    width: 0.42,
    length: 0.6,
    cup: 0.12,
    arch: 0.17,
    curlTip: 0.09,
    thickness: 0.014,
    baseColor: new THREE.Color('#9870D5'),
    tipColor: new THREE.Color('#B99AEF'),
  });

  // Small white flower petals (crisp ivory-white with subtle warm shadow throat)
  const whitePetalGeo = createPetalGeometry({
    width: 0.22,
    length: 0.44,
    cup: 0.07,
    arch: 0.12,
    curlTip: 0.04,
    thickness: 0.012,
    baseColor: new THREE.Color('#E4DCE2'),
    tipColor: new THREE.Color('#FFFFFF'),
  });

  // Baby pink filler flower petals (#FF9EBD)
  const fillerPetalGeo = createPetalGeometry({
    width: 0.15,
    length: 0.26,
    cup: 0.05,
    arch: 0.08,
    curlTip: 0.02,
    thickness: 0.01,
    baseColor: new THREE.Color('#FF6CA3'),
    tipColor: new THREE.Color('#FF9EBD'),
  });

  const sharedPetalMat = new THREE.MeshPhysicalMaterial({
    map: textures.petalTexture,
    bumpMap: textures.petalBumpTexture,
    bumpScale: 0.012,
    vertexColors: true,
    roughness: 0.5,
    metalness: 0.0,
    envMapIntensity: 0.2,
    sheen: 0.62,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color('#FFD2E5'),
    clearcoat: 0.05,
    clearcoatRoughness: 0.5,
  });

  const whitePetalMat = new THREE.MeshPhysicalMaterial({
    map: textures.petalTexture,
    bumpMap: textures.petalBumpTexture,
    bumpScale: 0.01,
    vertexColors: true,
    roughness: 0.56,
    metalness: 0.0,
    envMapIntensity: 0.18,
    sheen: 0.35,
    sheenColor: new THREE.Color('#FFF9F5'),
  });

  disposables.push(
    goldCenterGeo,
    goldCenterMat,
    stamenDotGeo,
    stamenDotMat,
    roseInnerGeo,
    roseMidGeo,
    roseOuterGeo,
    lavInnerGeo,
    lavOuterGeo,
    whitePetalGeo,
    fillerPetalGeo,
    sharedPetalMat,
    whitePetalMat,
  );

  const animatedFlowers: BouquetFlowerInstance[] = [];

  // Helper to build a lush 22-petal 3-tier Pink Rose
  const buildPinkRose = (
    pos: [number, number, number],
    rot: [number, number, number],
    scale: number,
    phase: number,
  ) => {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    g.rotation.set(rot[0], rot[1], rot[2]);
    g.scale.setScalar(scale);

    const stem = new THREE.Mesh(bStemGeo, stemMatDark);
    g.add(stem);

    // Calyx base + 5 sepals
    const center = new THREE.Mesh(goldCenterGeo, goldCenterMat);
    center.scale.setScalar(0.65);
    center.position.y = 0.06;
    g.add(center);

    for (let s = 0; s < 5; s++) {
      const sp = new THREE.Group();
      sp.rotation.y = (s / 5) * Math.PI * 2;
      const sm = new THREE.Mesh(bSepalGeo, leafMatDark);
      sm.rotation.x = 0.45;
      sp.add(sm);
      g.add(sp);
    }

    const petals: BouquetAnimatedPetal[] = [];
    const roseTiers = [
      { count: 6, geo: roseInnerGeo, r: 0.04, y: 0.06, closed: -0.35, open: 0.28, start: 0.32, end: 0.96 },
      { count: 7, geo: roseMidGeo, r: 0.072, y: 0.04, closed: -0.26, open: 0.68, start: 0.15, end: 0.82 },
      { count: 9, geo: roseOuterGeo, r: 0.1, y: 0.02, closed: -0.18, open: 1.08, start: 0.0, end: 0.68 },
    ];

    roseTiers.forEach((tier, tIdx) => {
      for (let i = 0; i < tier.count; i++) {
        const az = (i / tier.count) * Math.PI * 2 + tIdx * 0.45 + phase;
        const piv = new THREE.Group();
        piv.position.set(Math.sin(az) * tier.r, tier.y, Math.cos(az) * tier.r);
        piv.rotation.y = az;
        const pMesh = new THREE.Mesh(tier.geo, sharedPetalMat);
        pMesh.castShadow = !isSoftwareGl;
        pMesh.receiveShadow = true;
        piv.add(pMesh);
        g.add(piv);

        petals.push({
          mesh: pMesh,
          closedAngle: tier.closed,
          openAngle: tier.open + (Math.random() - 0.5) * 0.07,
          openStart: tier.start + (i / tier.count) * 0.12,
          openEnd: Math.min(1, tier.end + (i / tier.count) * 0.08),
          phase: phase + i * 0.7 + tIdx,
        });
      }
    });

    bouquetBody.add(g);
    animatedFlowers.push({
      group: g,
      baseRotX: rot[0],
      baseRotZ: rot[2],
      phase,
      petals,
    });
  };

  // Helper to build a Soft Lavender Flower (#B99AEF / #9870D5 + #F6C453 center)
  const buildLavenderFlower = (
    pos: [number, number, number],
    rot: [number, number, number],
    scale: number,
    phase: number,
  ) => {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    g.rotation.set(rot[0], rot[1], rot[2]);
    g.scale.setScalar(scale);

    const stem = new THREE.Mesh(bStemGeo, stemMatMain);
    g.add(stem);

    const center = new THREE.Mesh(goldCenterGeo, goldCenterMat);
    center.scale.setScalar(0.85);
    center.position.y = 0.08;
    g.add(center);

    for (let d = 0; d < 10; d++) {
      const a = (d / 10) * Math.PI * 2;
      const dot = new THREE.Mesh(stamenDotGeo, stamenDotMat);
      dot.position.set(Math.cos(a) * 0.085, 0.14, Math.sin(a) * 0.085);
      g.add(dot);
    }

    const petals: BouquetAnimatedPetal[] = [];
    const lavTiers = [
      { count: 7, geo: lavInnerGeo, r: 0.055, y: 0.05, closed: -0.28, open: 0.46, start: 0.25, end: 0.9 },
      { count: 9, geo: lavOuterGeo, r: 0.085, y: 0.03, closed: -0.18, open: 0.94, start: 0.05, end: 0.75 },
    ];

    lavTiers.forEach((tier, tIdx) => {
      for (let i = 0; i < tier.count; i++) {
        const az = (i / tier.count) * Math.PI * 2 + tIdx * 0.38 + phase;
        const piv = new THREE.Group();
        piv.position.set(Math.sin(az) * tier.r, tier.y, Math.cos(az) * tier.r);
        piv.rotation.y = az;
        const pMesh = new THREE.Mesh(tier.geo, sharedPetalMat);
        pMesh.castShadow = !isSoftwareGl;
        pMesh.receiveShadow = true;
        piv.add(pMesh);
        g.add(piv);

        petals.push({
          mesh: pMesh,
          closedAngle: tier.closed,
          openAngle: tier.open + (Math.random() - 0.5) * 0.06,
          openStart: tier.start + (i / tier.count) * 0.1,
          openEnd: Math.min(1, tier.end + (i / tier.count) * 0.08),
          phase: phase + i * 0.65,
        });
      }
    });

    bouquetBody.add(g);
    animatedFlowers.push({
      group: g,
      baseRotX: rot[0],
      baseRotZ: rot[2],
      phase,
      petals,
    });
  };

  // Helper to build a Small White Flower with Golden Center (#FFFFFF + #F6C453)
  const buildWhiteGoldFlower = (
    pos: [number, number, number],
    rot: [number, number, number],
    scale: number,
    phase: number,
  ) => {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    g.rotation.set(rot[0], rot[1], rot[2]);
    g.scale.setScalar(scale);

    const stem = new THREE.Mesh(bStemGeo, stemMatMain);
    g.add(stem);

    // Prominent raised golden button center (#F6C453)
    const center = new THREE.Mesh(goldCenterGeo, goldCenterMat);
    center.scale.set(1.15, 0.95, 1.15);
    center.position.y = 0.08;
    g.add(center);

    const petals: BouquetAnimatedPetal[] = [];
    const count = 12;
    for (let i = 0; i < count; i++) {
      const az = (i / count) * Math.PI * 2 + phase;
      const piv = new THREE.Group();
      piv.position.set(Math.sin(az) * 0.08, 0.04, Math.cos(az) * 0.08);
      piv.rotation.y = az;
      const pMesh = new THREE.Mesh(whitePetalGeo, whitePetalMat);
      pMesh.castShadow = !isSoftwareGl;
      pMesh.receiveShadow = true;
      piv.add(pMesh);
      g.add(piv);

      petals.push({
        mesh: pMesh,
        closedAngle: -0.15,
        openAngle: 1.18 + (i % 2) * 0.08,
        openStart: (i / count) * 0.15,
        openEnd: 0.72 + (i / count) * 0.15,
        phase: phase + i * 0.5,
      });
    }

    bouquetBody.add(g);
    animatedFlowers.push({
      group: g,
      baseRotX: rot[0],
      baseRotZ: rot[2],
      phase,
      petals,
    });
  };

  // Helper to build Delicate Baby Pink Filler Flowers (#FF9EBD + golden dot)
  const buildBabyPinkFiller = (
    pos: [number, number, number],
    rot: [number, number, number],
    scale: number,
    phase: number,
  ) => {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    g.rotation.set(rot[0], rot[1], rot[2]);
    g.scale.setScalar(scale);

    const center = new THREE.Mesh(stamenDotGeo, stamenDotMat);
    center.scale.setScalar(1.35);
    center.position.y = 0.03;
    g.add(center);

    const petals: BouquetAnimatedPetal[] = [];
    for (let i = 0; i < 5; i++) {
      const az = (i / 5) * Math.PI * 2 + phase;
      const piv = new THREE.Group();
      piv.position.set(Math.sin(az) * 0.025, 0.01, Math.cos(az) * 0.025);
      piv.rotation.y = az;
      const pMesh = new THREE.Mesh(fillerPetalGeo, sharedPetalMat);
      piv.add(pMesh);
      g.add(piv);

      petals.push({
        mesh: pMesh,
        closedAngle: 0.1,
        openAngle: 1.05,
        openStart: 0.18,
        openEnd: 0.88,
        phase: phase + i,
      });
    }

    bouquetBody.add(g);
    animatedFlowers.push({
      group: g,
      baseRotX: rot[0],
      baseRotZ: rot[2],
      phase,
      petals,
    });
  };

  // ── ASSEMBLE THE EXACT CURATED BOUQUET COMPOSITION ───────────────────────
  // 3 Beautiful Pink Roses (#FF4F91 / #FF9EBD / #E83E78) at staggered heights
  buildPinkRose([0.0, 2.74, 0.06], [0.18, 0.15, -0.04], 0.96, 0.2);
  buildPinkRose([-0.46, 2.46, 0.34], [0.46, -0.3, 0.34], 0.84, 1.4);
  buildPinkRose([0.46, 2.48, 0.28], [0.42, 0.32, -0.36], 0.86, 2.6);

  // 2 Soft Lavender Flowers (#B99AEF / #9870D5)
  buildLavenderFlower([-0.6, 2.26, -0.22], [-0.26, 0.4, 0.48], 0.84, 0.9);
  buildLavenderFlower([0.56, 2.24, -0.28], [-0.28, -0.35, -0.46], 0.82, 2.1);

  // 3 Small White Flowers with Golden Centers (#FFFFFF + #F6C453)
  buildWhiteGoldFlower([0.02, 2.22, 0.56], [0.68, 0.0, 0.02], 0.72, 0.5);
  buildWhiteGoldFlower([-0.24, 2.58, -0.44], [-0.48, 0.2, 0.22], 0.66, 1.7);
  buildWhiteGoldFlower([0.28, 2.56, -0.42], [-0.46, -0.25, -0.22], 0.68, 3.0);

  // Delicate Baby Pink Filler Flowers tucked around the arrangement
  const fillerSpots: Array<{ pos: [number, number, number]; rot: [number, number, number]; s: number }> = [
    { pos: [-0.28, 2.38, 0.54], rot: [0.58, 0.2, 0.24], s: 0.85 },
    { pos: [0.3, 2.34, 0.54], rot: [0.56, -0.2, -0.25], s: 0.82 },
    { pos: [-0.68, 2.16, 0.1], rot: [0.22, 0.5, 0.62], s: 0.78 },
    { pos: [0.68, 2.18, 0.08], rot: [0.24, -0.5, -0.6], s: 0.8 },
    { pos: [-0.26, 2.74, -0.1], rot: [-0.15, 0.2, 0.22], s: 0.76 },
    { pos: [0.28, 2.72, -0.12], rot: [-0.14, -0.2, -0.2], s: 0.78 },
    { pos: [0.0, 2.48, -0.58], rot: [-0.62, 0.0, 0.0], s: 0.82 },
    { pos: [-0.44, 2.2, -0.52], rot: [-0.52, 0.3, 0.35], s: 0.74 },
    { pos: [0.46, 2.2, -0.5], rot: [-0.52, -0.3, -0.35], s: 0.75 },
    { pos: [0.02, 2.04, 0.72], rot: [0.85, 0.0, 0.0], s: 0.72 },
  ];
  fillerSpots.forEach((f, idx) => {
    buildBabyPinkFiller(f.pos, f.rot, f.s, idx * 0.8);
  });

  // ─── 6. 14 BEAUTIFUL GREEN LEAVES (#398B58 / #23643D) ────────────────────
  const bouquetLeaves: BouquetLeafInstance[] = [];
  for (let i = 0; i < 14; i++) {
    const az = (i / 14) * Math.PI * 2 + (i % 2) * 0.14;
    const isInner = i % 3 === 0;
    const radius = isInner ? 0.52 : 0.72;
    const height = isInner ? 2.18 : 2.02;

    const leafPivot = new THREE.Group();
    leafPivot.position.set(Math.sin(az) * radius, height, Math.cos(az) * radius);
    leafPivot.rotation.y = az;

    const lMesh = new THREE.Mesh(
      bLeafGeo,
      i % 2 === 0 ? leafMatBright : leafMatDark,
    );
    const basePitch = isInner ? 0.36 : 0.58;
    lMesh.rotation.x = basePitch;
    lMesh.scale.setScalar(isInner ? 0.88 : 1.05);
    lMesh.castShadow = !isSoftwareGl;
    lMesh.receiveShadow = true;
    leafPivot.add(lMesh);
    bouquetBody.add(leafPivot);

    bouquetLeaves.push({
      pivot: leafPivot,
      basePitch,
      phase: i * 0.75,
    });
  }

  // ─── 7. SUBTLE FLOATING PETALS ORBITING THE BOUQUET ──────────────────────
  const orbitPetalGeo = createPetalGeometry({
    width: 0.12,
    length: 0.18,
    cup: 0.04,
    arch: 0.05,
    curlTip: 0.02,
    thickness: 0.008,
    baseColor: new THREE.Color('#FF4F91'),
    tipColor: new THREE.Color('#FF9EBD'),
  });
  const lavOrbitPetalGeo = createPetalGeometry({
    width: 0.11,
    length: 0.17,
    cup: 0.04,
    arch: 0.05,
    curlTip: 0.02,
    thickness: 0.008,
    baseColor: new THREE.Color('#9870D5'),
    tipColor: new THREE.Color('#B99AEF'),
  });
  disposables.push(orbitPetalGeo, lavOrbitPetalGeo);

  const floatingPetals: BouquetFloatingPetal[] = [];
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(
      i % 4 === 0 ? lavOrbitPetalGeo : orbitPetalGeo,
      sharedPetalMat,
    );
    const radius = 0.95 + (i % 4) * 0.28;
    const baseY = 1.65 + (i % 5) * 0.32;
    bouquetBody.add(m);
    floatingPetals.push({
      mesh: m,
      radius,
      baseY,
      speed: 0.32 + (i % 3) * 0.12,
      phase: (i / 18) * Math.PI * 2,
    });
  }

  // Subtle calibrated warm rose accent light (never blows out petal saturation)
  const bouquetLight = new THREE.PointLight('#FF9EBD', 0, 5.5, 1.8);
  bouquetLight.position.set(0, 2.85, 0.75);
  bouquetBody.add(bouquetLight);

  const update = (
    elapsed: number,
    breezeStrength: number,
    revealProgress: number,
    bloomProgress = 1,
  ): void => {
    const visible = revealProgress > 0.01;
    root.visible = visible;
    if (!visible) return;

    const eased = 1 - Math.pow(1 - THREE.MathUtils.clamp(revealProgress, 0, 1), 3);
    bouquetBody.scale.setScalar(Math.max(0.001, eased));
    bouquetBody.position.y =
      (1 - eased) * -0.85 + Math.sin(elapsed * 1.35) * 0.032;
    bouquetBody.rotation.y = Math.sin(elapsed * 0.42) * 0.12;
    bouquetBody.rotation.z = Math.sin(elapsed * 1.05) * 0.024 * breezeStrength;

    // Gentle glow breathing behind bouquet
    glowPlaneMat.opacity = (0.65 + Math.sin(elapsed * 1.6) * 0.12) * eased;

    // Ribbon bow & tails flutter gently
    bowGroup.rotation.z = Math.sin(elapsed * 2.0) * 0.045 * breezeStrength;
    tailL.rotation.x = Math.sin(elapsed * 2.3) * 0.08 * breezeStrength;
    tailR.rotation.x = Math.cos(elapsed * 2.1) * 0.08 * breezeStrength;

    // Individual flowers open gradually & sway naturally
    const bProg = THREE.MathUtils.clamp(bloomProgress, 0, 1);
    animatedFlowers.forEach((fl) => {
      fl.group.rotation.x =
        fl.baseRotX + Math.sin(elapsed * 1.4 + fl.phase) * 0.022 * breezeStrength;
      fl.group.rotation.z =
        fl.baseRotZ + Math.cos(elapsed * 1.2 + fl.phase) * 0.022 * breezeStrength;

      fl.petals.forEach((p) => {
        const localT = THREE.MathUtils.smoothstep(bProg, p.openStart, p.openEnd);
        const pEased = localT < 1 ? 1 - Math.pow(1 - localT, 2.3) : 1;
        const breathe =
          Math.sin(elapsed * 1.55 + p.phase) * 0.025 * breezeStrength * pEased;
        p.mesh.rotation.x =
          THREE.MathUtils.lerp(p.closedAngle, p.openAngle, pEased) + breathe;
      });
    });

    // Subtle green leaf movement
    bouquetLeaves.forEach((lf) => {
      lf.pivot.rotation.x =
        Math.sin(elapsed * 1.6 + lf.phase) * 0.035 * breezeStrength;
    });

    // Subtle floating petals orbiting the bouquet
    floatingPetals.forEach((fp) => {
      const ang = elapsed * fp.speed + fp.phase;
      fp.mesh.position.set(
        Math.cos(ang) * fp.radius,
        fp.baseY + Math.sin(elapsed * 1.3 + fp.phase) * 0.18,
        Math.sin(ang) * fp.radius,
      );
      fp.mesh.rotation.set(
        elapsed * 0.8 + fp.phase,
        elapsed * 0.6 + fp.phase,
        elapsed * 0.5,
      );
      fp.mesh.scale.setScalar(eased);
    });

    bouquetLight.intensity = 0.65 * eased;
  };

  return {
    root,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
