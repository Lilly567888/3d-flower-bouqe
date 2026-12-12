import * as THREE from 'three';

export interface ProceduralTextureSet {
  petalTexture: THREE.CanvasTexture;
  petalBumpTexture: THREE.CanvasTexture;
  leafTexture: THREE.CanvasTexture;
  butterflyWingTexture: THREE.CanvasTexture;
  groundTexture: THREE.CanvasTexture;
  sparkleTexture: THREE.CanvasTexture;
  pinkGlowTexture: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(
  maxAnisotropy: number,
): ProceduralTextureSet {
  // 1. Luminance-Neutral Botanical Petal Texture (subtle silk veins + base ambient occlusion)
  // Keeping this neutral allows each flower's vertex colors (#FF4F91, #B99AEF, #FFFFFF, etc.)
  // to stay vivid and true without pinkish cross-tint muddying lavender or white flowers.
  const petalCanvas = document.createElement('canvas');
  petalCanvas.width = 512;
  petalCanvas.height = 512;
  const pCtx = petalCanvas.getContext('2d')!;

  const petalGrad = pCtx.createLinearGradient(0, 512, 0, 0);
  petalGrad.addColorStop(0.0, '#A8A8AE'); // realistic base ambient occlusion in flower throat
  petalGrad.addColorStop(0.18, '#DFDFE4');
  petalGrad.addColorStop(0.5, '#F6F6F8');
  petalGrad.addColorStop(1.0, '#FFFFFF');
  pCtx.fillStyle = petalGrad;
  pCtx.fillRect(0, 0, 512, 512);

  // Subtle organic radiating petal veins (light + shadow grooves)
  pCtx.save();
  for (let i = -11; i <= 11; i++) {
    pCtx.beginPath();
    pCtx.strokeStyle =
      i % 2 === 0 ? 'rgba(130, 125, 138, 0.16)' : 'rgba(255, 255, 255, 0.22)';
    pCtx.lineWidth = i === 0 ? 2.4 : 1.2;
    const startX = 256 + i * 4;
    const endX = 256 + i * 24;
    const ctrlX = 256 + i * 11;
    pCtx.moveTo(startX, 512);
    pCtx.quadraticCurveTo(ctrlX, 260, endX, 12);
    pCtx.stroke();
  }
  pCtx.restore();

  const petalTexture = new THREE.CanvasTexture(petalCanvas);
  petalTexture.colorSpace = THREE.SRGBColorSpace;
  petalTexture.anisotropy = maxAnisotropy;

  // 2. Petal Bump Texture (linear data space for micro-ribbed velvet surface)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = -10; i <= 10; i++) {
    bCtx.beginPath();
    bCtx.strokeStyle = i % 2 === 0 ? '#a8a8a8' : '#646464';
    bCtx.lineWidth = 1.5;
    bCtx.moveTo(128 + i * 3, 256);
    bCtx.quadraticCurveTo(128 + i * 6, 128, 128 + i * 13, 8);
    bCtx.stroke();
  }
  const petalBumpTexture = new THREE.CanvasTexture(bumpCanvas);
  petalBumpTexture.anisotropy = maxAnisotropy;

  // 3. Rich Botanical Leaf Texture (#23643D -> #398B58 with crisp midrib & veins)
  const leafCanvas = document.createElement('canvas');
  leafCanvas.width = 512;
  leafCanvas.height = 512;
  const lCtx = leafCanvas.getContext('2d')!;
  const leafGrad = lCtx.createLinearGradient(0, 512, 0, 0);
  leafGrad.addColorStop(0.0, '#1D5433');
  leafGrad.addColorStop(0.35, '#297045');
  leafGrad.addColorStop(0.75, '#398B58');
  leafGrad.addColorStop(1.0, '#4CA36D');
  lCtx.fillStyle = leafGrad;
  lCtx.fillRect(0, 0, 512, 512);

  // Midrib
  lCtx.strokeStyle = 'rgba(182, 226, 192, 0.58)';
  lCtx.lineWidth = 4.5;
  lCtx.beginPath();
  lCtx.moveTo(256, 512);
  lCtx.lineTo(256, 12);
  lCtx.stroke();

  // Lateral veins
  lCtx.lineWidth = 2.0;
  lCtx.strokeStyle = 'rgba(176, 222, 188, 0.36)';
  for (let y = 460; y >= 50; y -= 40) {
    lCtx.beginPath();
    lCtx.moveTo(256, y);
    lCtx.quadraticCurveTo(175, y - 22, 66, y - 56);
    lCtx.stroke();

    lCtx.beginPath();
    lCtx.moveTo(256, y);
    lCtx.quadraticCurveTo(337, y - 22, 446, y - 56);
    lCtx.stroke();
  }

  const leafTexture = new THREE.CanvasTexture(leafCanvas);
  leafTexture.colorSpace = THREE.SRGBColorSpace;
  leafTexture.anisotropy = maxAnisotropy;

