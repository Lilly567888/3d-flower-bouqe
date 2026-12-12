/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useState } from 'react';
import CustomCursor from './components/CustomCursor';
import ExperienceOverlay from './components/ExperienceOverlay';
import FallbackGarden from './components/FallbackGarden';
import GardenCanvas from './components/GardenCanvas';
import PetalShowerOverlay from './components/PetalShowerOverlay';
import { gardenAudio } from './audio/gardenAudio';
import { ExperiencePhase, GardenSettings } from './types/garden';

export default function App() {
  const [phase, setPhase] = useState<ExperiencePhase>('intro');
  const [sceneReady, setSceneReady] = useState(false);
  const [webglUnsupported, setWebglUnsupported] = useState(false);
  const [sparkleCount, setSparkleCount] = useState(0);
  const [soundManuallyMuted, setSoundManuallyMuted] = useState(false);
  const [settings, setSettings] = useState<GardenSettings>({
    soundEnabled: false,
    breezeStrength: 0.9,
    hudVisible: true,
    admireMode: false,
  });

  const handleStartBloom = useCallback(() => {
    if (!soundManuallyMuted) {
      gardenAudio.setEnabled(true);
      setSettings((prev) => ({ ...prev, soundEnabled: true, admireMode: false }));
    } else {
      setSettings((prev) => ({ ...prev, admireMode: false }));
    }
    setPhase('growing');

    // Fallback mode timed progression when WebGL is unavailable
    if (webglUnsupported) {
      setTimeout(() => setPhase('bloomed'), 2200);
      setTimeout(() => setPhase('message'), 3400);
    }
  }, [soundManuallyMuted, webglUnsupported]);

  const handleOpenSurprise = useCallback(() => {
    setSettings((prev) => ({ ...prev, admireMode: false }));
    setPhase('surprise');
    if (webglUnsupported && settings.soundEnabled) {
      gardenAudio.playBouquetSurprise();
    }
  }, [settings.soundEnabled, webglUnsupported]);

  const handleReplay = useCallback(() => {
    setSparkleCount(0);
    setSettings((prev) => ({ ...prev, admireMode: false }));
    setPhase('intro');
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<GardenSettings>) => {
    if (typeof patch.soundEnabled === 'boolean') {
      gardenAudio.setEnabled(patch.soundEnabled);
      setSoundManuallyMuted(!patch.soundEnabled);
    }
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleFlowerInteract = useCallback(() => {
    setSparkleCount((c) => c + 1);
  }, []);

  const handleWebGLUnsupported = useCallback(() => {
    setWebglUnsupported(true);
    setSceneReady(true);
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden">
      <CustomCursor />

      {webglUnsupported ? (
        <FallbackGarden
          phase={phase}
          onFlowerTap={() => {
            handleFlowerInteract();
            gardenAudio.playPetalSparkle();
          }}
        />
      ) : (
        <GardenCanvas
          phase={phase}
          settings={settings}
          onPhaseChange={setPhase}
          onReady={() => setSceneReady(true)}
          onWebGLUnsupported={handleWebGLUnsupported}
          onFlowerInteract={handleFlowerInteract}
        />
      )}

      <PetalShowerOverlay active={phase === 'surprise'} />

      <ExperienceOverlay
        phase={phase}
        sceneReady={sceneReady}
        settings={settings}
        sparkleCount={sparkleCount}
        onStartBloom={handleStartBloom}
        onOpenSurprise={handleOpenSurprise}
        onReplay={handleReplay}
        onUpdateSettings={handleUpdateSettings}
      />
    </main>
  );
}
