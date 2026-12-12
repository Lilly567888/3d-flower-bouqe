import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import gsap from 'gsap';
import { ExperiencePhase, GardenSettings } from '../types/garden';
import { createProceduralTextures } from '../three/proceduralTextures';
import { createBouquetRig, createHeroFlowerRig } from '../three/flowerBuilder';
import { createGardenEnvironment } from '../three/gardenEnvironment';
import { gardenAudio } from '../audio/gardenAudio';

interface GardenCanvasProps {
  phase: ExperiencePhase;
  settings: GardenSettings;
  onPhaseChange: (next: ExperiencePhase) => void;
  onReady: () => void;
  onWebGLUnsupported: () => void;
  onFlowerInteract: () => void;
}

export default function GardenCanvas({
  phase,
  settings,
  onPhaseChange,
  onReady,
  onWebGLUnsupported,
  onFlowerInteract,
}: GardenCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<ExperiencePhase>(phase);
  const settingsRef = useRef<GardenSettings>(settings);
  const callbacksRef = useRef({
    onPhaseChange,
    onReady,
    onWebGLUnsupported,
    onFlowerInteract,
  });

  phaseRef.current = phase;
  settingsRef.current = settings;
  callbacksRef.current = {
    onPhaseChange,
    onReady,
    onWebGLUnsupported,
    onFlowerInteract,
  };

  // Mutable timeline/scene controller exposed to phase-change effect
  const sceneControllerRef = useRef<{
    applyPhase: (nextPhase: ExperiencePhase, admireMode: boolean) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Probe WebGL2 & detect software WebGL (SwiftShader/llvmpipe/WARP)
    let isSoftwareGl = false;
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) {
        callbacksRef.current.onWebGLUnsupported();
        return;
      }
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
        gpu,
      );
    } catch {
      callbacksRef.current.onWebGLUnsupported();
      return;
    }

    // 2. Renderer setup
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      callbacksRef.current.onWebGLUnsupported();
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    renderer.setSize(width, height);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // 3. Scene, Fog & Studio Environment Reflections
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F2E0F5');
    scene.fog = new THREE.FogExp2('#EFE0F4', 0.032);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // 4. Camera & OrbitControls
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    camera.position.set(0, 1.38, 3.35);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.92, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.minDistance = 2.0;
    controls.maxDistance = 8.5;
    controls.minPolarAngle = 0.28;
    controls.maxPolarAngle = Math.PI * 0.475;
    controls.autoRotate = false;

    // 5. Calibrated Three-Point Lighting Rig (prevents white blowout, preserves petal saturation & AO)
    const hemiLight = new THREE.HemisphereLight('#FFF5FA', '#5A3A64', 0.45);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF6EE', 1.12);
    keyLight.position.set(3.8, 7.2, 5.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 2048;
      keyLight.shadow.mapSize.height = 2048;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 22;
      const d = 4.5;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.018;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#FFB8D6', 0.55);
    rimLight.position.set(-4.0, 4.0, -4.5);
    scene.add(rimLight);

    // 6. Procedural Assets & Scene Modules
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextures(maxAnisotropy);
    const gardenEnv = createGardenEnvironment(textures, isSoftwareGl);
    scene.add(gardenEnv.root);

    const heroFlower = createHeroFlowerRig(textures, isSoftwareGl);
    scene.add(heroFlower.root);

    const bouquet = createBouquetRig(textures, isSoftwareGl);
    bouquet.root.visible = false;
    scene.add(bouquet.root);

    // 7. Post-Processing (GPU only — subtle dreamy bloom + ACES output)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.floor(width / 2), Math.floor(height / 2)),
        0.22,
        0.5,
        0.94,
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    } else {
      renderer.compile(scene, camera);
    }
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 8. Orchestration State (driven by GSAP)
    const animState = {
      gardenReveal: 0.06,
      heroScale: 1,
      bouquetReveal: 0,
      bouquetBloomProgress: 0,
      surpriseIntensity: 0,
    };

    const camDriver = {
      x: camera.position.x,
      y: camera.position.y,
      z: camera.position.z,
      tx: controls.target.x,
      ty: controls.target.y,
      tz: controls.target.z,
      scriptedActive: false,
    };

    let activeTimeline: gsap.core.Timeline | null = null;
    let delayedMessageCall: gsap.core.Tween | null = null;

    const onControlStart = () => {
      // Allow manual orbit immediately without fighting camera script
      camDriver.scriptedActive = false;
    };
    controls.addEventListener('start', onControlStart);

    const tweenCameraTo = (
      px: number,
      py: number,
      pz: number,
      tx: number,
      ty: number,
      tz: number,
      duration = 1.6,
      ease = 'power2.inOut',
    ) => {
      camDriver.x = camera.position.x;
      camDriver.y = camera.position.y;
      camDriver.z = camera.position.z;
      camDriver.tx = controls.target.x;
      camDriver.ty = controls.target.y;
      camDriver.tz = controls.target.z;
      camDriver.scriptedActive = true;

      return gsap.to(camDriver, {
        x: px,
        y: py,
        z: pz,
        tx,
        ty,
        tz,
        duration,
        ease,
        onComplete: () => {
          camDriver.scriptedActive = false;
        },
      });
    };

    const headWorldPos = new THREE.Vector3();

    const applyPhase = (nextPhase: ExperiencePhase, admireMode: boolean) => {
      const isSideBySide = window.innerWidth >= 768;

      if (nextPhase === 'intro') {
        activeTimeline?.kill();
        delayedMessageCall?.kill();
        gsap.killTweensOf(animState);
        gsap.killTweensOf(heroFlower.state);
        gsap.killTweensOf(camDriver);

        gsap.to(heroFlower.state, {
          seedGlow: 1,
          seedScale: 1,
          seedY: 0.92,
          sproutProgress: 0,
          stemProgress: 0,
          budProgress: 0,
          bloomProgress: 0,
          duration: 0.9,
          ease: 'power2.out',
        });
        gsap.to(animState, {
          gardenReveal: 0.06,
          heroScale: 1,
          bouquetReveal: 0,
          bouquetBloomProgress: 0,
          surpriseIntensity: 0,
          duration: 0.9,
          ease: 'power2.out',
        });
        tweenCameraTo(0, 1.38, 3.35, 0, 0.92, 0, 1.2);
      } else if (nextPhase === 'growing') {
        activeTimeline?.kill();
        delayedMessageCall?.kill();
        gsap.killTweensOf(animState);
        gsap.killTweensOf(heroFlower.state);

        gardenAudio.playSeedAwaken();
        gardenEnv.triggerBurst(new THREE.Vector3(0, 0.92, 0), 32);

        const tl = gsap.timeline({
          onComplete: () => {
            if (phaseRef.current === 'growing') {
              callbacksRef.current.onPhaseChange('bloomed');
              delayedMessageCall = gsap.delayedCall(0.95, () => {
                if (phaseRef.current === 'bloomed') {
                  callbacksRef.current.onPhaseChange('message');
                }
              });
            }
          },
        });
        activeTimeline = tl;

        // Camera sweeps smoothly out to frame full flower growth
        camDriver.x = camera.position.x;
        camDriver.y = camera.position.y;
        camDriver.z = camera.position.z;
        camDriver.tx = controls.target.x;
        camDriver.ty = controls.target.y;
        camDriver.tz = controls.target.z;
        camDriver.scriptedActive = true;

        tl.to(
          camDriver,
          {
            x: 0.35,
            y: 1.85,
            z: 5.05,
            tx: 0,
            ty: 1.5,
            tz: 0,
            duration: 2.0,
            ease: 'power2.inOut',
          },
          0,
        );

        // 1. Seed descends & awakens
        tl.to(
          heroFlower.state,
          {
            seedY: 0.08,
            seedGlow: 1.7,
            duration: 1.0,
            ease: 'power2.inOut',
          },
          0,
        );
        tl.to(
          heroFlower.state,
          {
            seedScale: 0,
            seedGlow: 0,
            duration: 0.55,
            ease: 'power2.in',
          },
          0.95,
        );

        // 2. Tender sprout emerges
        tl.to(
          heroFlower.state,
          {
            sproutProgress: 1,
            duration: 1.15,
            ease: 'power2.out',
          },
          0.9,
        );

        // 3. Green stem rises organically + leaves unfurl along nodes
        tl.to(
          heroFlower.state,
          {
            stemProgress: 1,
            duration: 2.75,
            ease: 'power1.inOut',
          },
          1.45,
        );

        // 4. Bud forms & swells at stem crown
        tl.to(
          heroFlower.state,
          {
            budProgress: 1,
            duration: 1.1,
            ease: 'back.out(1.25)',
          },
          3.35,
        );

        // Camera glides closer and slightly above blossom crown so petals face viewer clearly
        tl.to(
          camDriver,
          {
            x: 0.32,
            y: 3.18,
            z: 3.55,
            tx: 0,
            ty: 2.38,
            tz: 0,
            duration: 2.6,
            ease: 'power2.inOut',
            onComplete: () => {
              camDriver.scriptedActive = false;
            },
          },
          3.2,
        );

        // 5. Layered petals unfold one by one + magical garden awakens
        tl.to(
          heroFlower.state,
          {
            bloomProgress: 1,
            duration: 2.7,
            ease: 'power2.out',
          },
          4.25,
        );

        tl.to(
          animState,
          {
            gardenReveal: 1,
            duration: 3.1,
            ease: 'power2.out',
          },
          3.9,
        );

        // 6. Gentle celebratory burst as flower reaches full bloom
        tl.call(
          () => {
            heroFlower.getHeadWorldPosition(headWorldPos);
            gardenEnv.triggerBurst(headWorldPos, 54);
            gardenAudio.playBloomChord();
          },
          [],
          5.95,
        );
      } else if (nextPhase === 'message') {
        if (admireMode) {
          tweenCameraTo(0.28, 3.18, 3.45, 0, 2.38, 0, 1.35);
        } else if (isSideBySide) {
          // Shift camera target right so the baby-pink flower sits clearly on the left beside the card
          tweenCameraTo(0.95, 3.12, 3.72, 0.72, 2.32, 0, 1.45);
        } else {
          // Mobile: place flower prominently in the upper half above the message card
          tweenCameraTo(0.12, 3.22, 4.15, 0, 1.65, 0, 1.4);
        }
      } else if (nextPhase === 'surprise') {
        activeTimeline?.kill();
        delayedMessageCall?.kill();
        gardenAudio.playBouquetSurprise();

        gsap.to(heroFlower.root.scale, {
          x: 0.001,
          y: 0.001,
          z: 0.001,
          duration: 0.7,
          ease: 'power2.in',
        });

        gsap.to(animState, {
          bouquetReveal: 1,
          surpriseIntensity: 1,
          gardenReveal: 1,
          duration: 1.5,
          delay: 0.35,
          ease: 'back.out(1.15)',
        });

        animState.bouquetBloomProgress = 0;
        gsap.to(animState, {
          bouquetBloomProgress: 1,
          duration: 2.35,
          delay: 0.55,
          ease: 'power2.out',
        });

        if (admireMode) {
          tweenCameraTo(0.15, 2.85, 4.35, 0, 1.95, 0, 1.5);
        } else if (isSideBySide) {
          tweenCameraTo(1.05, 2.85, 4.65, 0.78, 1.9, 0, 1.5);
        } else {
          tweenCameraTo(0.1, 2.8, 4.95, 0, 1.45, 0, 1.5);
        }

        gardenEnv.triggerBurst(new THREE.Vector3(0, 2.2, 0), 82);
        gsap.delayedCall(0.75, () => {
          gardenEnv.triggerBurst(new THREE.Vector3(0.4, 2.5, 0.2), 55);
        });
        gsap.delayedCall(1.45, () => {
          gardenEnv.triggerBurst(new THREE.Vector3(-0.35, 2.65, 0.25), 48);
        });
      }
    };

    sceneControllerRef.current = { applyPhase };

    // 9. Pointer Parallax + Raycast Click Interaction on the Flower
    const pointerNDC = new THREE.Vector2(0, 0);
    let pointerTargetX = 0;
    let pointerTargetY = 0;
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);

    let pointerDownPos = { x: 0, y: 0 };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointerTargetX = THREE.MathUtils.clamp(nx, -1, 1);
      pointerTargetY = THREE.MathUtils.clamp(ny, -1, 1);
      pointerNDC.set(nx, ny);
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y,
      );
      if (moved > 8) return; // Was an orbit drag, not a tap/click

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNDC.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );

      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObject(heroFlower.clickProxy, false);

      if (hits.length > 0 || phaseRef.current === 'surprise') {
        if (phaseRef.current === 'surprise') {
          gardenEnv.triggerBurst(new THREE.Vector3(0, 2.35, 0.2), 48);
          gardenAudio.playPetalSparkle();
          callbacksRef.current.onFlowerInteract();
        } else if (hits.length > 0) {
          heroFlower.state.shiverEnergy = 1.0;
          heroFlower.getHeadWorldPosition(headWorldPos);
          gardenEnv.triggerBurst(headWorldPos, 44);
          gardenAudio.playPetalSparkle();
          callbacksRef.current.onFlowerInteract();
        }
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // 10. Context Loss Safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
      callbacksRef.current.onWebGLUnsupported();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // 11. Resize Handler
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) {
        composer.setSize(w, h);
      }
      if (bloomPass) {
        bloomPass.resolution.set(Math.floor(w / 2), Math.floor(h / 2));
      }
    };
    window.addEventListener('resize', onResize);

    // 12. Main Render Loop (with Software-WebGL afterDraw fence pacing)
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    let smoothPtrX = 0;
    let smoothPtrY = 0;

    const tick = () => {
      if (disposed) return;

      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const curSettings = settingsRef.current;

      // Exponentially damped pointer interaction
      smoothPtrX = THREE.MathUtils.damp(smoothPtrX, pointerTargetX, 5.5, delta);
      smoothPtrY = THREE.MathUtils.damp(smoothPtrY, pointerTargetY, 5.5, delta);

      heroFlower.state.pointerTiltZ = smoothPtrX;
      heroFlower.state.pointerTiltX = smoothPtrY;

      // Smooth scripted camera motion when active
      if (camDriver.scriptedActive) {
        camera.position.set(camDriver.x, camDriver.y, camDriver.z);
        controls.target.set(camDriver.tx, camDriver.ty, camDriver.tz);
      } else {
        // Subtle gentle breathing parallax offset applied to target
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          camDriver.tx + smoothPtrX * 0.08,
          3.2,
          delta,
        );
      }

      controls.update();

      // Ensure hero flower scale resets cleanly when not in surprise
      if (phaseRef.current !== 'surprise' && heroFlower.root.scale.x < 0.99) {
        const s = THREE.MathUtils.damp(heroFlower.root.scale.x, 1, 6, delta);
        heroFlower.root.scale.setScalar(s);
      }

      heroFlower.update(elapsed, curSettings.breezeStrength);
      bouquet.update(
        elapsed,
        curSettings.breezeStrength,
        animState.bouquetReveal,
        animState.bouquetBloomProgress,
      );
      gardenEnv.update(
        elapsed,
        delta,
        animState.gardenReveal,
        curSettings.breezeStrength,
        animState.surpriseIntensity,
      );

      if (composer && !isSoftwareGl) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    // Start loop and signal ready
    tick();
    callbacksRef.current.onReady();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      activeTimeline?.kill();
      delayedMessageCall?.kill();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      heroFlower.dispose();
      bouquet.dispose();
      gardenEnv.dispose();
      textures.dispose();
      envTex.dispose();
      composer?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // React to phase or admireMode changes without tearing down WebGL
  useEffect(() => {
    sceneControllerRef.current?.applyPhase(phase, settings.admireMode);
  }, [phase, settings.admireMode]);

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 w-full h-full z-0"
      aria-label="Interactive 3D Fantasy Flower Garden"
    />
  );
}