  // 4. Butterfly Wing Texture (iridescent pastel pink & lavender filigree)
  const wingCanvas = document.createElement('canvas');
  wingCanvas.width = 256;
  wingCanvas.height = 256;
  const wCtx = wingCanvas.getContext('2d')!;
  wCtx.clearRect(0, 0, 256, 256);

  const wingGrad = wCtx.createRadialGradient(40, 128, 15, 130, 128, 170);
  wingGrad.addColorStop(0, '#FFF9F5');
  wingGrad.addColorStop(0.35, '#FF9EBD');
  wingGrad.addColorStop(0.75, '#B99AEF');
  wingGrad.addColorStop(1, '#FF4F91');
  wCtx.fillStyle = wingGrad;
  wCtx.fillRect(0, 0, 256, 256);

  wCtx.strokeStyle = 'rgba(255, 250, 246, 0.68)';
  wCtx.lineWidth = 2.5;
  for (let a = -0.6; a <= 0.6; a += 0.25) {
    wCtx.beginPath();
    wCtx.moveTo(10, 128);
    wCtx.quadraticCurveTo(120, 128 + a * 90, 245, 128 + a * 180);
    wCtx.stroke();
  }
  wCtx.fillStyle = 'rgba(255, 249, 245, 0.85)';
  [
    [195, 72, 10],
    [212, 106, 7],
    [198, 178, 9],
    [172, 202, 6],
  ].forEach(([cx, cy, r]) => {
    wCtx.beginPath();
    wCtx.arc(cx, cy, r, 0, Math.PI * 2);
    wCtx.fill();
  });

  const butterflyWingTexture = new THREE.CanvasTexture(wingCanvas);
  butterflyWingTexture.colorSpace = THREE.SRGBColorSpace;
  butterflyWingTexture.anisotropy = maxAnisotropy;

  // 5. Soft Pastel Moss Ground Texture
  const groundCanvas = document.createElement('canvas');
  groundCanvas.width = 512;
  groundCanvas.height = 512;
  const gCtx = groundCanvas.getContext('2d')!;
  const gRad = gCtx.createRadialGradient(256, 256, 24, 256, 256, 256);
  gRad.addColorStop(0, '#8BB897');
  gRad.addColorStop(0.45, '#A7CEB0');
  gRad.addColorStop(0.8, '#CFC4D9');
  gRad.addColorStop(1, '#E6CFE1');
  gCtx.fillStyle = gRad;
  gCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 3.5;
    gCtx.fillStyle =
      i % 3 === 0
        ? 'rgba(255, 249, 245, 0.2)'
        : i % 3 === 1
          ? 'rgba(248, 200, 220, 0.2)'
          : 'rgba(57, 139, 88, 0.18)';
    gCtx.beginPath();
    gCtx.arc(x, y, r, 0, Math.PI * 2);
    gCtx.fill();
  }

  const groundTexture = new THREE.CanvasTexture(groundCanvas);
  groundTexture.colorSpace = THREE.SRGBColorSpace;
  groundTexture.anisotropy = maxAnisotropy;

  // 6. Soft Bokeh Sparkle Texture
  const sparkCanvas = document.createElement('canvas');
  sparkCanvas.width = 128;
  sparkCanvas.height = 128;
  const sCtx = sparkCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(64, 64, 2, 64, 64, 64);
  sGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  sGrad.addColorStop(0.28, 'rgba(255, 225, 240, 0.85)');
  sGrad.addColorStop(0.65, 'rgba(255, 158, 189, 0.28)');
  sGrad.addColorStop(1, 'rgba(255, 158, 189, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 128);

  const sparkleTexture = new THREE.CanvasTexture(sparkCanvas);
  sparkleTexture.colorSpace = THREE.SRGBColorSpace;

  // 7. Soft Pink Atmospheric Glow Behind Bouquet
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 256;
  glowCanvas.height = 256;
  const glCtx = glowCanvas.getContext('2d')!;
  const glGrad = glCtx.createRadialGradient(128, 128, 10, 128, 128, 128);
  glGrad.addColorStop(0, 'rgba(255, 79, 145, 0.55)');
  glGrad.addColorStop(0.38, 'rgba(255, 158, 189, 0.32)');
  glGrad.addColorStop(0.72, 'rgba(185, 154, 239, 0.14)');
  glGrad.addColorStop(1, 'rgba(255, 158, 189, 0)');
  glCtx.fillStyle = glGrad;
  glCtx.fillRect(0, 0, 256, 256);

  const pinkGlowTexture = new THREE.CanvasTexture(glowCanvas);
  pinkGlowTexture.colorSpace = THREE.SRGBColorSpace;

  return {
    petalTexture,
    petalBumpTexture,
    leafTexture,
    butterflyWingTexture,
    groundTexture,
    sparkleTexture,
    pinkGlowTexture,
    dispose: () => {
      petalTexture.dispose();
      petalBumpTexture.dispose();
      leafTexture.dispose();
      butterflyWingTexture.dispose();
      groundTexture.dispose();
      sparkleTexture.dispose();
      pinkGlowTexture.dispose();
    },
  };
}
